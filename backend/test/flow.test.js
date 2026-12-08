import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { Counter } = await import('../src/models/Counter.js');
const { Courier } = await import('../src/models/Courier.js');
const { Listing } = await import('../src/models/Listing.js');
const { Reservation } = await import('../src/models/Reservation.js');
const { User } = await import('../src/models/User.js');
const { sweepExpired } = await import('../src/services/listingStatus.js');
const { seedDemoData } = await import('../src/seed/demoData.js');
const { default: request } = await import('supertest');

const app = createApp();
const HOUR = 3_600_000;
const inHours = (h) => new Date(Date.now() + h * HOUR).toISOString();

const donorProfile = {
  name: 'Rohan Mehta',
  email: 'rohan@test.example',
  password: 'kitchen-pass',
  roles: ['donor'],
  organization: { name: 'Saffron Courtyard', type: 'caterer' },
  phone: '+91 98220 41736',
  city: 'Pune',
  area: 'Koregaon Park',
  address: 'Lane 6, North Main Road',
  location: { lat: 18.5362, lng: 73.8933 },
};
const ngoProfile = (n = 1) => ({
  name: `Receiver ${n}`,
  email: `ngo${n}@test.example`,
  password: 'shelter-pass',
  roles: ['receiver'],
  organization: { name: `Seva Trust ${n}`, type: 'ngo' },
  phone: '+91 98500 23419',
  city: 'Pune',
});
const listingBody = (overrides = {}) => ({
  title: 'Veg pulao and dal from lunch buffet',
  category: 'cooked_meal',
  dietType: 'veg',
  weightKg: 40,
  storage: 'hot',
  expiresAt: inHours(6),
  pickupStart: inHours(-0.5),
  pickupEnd: inHours(4),
  pickup: { address: 'Lane 6, North Main Road', city: 'Pune', area: 'Koregaon Park', contactPhone: '+91 98220 41736' },
  ...overrides,
});
const van = { name: 'Ravi Patil', kind: 'tempo', vehicle: 'Tata Ace · MH12 TX 4471', phone: '+91 98904 11872', capacityKg: 500 };

async function signUp(profile) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send(profile).expect(201);
  return { agent, user: res.body.user };
}

before(async () => {
  // Tests wipe collections, so they never fall back to MONGO_URI (e.g. Atlas): a throwaway
  // in-memory MongoDB unless TEST_MONGO_URI explicitly points at a test database.
  await connectDatabase({ uri: process.env.TEST_MONGO_URI ?? '', ephemeral: true });
});
after(disconnectDatabase);
beforeEach(async () => {
  await Promise.all([User, Listing, Reservation, Courier, Counter].map((M) => M.deleteMany({})));
});

describe('auth', () => {
  it('registers, hides the password hash, sets a default map location and logs in again', async () => {
    const { agent, user } = await signUp(ngoProfile());
    assert.deepEqual(user.roles, ['receiver']);
    assert.equal(user.passwordHash, undefined);
    assert.deepEqual(user.location, { lat: 18.5204, lng: 73.8567 }, 'falls back to the city centre');

    await agent.post('/api/auth/logout').expect(204);
    const guest = await agent.get('/api/auth/me').expect(200);
    assert.equal(guest.body.user, null);
    await agent.get('/api/dashboard').expect(401);
    await request(app).post('/api/auth/login').send({ email: 'ngo1@test.example', password: 'wrong-pass' }).expect(401);
    await request(app).post('/api/auth/login').send({ email: 'ngo1@test.example', password: 'shelter-pass' }).expect(200);
  });

  it('rejects duplicate emails and organisation types that match none of the roles', async () => {
    await signUp(donorProfile);
    await request(app).post('/api/auth/register').send(donorProfile).expect(409);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...ngoProfile(), organization: { name: 'X', type: 'hotel' } })
      .expect(400);
    assert.ok(res.body.fields['organization.type']);
  });

  it('lets an account hold both roles and switch views', async () => {
    const { agent } = await signUp({ ...ngoProfile(9), roles: ['receiver', 'donor'], organization: { name: 'Hub', type: 'food_bank' } });
    const asDonor = await agent.get('/api/dashboard?as=donor').expect(200);
    assert.equal(asDonor.body.view, 'donor');
    const asNgo = await agent.get('/api/dashboard?as=receiver').expect(200);
    assert.equal(asNgo.body.view, 'receiver');
    await agent.post('/api/listings').send(listingBody()).expect(201);

    const { agent: single } = await signUp(ngoProfile(2));
    await single.get('/api/dashboard?as=donor').expect(403);
  });
});

describe('cors', () => {
  it('lets the configured frontend origin call the API with credentials and nobody else', async () => {
    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:5173').expect(200);
    assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.equal(allowed.headers['access-control-allow-credentials'], 'true');

    const other = await request(app).get('/api/health').set('Origin', 'https://evil.example').expect(200);
    assert.equal(other.headers['access-control-allow-origin'], undefined);
  });
});

describe('food batches', () => {
  it('validates the pickup window against the best-before time', async () => {
    const { agent } = await signUp(donorProfile);
    const res = await agent.post('/api/listings').send(listingBody({ pickupEnd: inHours(8) })).expect(400);
    assert.match(res.body.fields.pickupEnd, /before the best-before/);
  });

  it('assigns batch numbers, a photo and the donor location; hides contact details from visitors', async () => {
    const { agent: ngo } = await signUp(ngoProfile());
    await ngo.post('/api/listings').send(listingBody()).expect(403);

    const { agent: donor } = await signUp(donorProfile);
    const first = (await donor.post('/api/listings').send(listingBody()).expect(201)).body.listing;
    const second = (await donor.post('/api/listings').send(listingBody({ weightKg: 12.25 })).expect(201)).body.listing;
    assert.equal(first.batchNo, 3401);
    assert.equal(second.batchNo, 3402);
    assert.equal(second.remainingKg, 12.3, 'weights are kept to 0.1 kg');
    assert.match(first.imageUrl, /^https:\/\/images\.unsplash\.com\/photo-/);
    assert.deepEqual(first.pickup.location, donorProfile.location);

    const anon = await request(app).get(`/api/listings/${first.id}`).expect(200);
    assert.equal(anon.body.listing.pickup.address, undefined);
    assert.equal(anon.body.listing.pickup.location, undefined);
    assert.equal(anon.body.listing.pickup.contactPhone, undefined);

    const signedIn = await ngo.get(`/api/listings/${first.id}`).expect(200);
    assert.equal(signedIn.body.listing.pickup.address, 'Lane 6, North Main Road');
    assert.equal(signedIn.body.listing.pickup.contactPhone, undefined);
  });

  it('filters the surplus feed by search, batch id, storage group, urgency, diet and city', async () => {
    const { agent } = await signUp(donorProfile);
    const pulao = (await agent.post('/api/listings').send(listingBody()).expect(201)).body.listing;
    await agent
      .post('/api/listings')
      .send(listingBody({ title: 'Chicken curry', dietType: 'non_veg', storage: 'refrigerated', expiresAt: inHours(1.5), pickupEnd: inHours(1) }))
      .expect(201);
    await agent
      .post('/api/listings')
      .send(listingBody({ title: 'Bread loaves', category: 'bakery', storage: 'room_temp', pickup: { ...listingBody().pickup, city: 'Mumbai' } }))
      .expect(201);

    const all = await request(app).get('/api/listings').expect(200);
    assert.equal(all.body.total, 3);
    assert.deepEqual(all.body.cities, ['Mumbai', 'Pune']);

    const titles = async (qs) => (await request(app).get(`/api/listings?${qs}`).expect(200)).body.items.map((l) => l.title).sort();
    assert.deepEqual(await titles('diet=veg,vegan&city=pune'), ['Veg pulao and dal from lunch buffet']);
    assert.deepEqual(await titles('q=curry'), ['Chicken curry']);
    assert.deepEqual(await titles(`q=%23SP-${pulao.batchNo}`), ['Veg pulao and dal from lunch buffet']);
    assert.deepEqual(await titles('group=bakery'), ['Bread loaves']);
    assert.deepEqual(await titles('group=cold'), ['Chicken curry']);
    assert.deepEqual(await titles('group=hot'), ['Chicken curry', 'Veg pulao and dal from lunch buffet']);
    assert.deepEqual(await titles('urgent=true'), ['Chicken curry']);
  });
});

describe('claim, dispatch and delivery', () => {
  async function setup() {
    const donor = await signUp(donorProfile);
    const ngo1 = await signUp({ ...ngoProfile(1), location: { lat: 18.5089, lng: 73.926 } });
    const ngo2 = await signUp(ngoProfile(2));
    const { body } = await donor.agent.post('/api/listings').send(listingBody()).expect(201);
    const courier = (await ngo1.agent.post('/api/fleet').send(van).expect(201)).body.courier;
    return { donor, ngo1, ngo2, listingId: body.listing.id, courier };
  }
  const claim = (agent, listingId, weightKg, extra = {}, expectStatus = 201) =>
    agent
      .post(`/api/listings/${listingId}/reservations`)
      .send({ weightKg, pickupEta: inHours(1), note: 'Evening meal line', ...extra })
      .expect(expectStatus);

  it('runs claim with courier -> accept -> code handover -> temperature -> delivery and frees the courier', async () => {
    const { donor, ngo1, listingId, courier } = await setup();

    const created = await claim(ngo1.agent, listingId, 24, { courierId: courier.id });
    const id = created.body.reservation.id;
    assert.equal(created.body.reservation.status, 'pending');
    assert.equal(created.body.reservation.courier.name, 'Ravi Patil');
    await claim(ngo1.agent, listingId, 2, {}, 409); // duplicate active claim

    let fleet = (await ngo1.agent.get('/api/fleet').expect(200)).body.items;
    assert.equal(fleet[0].status, 'awaiting_donor');

    // Donor does not see the courier's phone until accepting.
    const before = (await donor.agent.get(`/api/reservations/${id}`).expect(200)).body.reservation;
    assert.equal(before.courier.phone, undefined);

    const accepted = await donor.agent.post(`/api/reservations/${id}/accept`).send({}).expect(200);
    assert.equal(accepted.body.reservation.pickupCode, undefined, 'donor must not see the code');
    assert.equal(accepted.body.reservation.courier.phone, '+91 98904 11872');
    assert.equal((await Listing.findById(listingId)).remainingKg, 16);

    fleet = (await ngo1.agent.get('/api/fleet').expect(200)).body.items;
    assert.equal(fleet[0].status, 'to_pickup');
    assert.match(fleet[0].task.pickupCode, /^\d{4}$/);
    assert.equal(fleet[0].route.length, 3, 'base -> pickup -> drop-off');
    const code = fleet[0].task.pickupCode;

    await donor.agent.post(`/api/reservations/${id}/collect`).send({ code: code === '0000' ? '1111' : '0000' }).expect(400);
    const collected = await donor.agent.post(`/api/reservations/${id}/collect`).send({ code }).expect(200);
    assert.equal(collected.body.reservation.status, 'collected');
    assert.equal(collected.body.reservation.photos.length, 2);

    const hotLow = await ngo1.agent.post(`/api/reservations/${id}/temperature`).send({ celsius: 52 }).expect(200);
    assert.equal(hotLow.body.reservation.tempLogs[0].status, 'out_of_range');
    const hotOk = await ngo1.agent.post(`/api/reservations/${id}/temperature`).send({ celsius: 68 }).expect(200);
    assert.equal(hotOk.body.reservation.tempLogs[1].status, 'verified');

    fleet = (await ngo1.agent.get('/api/fleet').expect(200)).body.items;
    assert.equal(fleet[0].status, 'to_dropoff');
    assert.equal(fleet[0].task.etaKind, 'dropoff');
    assert.equal(fleet[0].task.tempLog.celsius, 68);

    const console1 = (await ngo1.agent.get('/api/dashboard').expect(200)).body;
    assert.equal(console1.metrics.enRouteKg, 24);
    assert.equal(console1.metrics.mealsRescuedToday, 60, '24 kg at 400 g per meal');

    const delivered = await ngo1.agent.post(`/api/reservations/${id}/deliver`).expect(200);
    assert.equal(delivered.body.reservation.status, 'delivered');
    fleet = (await ngo1.agent.get('/api/fleet').expect(200)).body.items;
    assert.equal(fleet[0].status, 'available');
    assert.deepEqual(
      delivered.body.reservation.history.map((h) => h.event ?? h.status),
      ['pending', 'courier_assigned', 'accepted', 'collected', 'temperature_logged', 'temperature_logged', 'delivered'],
    );
  });

  it('enforces courier capacity, availability and ownership', async () => {
    const { ngo1, ngo2, listingId, courier } = await setup();
    const bike = (await ngo1.agent.post('/api/fleet').send({ ...van, name: 'Ankit', kind: 'two_wheeler', capacityKg: 20 }).expect(201)).body.courier;

    const tooHeavy = await claim(ngo1.agent, listingId, 30, { courierId: bike.id }, 400);
    assert.match(tooHeavy.body.fields.courierId, /up to 20 kg/);
    await claim(ngo2.agent, listingId, 5, { courierId: courier.id }, 400); // not their van

    const a = (await claim(ngo1.agent, listingId, 10, { courierId: courier.id })).body.reservation.id;
    await ngo1.agent.patch(`/api/fleet/${courier.id}`).send({ onDuty: false }).expect(409); // busy
    const b = (await claim(ngo2.agent, listingId, 5)).body.reservation.id;
    await ngo2.agent.post(`/api/reservations/${b}/assign`).send({ courierId: courier.id }).expect(400);

    // Reassigning moves the job to the bike and frees the van.
    await ngo1.agent.post(`/api/reservations/${a}/assign`).send({ courierId: bike.id }).expect(200);
    const fleet = (await ngo1.agent.get('/api/fleet').expect(200)).body.items;
    assert.equal(fleet.find((c) => c.id === courier.id).status, 'available');
    assert.equal(fleet.find((c) => c.id === bike.id).status, 'awaiting_donor');
  });

  it('supports partial acceptance, auto-declines the rest and frees their couriers', async () => {
    const { donor, ngo1, ngo2, listingId, courier } = await setup();
    const a = (await claim(ngo2.agent, listingId, 30)).body.reservation.id;
    const b = (await claim(ngo1.agent, listingId, 20, { courierId: courier.id })).body.reservation.id;

    await donor.agent.post(`/api/reservations/${a}/accept`).send({ weightKg: 35 }).expect(400); // more than claimed
    await donor.agent.post(`/api/reservations/${a}/accept`).send({}).expect(200);
    const conflict = await donor.agent.post(`/api/reservations/${b}/accept`).send({}).expect(409);
    assert.match(conflict.body.message, /Only 10 kg left/);

    const partial = await donor.agent.post(`/api/reservations/${b}/accept`).send({ weightKg: 10 }).expect(200);
    assert.equal(partial.body.reservation.weightKg, 10);
    assert.equal(partial.body.reservation.requestedKg, 20);
    const listing = await Listing.findById(listingId);
    assert.equal(listing.remainingKg, 0);
    assert.equal(listing.status, 'reserved');
    await claim((await signUp(ngoProfile(3))).agent, listingId, 1, {}, 409);
  });

  it('returns weight to the batch and frees the courier when an accepted pickup is cancelled', async () => {
    const { donor, ngo1, listingId, courier } = await setup();
    const id = (await claim(ngo1.agent, listingId, 40, { courierId: courier.id })).body.reservation.id;
    await donor.agent.post(`/api/reservations/${id}/accept`).send({}).expect(200);
    assert.equal((await Listing.findById(listingId)).status, 'reserved');

    await donor.agent.post(`/api/reservations/${id}/decline`).send({}).expect(409); // accepted, not pending
    const cancelled = await ngo1.agent.post(`/api/reservations/${id}/cancel`).send({ reason: 'Van broke down' }).expect(200);
    assert.equal(cancelled.body.reservation.decisionNote, 'Van broke down');

    const listing = await Listing.findById(listingId);
    assert.equal(listing.remainingKg, 40);
    assert.equal(listing.status, 'open');
    assert.equal((await Courier.findById(courier.id)).activeReservation, null);
  });

  it('keeps claims private to their donor and NGO, and stops donors claiming their own food', async () => {
    const { donor, ngo1, ngo2, listingId } = await setup();
    const id = (await claim(ngo1.agent, listingId, 10)).body.reservation.id;
    await ngo2.agent.get(`/api/reservations/${id}`).expect(404);
    await ngo2.agent.post(`/api/reservations/${id}/cancel`).send({}).expect(404);
    await ngo2.agent.post(`/api/reservations/${id}/deliver`).expect(404);
    await ngo1.agent.post(`/api/reservations/${id}/accept`).send({}).expect(403);
    await donor.agent.get('/api/fleet').expect(403);

    const { agent: hub } = await signUp({ ...ngoProfile(7), roles: ['receiver', 'donor'], organization: { name: 'Hub', type: 'food_bank' } });
    const own = (await hub.post('/api/listings').send(listingBody()).expect(201)).body.listing;
    await claim(hub, own.id, 5, {}, 400);
  });

  it('withdrawing a batch closes its open claims and frees couriers', async () => {
    const { donor, ngo1, ngo2, listingId, courier } = await setup();
    const a = (await claim(ngo1.agent, listingId, 10, { courierId: courier.id })).body.reservation.id;
    const b = (await claim(ngo2.agent, listingId, 10)).body.reservation.id;
    await donor.agent.post(`/api/reservations/${a}/accept`).send({}).expect(200);
    await donor.agent.post(`/api/listings/${listingId}/withdraw`).send({ reason: 'Fire safety inspection' }).expect(200);

    assert.equal((await Reservation.findById(a)).status, 'cancelled');
    assert.equal((await Reservation.findById(b)).status, 'declined');
    assert.equal((await Courier.findById(courier.id)).activeReservation, null);
    assert.equal((await request(app).get('/api/listings').expect(200)).body.total, 0);
  });

  it('expires batches past best-before, lapses pending claims and frees their couriers', async () => {
    const { ngo1, listingId, courier } = await setup();
    const id = (await claim(ngo1.agent, listingId, 10, { courierId: courier.id })).body.reservation.id;
    await sweepExpired(new Date(Date.now() + 7 * HOUR));
    assert.equal((await Listing.findById(listingId)).status, 'expired');
    assert.equal((await Reservation.findById(id)).status, 'expired');
    assert.equal((await Courier.findById(courier.id)).activeReservation, null);
  });

  it('prevents editing the weight below what is already claimed', async () => {
    const { donor, ngo1, listingId } = await setup();
    const id = (await claim(ngo1.agent, listingId, 28)).body.reservation.id;
    await donor.agent.post(`/api/reservations/${id}/accept`).send({}).expect(200);
    await donor.agent.put(`/api/listings/${listingId}`).send(listingBody({ weightKg: 20 })).expect(400);
    const ok = await donor.agent.put(`/api/listings/${listingId}`).send(listingBody({ weightKg: 35 })).expect(200);
    assert.equal(ok.body.listing.remainingKg, 7);
  });
});

describe('demo data', () => {
  it('loads consistent batches, fleets and public stats', async () => {
    await seedDemoData();
    for (const l of await Listing.find()) {
      const [committed] = await Reservation.aggregate([
        { $match: { listing: l._id, status: { $in: ['accepted', 'collected', 'delivered'] } } },
        { $group: { _id: null, kg: { $sum: '$weightKg' } } },
      ]);
      if (l.status !== 'withdrawn') assert.equal(l.remainingKg, l.weightKg - (committed?.kg ?? 0), l.title);
    }
    const statuses = new Set((await Listing.find()).map((l) => l.status));
    for (const s of ['open', 'completed', 'expired', 'withdrawn']) assert.ok(statuses.has(s), `missing ${s}`);

    // Every busy courier points at a live claim it is assigned to.
    for (const c of await Courier.find({ activeReservation: { $ne: null } })) {
      const r = await Reservation.findById(c.activeReservation);
      assert.ok(['pending', 'accepted', 'collected'].includes(r.status));
      assert.ok(r.courier.equals(c._id));
    }

    const stats = (await request(app).get('/api/stats').expect(200)).body;
    assert.equal(stats.donors, 6);
    assert.equal(stats.receivers, 6);
    assert.ok(stats.openBatches >= 8);

    const hub = request.agent(app);
    await hub.post('/api/auth/login').send({ email: 'dispatch@annapurnahub.example', password: 'spareplate123' }).expect(200);
    const ngoView = (await hub.get('/api/dashboard?as=receiver').expect(200)).body;
    assert.ok(ngoView.fleet.some((c) => c.status === 'to_dropoff' && c.task.tempLog.status === 'verified'));
    assert.ok(ngoView.map.pickups.length > 0 && ngoView.map.dropoffs.length > 0);
  });
});

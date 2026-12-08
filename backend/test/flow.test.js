import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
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
  role: 'donor',
  organization: { name: 'Saffron Courtyard', type: 'caterer' },
  phone: '+91 98220 41736',
  city: 'Pune',
  area: 'Koregaon Park',
  address: 'Lane 6, North Main Road',
};
const receiverProfile = (n = 1) => ({
  name: `Receiver ${n}`,
  email: `ngo${n}@test.example`,
  password: 'shelter-pass',
  role: 'receiver',
  organization: { name: `Seva Trust ${n}`, type: 'ngo' },
  phone: '+91 98500 23419',
  city: 'Pune',
});
const listingBody = (overrides = {}) => ({
  title: 'Veg pulao and dal from lunch buffet',
  category: 'cooked_meal',
  dietType: 'veg',
  quantity: 100,
  unit: 'servings',
  expiresAt: inHours(6),
  pickupStart: inHours(-0.5),
  pickupEnd: inHours(4),
  pickup: { address: 'Lane 6, North Main Road', city: 'Pune', area: 'Koregaon Park', contactPhone: '+91 98220 41736' },
  ...overrides,
});

async function signUp(profile) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send(profile).expect(201);
  return { agent, user: res.body.user };
}

before(async () => {
  await connectDatabase({ uri: process.env.TEST_MONGO_URI, ephemeral: true });
});
after(disconnectDatabase);
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Listing.deleteMany({}), Reservation.deleteMany({})]);
});

describe('auth', () => {
  it('registers, returns the session user without the password hash, and logs in again', async () => {
    const { agent, user } = await signUp(donorProfile);
    assert.equal(user.role, 'donor');
    assert.equal(user.passwordHash, undefined);
    assert.ok(user.id);

    const me = await agent.get('/api/auth/me').expect(200);
    assert.equal(me.body.user.email, donorProfile.email);

    await agent.post('/api/auth/logout').expect(204);
    const guest = await agent.get('/api/auth/me').expect(200);
    assert.equal(guest.body.user, null);
    await agent.get('/api/dashboard').expect(401);
    await request(app).post('/api/auth/login').send({ email: donorProfile.email, password: 'wrong-pass' }).expect(401);
    await request(app).post('/api/auth/login').send({ email: donorProfile.email, password: donorProfile.password }).expect(200);
  });

  it('rejects duplicate emails and organization types that do not match the role', async () => {
    await signUp(donorProfile);
    await request(app).post('/api/auth/register').send(donorProfile).expect(409);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...receiverProfile(), organization: { name: 'X', type: 'hotel' } })
      .expect(400);
    assert.ok(res.body.fields['organization.type']);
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

describe('listings', () => {
  it('validates the pickup window against the best-before time', async () => {
    const { agent } = await signUp(donorProfile);
    const res = await agent.post('/api/listings').send(listingBody({ pickupEnd: inHours(8) })).expect(400);
    assert.match(res.body.fields.pickupEnd, /before the best-before/);
  });

  it('only lets donors create listings and hides contact details from anonymous visitors', async () => {
    const { agent: receiver } = await signUp(receiverProfile());
    await receiver.post('/api/listings').send(listingBody()).expect(403);

    const { agent: donor } = await signUp(donorProfile);
    const { body } = await donor.post('/api/listings').send(listingBody()).expect(201);
    assert.equal(body.listing.quantityRemaining, 100);

    const anon = await request(app).get(`/api/listings/${body.listing.id}`).expect(200);
    assert.equal(anon.body.listing.pickup.address, undefined);
    assert.equal(anon.body.listing.pickup.contactPhone, undefined);
    assert.equal(anon.body.listing.donor.organization.name, 'Saffron Courtyard');

    const signedIn = await receiver.get(`/api/listings/${body.listing.id}`).expect(200);
    assert.equal(signedIn.body.listing.pickup.address, 'Lane 6, North Main Road');
    assert.equal(signedIn.body.listing.pickup.contactPhone, undefined);
  });

  it('filters the browse feed by search, diet and city', async () => {
    const { agent } = await signUp(donorProfile);
    await agent.post('/api/listings').send(listingBody()).expect(201);
    await agent.post('/api/listings').send(listingBody({ title: 'Chicken curry', dietType: 'non_veg' })).expect(201);
    await agent
      .post('/api/listings')
      .send(listingBody({ title: 'Bread loaves', pickup: { ...listingBody().pickup, city: 'Mumbai' } }))
      .expect(201);

    const all = await request(app).get('/api/listings').expect(200);
    assert.equal(all.body.total, 3);
    assert.deepEqual(all.body.cities, ['Mumbai', 'Pune']);

    const veg = await request(app).get('/api/listings?diet=veg,vegan&city=pune').expect(200);
    assert.deepEqual(veg.body.items.map((l) => l.title), ['Veg pulao and dal from lunch buffet']);

    const search = await request(app).get('/api/listings?q=curry').expect(200);
    assert.equal(search.body.total, 1);
  });
});

describe('reservation lifecycle', () => {
  async function setup() {
    const donor = await signUp(donorProfile);
    const r1 = await signUp(receiverProfile(1));
    const r2 = await signUp(receiverProfile(2));
    const { body } = await donor.agent.post('/api/listings').send(listingBody()).expect(201);
    return { donor, r1, r2, listingId: body.listing.id };
  }
  const reserve = (agent, listingId, quantity, expectStatus = 201) =>
    agent
      .post(`/api/listings/${listingId}/reservations`)
      .send({ quantity, pickupEta: inHours(1), note: 'Evening meal line' })
      .expect(expectStatus);

  it('runs request -> accept -> collect with a pickup code and progressive contact sharing', async () => {
    const { donor, r1, listingId } = await setup();

    const created = await reserve(r1.agent, listingId, 60);
    const id = created.body.reservation.id;
    assert.equal(created.body.reservation.status, 'pending');
    assert.equal(created.body.reservation.listing.pickup.contactPhone, undefined);
    await reserve(r1.agent, listingId, 10, 409); // duplicate active request

    const accepted = await donor.agent.post(`/api/reservations/${id}/accept`).send({}).expect(200);
    assert.equal(accepted.body.reservation.status, 'accepted');
    assert.equal(accepted.body.reservation.pickupCode, undefined, 'donor must not see the code');

    const mine = await r1.agent.get(`/api/reservations/${id}`).expect(200);
    const code = mine.body.reservation.pickupCode;
    assert.match(code, /^\d{4}$/);
    assert.equal(mine.body.reservation.listing.pickup.contactPhone, '+91 98220 41736');
    assert.equal((await Listing.findById(listingId)).quantityRemaining, 40);

    const wrong = code === '0000' ? '1111' : '0000';
    await donor.agent.post(`/api/reservations/${id}/collect`).send({ code: wrong }).expect(400);
    const collected = await donor.agent.post(`/api/reservations/${id}/collect`).send({ code }).expect(200);
    assert.equal(collected.body.reservation.status, 'collected');
    assert.deepEqual(
      collected.body.reservation.history.map((h) => h.status),
      ['pending', 'accepted', 'collected'],
    );

    const dash = await donor.agent.get('/api/dashboard').expect(200);
    assert.equal(dash.body.summary.collected.pickups, 1);
    assert.deepEqual(dash.body.summary.collected.quantities, [{ unit: 'servings', total: 60 }]);
  });

  it('supports partial acceptance and auto-declines the rest once fully reserved', async () => {
    const { donor, r1, r2, listingId } = await setup();
    const a = (await reserve(r1.agent, listingId, 80)).body.reservation.id;
    const b = (await reserve(r2.agent, listingId, 50)).body.reservation.id;

    await donor.agent.post(`/api/reservations/${b}/accept`).send({ quantity: 60 }).expect(400); // more than requested
    await donor.agent.post(`/api/reservations/${a}/accept`).send({}).expect(200);
    const conflict = await donor.agent.post(`/api/reservations/${b}/accept`).send({}).expect(409);
    assert.match(conflict.body.message, /Only 20 servings left/);

    const partial = await donor.agent.post(`/api/reservations/${b}/accept`).send({ quantity: 20 }).expect(200);
    assert.equal(partial.body.reservation.quantity, 20);
    assert.equal(partial.body.reservation.requestedQuantity, 50);

    const listing = await Listing.findById(listingId);
    assert.equal(listing.quantityRemaining, 0);
    assert.equal(listing.status, 'reserved');
    await reserve((await signUp(receiverProfile(3))).agent, listingId, 1, 409);
  });

  it('returns quantity to the listing when an accepted pickup is cancelled', async () => {
    const { donor, r1, listingId } = await setup();
    const id = (await reserve(r1.agent, listingId, 100)).body.reservation.id;
    await donor.agent.post(`/api/reservations/${id}/accept`).send({}).expect(200);
    assert.equal((await Listing.findById(listingId)).status, 'reserved');

    await donor.agent.post(`/api/reservations/${id}/decline`).send({}).expect(409); // accepted, not pending
    const cancelled = await r1.agent.post(`/api/reservations/${id}/cancel`).send({ reason: 'Van broke down' }).expect(200);
    assert.equal(cancelled.body.reservation.decisionNote, 'Van broke down');

    const listing = await Listing.findById(listingId);
    assert.equal(listing.quantityRemaining, 100);
    assert.equal(listing.status, 'open');
  });

  it('keeps reservations private to their donor and receiver', async () => {
    const { r1, r2, listingId } = await setup();
    const id = (await reserve(r1.agent, listingId, 10)).body.reservation.id;
    await r2.agent.get(`/api/reservations/${id}`).expect(404);
    await r2.agent.post(`/api/reservations/${id}/cancel`).send({}).expect(404);
    await r1.agent.post(`/api/reservations/${id}/accept`).send({}).expect(403);
  });

  it('withdrawing a listing closes its open requests', async () => {
    const { donor, r1, r2, listingId } = await setup();
    const a = (await reserve(r1.agent, listingId, 10)).body.reservation.id;
    const b = (await reserve(r2.agent, listingId, 10)).body.reservation.id;
    await donor.agent.post(`/api/reservations/${a}/accept`).send({}).expect(200);
    await donor.agent.post(`/api/listings/${listingId}/withdraw`).send({ reason: 'Fire safety inspection' }).expect(200);

    assert.equal((await Reservation.findById(a)).status, 'cancelled');
    assert.equal((await Reservation.findById(b)).status, 'declined');
    const browse = await request(app).get('/api/listings').expect(200);
    assert.equal(browse.body.total, 0);
  });

  it('expires listings past best-before and lapses their pending requests', async () => {
    const { r1, listingId } = await setup();
    const id = (await reserve(r1.agent, listingId, 10)).body.reservation.id;
    await sweepExpired(new Date(Date.now() + 7 * HOUR));
    assert.equal((await Listing.findById(listingId)).status, 'expired');
    assert.equal((await Reservation.findById(id)).status, 'expired');
  });

  it('prevents editing quantity below what is already reserved', async () => {
    const { donor, r1, listingId } = await setup();
    const id = (await reserve(r1.agent, listingId, 70)).body.reservation.id;
    await donor.agent.post(`/api/reservations/${id}/accept`).send({}).expect(200);
    await donor.agent.put(`/api/listings/${listingId}`).send(listingBody({ quantity: 50 })).expect(400);
    const ok = await donor.agent.put(`/api/listings/${listingId}`).send(listingBody({ quantity: 90 })).expect(200);
    assert.equal(ok.body.listing.quantityRemaining, 20);
  });
});

describe('demo seed', () => {
  it('loads consistent demo data', async () => {
    await seedDemoData();
    const listings = await Listing.find();
    for (const l of listings) {
      const committed = await Reservation.aggregate([
        { $match: { listing: l._id, status: { $in: ['accepted', 'collected'] } } },
        { $group: { _id: null, q: { $sum: '$quantity' } } },
      ]);
      if (l.status !== 'withdrawn') assert.equal(l.quantityRemaining, l.quantity - (committed[0]?.q ?? 0), l.title);
    }
    const statuses = new Set(listings.map((l) => l.status));
    for (const s of ['open', 'completed', 'expired', 'withdrawn']) assert.ok(statuses.has(s), `missing ${s}`);

    const stats = await request(app).get('/api/stats').expect(200);
    assert.equal(stats.body.donors, 5);
    assert.equal(stats.body.receivers, 5);
    assert.equal(stats.body.openListings, 9);
    assert.ok(stats.body.collected.pickups >= 0);
  });
});

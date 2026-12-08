import crypto from 'node:crypto';
import { RESERVATION_STATUS as RS, TEMPERATURE_RULES, temperatureStatus } from '../constants.js';
import { Counter } from '../models/Counter.js';
import { Courier } from '../models/Courier.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
import { User } from '../models/User.js';
import { avatarImage, listingImage, verificationPhotos } from '../services/images.js';
import { syncListingStatus } from '../services/listingStatus.js';

export const DEMO_PASSWORD = 'spareplate123';

const USERS = {
  saffron: {
    name: 'Rohan Mehta',
    email: 'rohan@saffroncourtyard.example',
    roles: ['donor'],
    organization: { name: 'Saffron Courtyard Banquets', type: 'caterer' },
    phone: '+91 98220 41736',
    city: 'Pune',
    area: 'Koregaon Park',
    address: 'Lane 6, North Main Road',
    location: { lat: 18.5362, lng: 73.8933 },
  },
  shivneri: {
    name: 'Prakash Jadhav',
    email: 'canteen@shivneri-institute.example',
    roles: ['donor'],
    organization: { name: 'Shivneri Institute Main Canteen', type: 'canteen' },
    phone: '+91 94231 77802',
    city: 'Pune',
    area: 'Kothrud',
    address: 'Gate 2, Paud Road, near Vanaz Metro',
    location: { lat: 18.5074, lng: 73.8077 },
  },
  dailyCrumb: {
    name: 'Aisha Sayed',
    email: 'aisha@dailycrumb.example',
    roles: ['donor'],
    organization: { name: 'Daily Crumb Bakery', type: 'bakery' },
    phone: '+91 90110 52348',
    city: 'Pune',
    area: 'Baner',
    address: 'Shop 4, Sai Plaza, Baner Road',
    location: { lat: 18.559, lng: 73.7868 },
  },
  lakeside: {
    name: 'Vikram Nair',
    email: 'fnb@lakesideresidency.example',
    roles: ['donor'],
    organization: { name: 'Lakeside Residency Hotel', type: 'hotel' },
    phone: '+91 97640 18820',
    city: 'Pune',
    area: 'Viman Nagar',
    address: 'Plot 11, Nagar Road',
    location: { lat: 18.5679, lng: 73.9143 },
  },
  harbour: {
    name: 'Farhan Qureshi',
    email: 'ops@harbourlinecaterers.example',
    roles: ['donor'],
    organization: { name: 'Harbour Line Caterers', type: 'caterer' },
    phone: '+91 98200 66431',
    city: 'Mumbai',
    area: 'Andheri East',
    address: 'Unit 12, Marol Industrial Estate',
    location: { lat: 19.1136, lng: 72.8697 },
  },
  rotiSeva: {
    name: 'Meera Deshpande',
    email: 'meera@rotiseva.example',
    roles: ['receiver'],
    organization: { name: 'Roti Seva Foundation', type: 'ngo' },
    phone: '+91 98500 23419',
    city: 'Pune',
    area: 'Hadapsar',
    address: 'Office 3, Magarpatta Road',
    location: { lat: 18.5089, lng: 73.926 },
  },
  asha: {
    name: "Joseph D'Souza",
    email: 'joseph@ashachildrenshome.example',
    roles: ['receiver'],
    organization: { name: "Asha Children's Home", type: 'shelter' },
    phone: '+91 95949 30117',
    city: 'Pune',
    area: 'Yerawada',
    address: 'Behind St. Joseph Church',
    location: { lat: 18.5529, lng: 73.8796 },
  },
  hadapsarKitchen: {
    name: 'Sunita Pawar',
    email: 'sunita@hadapsarkitchen.example',
    roles: ['receiver'],
    organization: { name: 'Hadapsar Community Kitchen', type: 'community_kitchen' },
    phone: '+91 88050 64472',
    city: 'Pune',
    area: 'Hadapsar',
    address: 'Gondhale Nagar',
    location: { lat: 18.4966, lng: 73.9417 },
  },
  neha: {
    name: 'Neha Kulkarni',
    email: 'neha.kulkarni@example.com',
    roles: ['receiver'],
    organization: { name: 'Neha Kulkarni', type: 'individual' },
    phone: '+91 99229 81506',
    city: 'Pune',
    area: 'Baner',
    address: '',
    location: { lat: 18.5642, lng: 73.7769 },
  },
  andheriBank: {
    name: 'Imran Shaikh',
    email: 'imran@andherifoodbank.example',
    roles: ['receiver'],
    organization: { name: 'Andheri Food Bank', type: 'food_bank' },
    phone: '+91 91670 22984',
    city: 'Mumbai',
    area: 'Andheri East',
    address: 'Chakala',
    location: { lat: 19.1103, lng: 72.862 },
  },
  // Runs its own dispatch fleet and also redistributes bulk market surplus, so it holds both roles.
  hub: {
    name: 'Kiran Bhosale',
    email: 'dispatch@annapurnahub.example',
    roles: ['receiver', 'donor'],
    organization: { name: 'Annapurna Food Rescue Hub', type: 'food_bank' },
    phone: '+91 98811 40276',
    city: 'Pune',
    area: 'Shivajinagar',
    address: 'Godown 7, Agriculture College Road',
    location: { lat: 18.5308, lng: 73.8475 },
  },
};

const COURIERS = [
  { key: 'ravi', ngo: 'rotiSeva', name: 'Ravi Patil', kind: 'tempo', vehicle: 'Tata Ace · MH12 TX 4471', phone: '+91 98904 11872', capacityKg: 750 },
  { key: 'ankit', ngo: 'rotiSeva', name: 'Ankit Shinde', kind: 'two_wheeler', vehicle: 'Honda Activa · MH12 QR 2290', phone: '+91 97300 65214', capacityKg: 40 },
  { key: 'farida', ngo: 'rotiSeva', name: 'Farida Khan', kind: 'van', vehicle: 'Eeco Cargo insulated · MH12 VB 8812', phone: '+91 96230 77451', capacityKg: 400 },
  { key: 'thomas', ngo: 'asha', name: 'Thomas Mathew', kind: 'volunteer_car', vehicle: 'Maruti Ertiga · MH14 GH 1039', phone: '+91 98226 30914', capacityKg: 150 },
  { key: 'sagar', ngo: 'hadapsarKitchen', name: 'Sagar Kale', kind: 'two_wheeler', vehicle: 'TVS Jupiter · MH12 LK 5530', phone: '+91 88884 21096', capacityKg: 35 },
  { key: 'imtiaz', ngo: 'hub', name: 'Imtiaz Sheikh', kind: 'van', vehicle: 'Mahindra Supro insulated · MH12 HZ 6604', phone: '+91 99701 52388', capacityKg: 600 },
  { key: 'kavya', ngo: 'hub', name: 'Kavya Rao', kind: 'volunteer_car', vehicle: 'Hyundai i20 · MH12 NB 3378', phone: '+91 90490 77125', capacityKg: 120 },
  { key: 'manoj', ngo: 'hub', name: 'Manoj Gaikwad', kind: 'tempo', vehicle: 'Ashok Leyland Dost · MH12 FX 9047', phone: '+91 97633 80512', capacityKg: 1000, onDuty: false },
  { key: 'salim', ngo: 'andheriBank', name: 'Salim Ansari', kind: 'tempo', vehicle: 'Tata Ace · MH02 FG 7721', phone: '+91 98195 44630', capacityKg: 750 },
];

/** Batch specs with times in hours relative to now; claims describe how each one played out. */
const LISTINGS = [
  {
    donor: 'saffron',
    title: 'Veg pulao, dal makhani and jeera rice from wedding buffet',
    description:
      'Prepared for a 400-guest reception and held in hot cases until close. Packed in 10-litre food-grade containers, labelled by dish.',
    category: 'cooked_meal', dietType: 'veg', weightKg: 48, storage: 'hot', allergens: ['dairy'],
    created: -1.5, prepared: -3, expires: 3.2, pickup: [-0.5, 3],
    instructions: 'Use the service gate behind the banquet hall. Bring your own containers for the dal.',
    claims: [
      { receiver: 'rotiSeva', kg: 24, status: RS.ACCEPTED, courier: 'ravi', created: -1.2, decided: -1, eta: 0.6, note: 'We run an evening meal line for 70 people near Hadapsar station.' },
      { receiver: 'asha', kg: 12, status: RS.PENDING, courier: 'thomas', created: -0.4, eta: 1.5, note: 'For dinner at the home - 28 children and 4 staff.' },
    ],
  },
  {
    donor: 'saffron',
    title: 'Gulab jamun and kaju katli trays',
    description: 'Sweets from the same reception, untouched trays still sealed with cling film.',
    category: 'sweets', dietType: 'veg', weightKg: 9, storage: 'room_temp', allergens: ['dairy', 'nuts'],
    created: -1, prepared: -10, expires: 20, pickup: [1, 8],
    instructions: 'Ask for the stores in-charge at the service gate.',
    claims: [
      { receiver: 'neha', kg: 3, status: RS.PENDING, created: -0.3, eta: 3, note: 'Distributing at the Baner construction-site creche this evening.' },
    ],
  },
  {
    donor: 'saffron',
    title: 'Paneer butter masala and butter naan from corporate lunch',
    description: 'Lunch for a 150-person offsite, surplus portions packed in foil trays.',
    category: 'cooked_meal', dietType: 'veg', weightKg: 36, storage: 'hot', allergens: ['dairy', 'gluten'],
    created: -26, prepared: -27, expires: -18, pickup: [-26, -21],
    claims: [
      { receiver: 'rotiSeva', kg: 24, status: RS.DELIVERED, courier: 'ravi', created: -25.5, decided: -25, eta: -23, collected: -22.8, temp: 66, delivered: -22.2 },
      { receiver: 'asha', kg: 12, status: RS.DELIVERED, courier: 'thomas', created: -25, decided: -24.5, eta: -22, collected: -21.9, temp: 63, delivered: -21.5 },
    ],
  },
  {
    donor: 'saffron',
    title: 'Rajma, jeera rice and kachumber from corporate lunch',
    description: 'Lunch for a 90-person workshop; surplus held in hot cases and packed in 5 kg tubs.',
    category: 'cooked_meal', dietType: 'veg', weightKg: 20, storage: 'hot',
    created: -5, prepared: -6, expires: -0.5, pickup: [-5, -1],
    claims: [
      { receiver: 'hadapsarKitchen', kg: 20, status: RS.DELIVERED, courier: 'sagar', created: -4.8, decided: -4.6, eta: -3.5, collected: -3.3, temp: 65, delivered: -2.7 },
    ],
  },
  {
    donor: 'shivneri',
    title: 'Chapatis and mixed veg sabzi (lunch surplus)',
    description: 'Fresh from today’s lunch service. Chapatis wrapped in cloth, sabzi in steel containers we can lend against return.',
    category: 'cooked_meal', dietType: 'veg', weightKg: 18, storage: 'hot', allergens: ['gluten'],
    created: -0.75, prepared: -2, expires: 1.6, pickup: [0, 1.5],
    instructions: 'Enter from Gate 2. The canteen is next to the library block.',
    claims: [
      { receiver: 'rotiSeva', kg: 8, status: RS.PENDING, courier: 'ankit', created: -0.5, eta: 0.75, note: 'Can collect on our way back from Koregaon Park.' },
    ],
  },
  {
    donor: 'shivneri',
    title: 'Poha and upma from the breakfast counter',
    category: 'cooked_meal', dietType: 'veg', weightKg: 15, storage: 'hot', allergens: ['peanuts'],
    created: -4.5, prepared: -5, expires: -1, pickup: [-4.5, -2],
    claims: [
      { receiver: 'rotiSeva', kg: 15, status: RS.DELIVERED, courier: 'farida', created: -4.3, decided: -4.1, eta: -3.5, collected: -3.4, temp: 64, delivered: -2.8 },
    ],
  },
  {
    donor: 'shivneri',
    title: 'Bananas and seasonal fruit',
    description: 'Bananas, sweet lime and guava from the hostel mess order. Ripe, best used within a day.',
    category: 'produce', dietType: 'vegan', weightKg: 12, storage: 'room_temp',
    created: -2, expires: 28, pickup: [0.5, 9],
    instructions: 'Packed in crates at the canteen back door.',
  },
  {
    donor: 'shivneri',
    title: 'Idli and sambar from breakfast counter',
    category: 'cooked_meal', dietType: 'veg', weightKg: 20, storage: 'hot',
    created: -50, prepared: -51, expires: -44, pickup: [-50, -46],
    claims: [
      { receiver: 'hadapsarKitchen', kg: 20, status: RS.DELIVERED, courier: 'sagar', created: -49.5, decided: -49, eta: -48, collected: -47.8, temp: 61, delivered: -47.2 },
      { receiver: 'asha', kg: 10, status: RS.DECLINED, created: -49.2, decided: -49, eta: -47, decision: 'Already promised to Hadapsar Community Kitchen' },
    ],
  },
  {
    donor: 'dailyCrumb',
    title: 'Day-old multigrain loaves and pav',
    description: 'Baked yesterday morning, fine for toast or with bhaji. Sliced loaves bagged singly, pav in packs of six.',
    category: 'bakery', dietType: 'veg', weightKg: 9, storage: 'room_temp', allergens: ['gluten'],
    created: -3, prepared: -27, expires: 30, pickup: [1, 6],
    instructions: 'Collect from the counter and mention Spare Plate.',
    claims: [
      { receiver: 'neha', kg: 3, status: RS.CANCELLED, created: -2.5, decided: -2, eta: 2, decision: 'Plans changed, will claim again tomorrow' },
    ],
  },
  {
    donor: 'dailyCrumb',
    title: 'Assorted cream pastries',
    description: 'Black forest and pineapple pastries from the display counter, boxed in fours.',
    category: 'sweets', dietType: 'egg', weightKg: 4, storage: 'refrigerated', allergens: ['dairy', 'gluten', 'egg'],
    created: -0.5, prepared: -6, expires: 5, pickup: [0.25, 4],
    instructions: 'Needs an insulated bag in this weather.',
  },
  {
    donor: 'dailyCrumb',
    title: 'Garlic bread',
    category: 'bakery', dietType: 'veg', weightKg: 5, storage: 'room_temp',
    created: -20, expires: 10, pickup: [-19, 4], status: 'withdrawn', withdrawnReason: 'Sold out at the counter',
  },
  {
    donor: 'lakeside',
    title: 'Breakfast buffet leftovers: poha, upma and boiled eggs',
    description: 'From this morning’s buffet. Kept covered; eggs packed separately so they can be left out for vegetarian kitchens.',
    category: 'cooked_meal', dietType: 'egg', weightKg: 14, storage: 'hot', allergens: ['egg', 'peanuts'],
    created: -0.6, prepared: -3, expires: 1.2, pickup: [-0.25, 1.1],
    instructions: 'Staff entrance on the left of the main porch. Call the F&B desk on arrival.',
  },
  {
    donor: 'lakeside',
    title: 'Paneer tikka and jeera rice from conference lunch',
    description: 'Untouched chafing-dish trays from a 200-cover conference lunch, transferred to insulated Cambros.',
    category: 'cooked_meal', dietType: 'veg', weightKg: 30, storage: 'hot', allergens: ['dairy'],
    created: -1.8, prepared: -2.5, expires: 2.5, pickup: [-1.5, 1],
    claims: [
      { receiver: 'hub', kg: 30, status: RS.COLLECTED, courier: 'imtiaz', created: -1.6, decided: -1.4, eta: -0.6, collected: -0.4, temp: 68 },
    ],
  },
  {
    donor: 'lakeside',
    title: 'Sealed fruit juice tetra packs (200 ml)',
    description: 'Mixed fruit and mango, from cancelled conference kits. All packs sealed, best-before in March.',
    category: 'beverages', dietType: 'vegan', weightKg: 12, storage: 'room_temp',
    created: -4, expires: 340, pickup: [2, 26],
    instructions: 'Stored at the loading bay; collect any time between 10 am and 8 pm.',
  },
  {
    donor: 'lakeside',
    title: 'Dinner buffet: veg biryani and raita',
    category: 'cooked_meal', dietType: 'veg', weightKg: 16, storage: 'refrigerated', allergens: ['dairy'],
    created: -40, prepared: -41, expires: -30, pickup: [-40, -32],
    claims: [
      { receiver: 'rotiSeva', kg: 16, status: RS.EXPIRED, created: -39, decided: -30, eta: -33, decision: 'The food passed its best-before time', system: true },
    ],
  },
  {
    donor: 'hub',
    title: 'Tomatoes, onions and potatoes from APMC market surplus',
    description: 'Sorted market surplus, sound but cosmetically imperfect. Packed in 20 kg crates for community kitchens.',
    category: 'produce', dietType: 'vegan', weightKg: 60, storage: 'room_temp',
    created: -2.2, expires: 30, pickup: [0, 10],
    instructions: 'Godown 7 loading bay. Crates must be returned on the next run.',
  },
  {
    donor: 'harbour',
    title: 'Chicken biryani from corporate lunch',
    description: 'Surplus from a 200-plate office lunch, in sealed aluminium containers of 5 portions each.',
    category: 'cooked_meal', dietType: 'non_veg', weightKg: 32, storage: 'hot',
    created: -0.8, prepared: -2.5, expires: 3, pickup: [0, 2.5],
    instructions: 'Loading dock at the rear of Unit 12.',
    claims: [
      { receiver: 'andheriBank', kg: 20, status: RS.ACCEPTED, courier: 'salim', created: -0.6, decided: -0.4, eta: 0.7, note: 'Van will come with two volunteers.' },
    ],
  },
];

const HOUR = 3_600_000;
const FIVE_MIN = 300_000;

function buildHistory(spec, at, ids) {
  const { donorId, receiverId, courier } = ids;
  const decidedBy = spec.status === RS.CANCELLED ? receiverId : spec.system ? null : donorId;
  const history = [{ status: RS.PENDING, at: at(spec.created), by: receiverId, note: 'Claim sent' }];
  if (courier) {
    history.push({
      status: RS.PENDING,
      event: 'courier_assigned',
      at: at(spec.created),
      by: receiverId,
      note: `Assigned ${courier.name} · ${courier.vehicle}`,
    });
  }
  const scheduled = [RS.ACCEPTED, RS.COLLECTED, RS.DELIVERED].includes(spec.status);
  if (scheduled) history.push({ status: RS.ACCEPTED, at: at(spec.decided), by: donorId, note: 'Claim accepted' });
  else if (spec.status !== RS.PENDING) history.push({ status: spec.status, at: at(spec.decided), by: decidedBy, note: spec.decision });

  if ([RS.COLLECTED, RS.DELIVERED].includes(spec.status)) {
    history.push({ status: RS.COLLECTED, at: at(spec.collected), by: donorId, note: 'Handed over and confirmed with pickup code' });
  }
  if (spec.temp !== undefined) {
    history.push({ status: RS.COLLECTED, event: 'temperature_logged', at: at(spec.collected), by: receiverId, note: `${spec.temp}°C verified (${TEMPERATURE_RULES.hot.label})` });
  }
  if (spec.status === RS.DELIVERED) {
    history.push({ status: RS.DELIVERED, at: at(spec.delivered), by: receiverId, note: 'Delivered to the drop-off centre' });
  }
  return history.sort((a, b) => a.at - b.at);
}

/** Wipes the database and loads demo accounts, fleets, batches and claims. */
export async function seedDemoData(now = Date.now()) {
  const at = (hours) => new Date(Math.round((now + hours * HOUR) / FIVE_MIN) * FIVE_MIN);

  await Promise.all([
    User.deleteMany({}),
    Listing.deleteMany({}),
    Reservation.deleteMany({}),
    Courier.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  const passwordHash = await User.hashPassword(DEMO_PASSWORD);
  const keys = Object.keys(USERS);
  const created = await User.insertMany(
    keys.map((k) => ({ ...USERS[k], passwordHash, avatarUrl: avatarImage(USERS[k].organization.type, USERS[k].email) })),
  );
  const users = Object.fromEntries(keys.map((k, i) => [k, created[i]]));

  const couriers = {};
  for (const c of COURIERS) {
    const { key, ngo, ...fields } = c;
    couriers[key] = await Courier.create({ ...fields, ngo: users[ngo]._id, base: users[ngo].location });
  }

  let batchNo = 3400;
  for (const spec of LISTINGS) {
    batchNo += 1;
    const donor = users[spec.donor];
    const claims = spec.claims ?? [];
    const committed = claims
      .filter((r) => [RS.ACCEPTED, RS.COLLECTED, RS.DELIVERED].includes(r.status))
      .reduce((sum, r) => sum + r.kg, 0);

    const listing = new Listing({
      batchNo,
      donor: donor._id,
      title: spec.title,
      description: spec.description ?? '',
      category: spec.category,
      dietType: spec.dietType,
      weightKg: spec.weightKg,
      remainingKg: spec.weightKg - committed,
      storage: spec.storage,
      allergens: spec.allergens ?? [],
      imageUrl: listingImage(spec.category, batchNo),
      preparedAt: spec.prepared === undefined ? undefined : at(spec.prepared),
      expiresAt: at(spec.expires),
      pickupStart: at(spec.pickup[0]),
      pickupEnd: at(spec.pickup[1]),
      pickup: {
        address: donor.address,
        area: donor.area,
        city: donor.city,
        instructions: spec.instructions ?? '',
        contactPhone: donor.phone,
        location: donor.location,
      },
      status: spec.status ?? 'open',
      withdrawnReason: spec.withdrawnReason,
      createdAt: at(spec.created),
      updatedAt: at(spec.created),
    });
    await listing.save({ timestamps: false });

    for (const r of claims) {
      const receiver = users[r.receiver];
      const courier = r.courier ? couriers[r.courier] : null;
      const history = buildHistory(r, at, { donorId: donor._id, receiverId: receiver._id, courier });
      const reservation = new Reservation({
        listing: listing._id,
        donor: donor._id,
        receiver: receiver._id,
        weightKg: r.kg,
        requestedKg: r.kg,
        pickupEta: at(r.eta),
        note: r.note ?? '',
        status: r.status,
        pickupCode: [RS.ACCEPTED, RS.COLLECTED, RS.DELIVERED].includes(r.status) ? String(crypto.randomInt(1000, 10000)) : undefined,
        decisionNote: r.decision,
        courier: courier?._id ?? null,
        assignedAt: courier ? at(r.created) : undefined,
        collectedAt: r.collected === undefined ? undefined : at(r.collected),
        deliveredAt: r.delivered === undefined ? undefined : at(r.delivered),
        tempLogs: r.temp === undefined ? [] : [{ celsius: r.temp, status: temperatureStatus(spec.storage, r.temp), at: at(r.collected) }],
        history,
        createdAt: history[0].at,
        updatedAt: history.at(-1).at,
      });
      if (r.collected !== undefined) reservation.photos = verificationPhotos(reservation.id);
      await reservation.save({ timestamps: false });

      // Couriers stay booked until the food is delivered.
      if (courier && [RS.PENDING, RS.ACCEPTED, RS.COLLECTED].includes(r.status)) {
        await Courier.updateOne({ _id: courier._id }, { $set: { activeReservation: reservation._id } });
      }
    }
    await syncListingStatus(listing._id, new Date(now));
  }

  await Counter.create({ _id: 'listing', seq: batchNo - 3400 });
  return { users: created.length, listings: LISTINGS.length, couriers: COURIERS.length };
}

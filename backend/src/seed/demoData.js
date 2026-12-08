import crypto from 'node:crypto';
import { RESERVATION_STATUS as RS } from '../constants.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
import { User } from '../models/User.js';
import { syncListingStatus } from '../services/listingStatus.js';

export const DEMO_PASSWORD = 'spareplate123';

const USERS = {
  saffron: {
    name: 'Rohan Mehta',
    email: 'rohan@saffroncourtyard.example',
    role: 'donor',
    organization: { name: 'Saffron Courtyard Banquets', type: 'caterer' },
    phone: '+91 98220 41736',
    city: 'Pune',
    area: 'Koregaon Park',
    address: 'Lane 6, North Main Road',
  },
  shivneri: {
    name: 'Prakash Jadhav',
    email: 'canteen@shivneri-institute.example',
    role: 'donor',
    organization: { name: 'Shivneri Institute Main Canteen', type: 'canteen' },
    phone: '+91 94231 77802',
    city: 'Pune',
    area: 'Kothrud',
    address: 'Gate 2, Paud Road, near Vanaz Metro',
  },
  dailyCrumb: {
    name: 'Aisha Sayed',
    email: 'aisha@dailycrumb.example',
    role: 'donor',
    organization: { name: 'Daily Crumb Bakery', type: 'bakery' },
    phone: '+91 90110 52348',
    city: 'Pune',
    area: 'Baner',
    address: 'Shop 4, Sai Plaza, Baner Road',
  },
  lakeside: {
    name: 'Vikram Nair',
    email: 'fnb@lakesideresidency.example',
    role: 'donor',
    organization: { name: 'Lakeside Residency Hotel', type: 'hotel' },
    phone: '+91 97640 18820',
    city: 'Pune',
    area: 'Viman Nagar',
    address: 'Plot 11, Nagar Road',
  },
  harbour: {
    name: 'Farhan Qureshi',
    email: 'ops@harbourlinecaterers.example',
    role: 'donor',
    organization: { name: 'Harbour Line Caterers', type: 'caterer' },
    phone: '+91 98200 66431',
    city: 'Mumbai',
    area: 'Andheri East',
    address: 'Unit 12, Marol Industrial Estate',
  },
  rotiSeva: {
    name: 'Meera Deshpande',
    email: 'meera@rotiseva.example',
    role: 'receiver',
    organization: { name: 'Roti Seva Foundation', type: 'ngo' },
    phone: '+91 98500 23419',
    city: 'Pune',
    area: 'Hadapsar',
    address: 'Office 3, Magarpatta Road',
  },
  asha: {
    name: "Joseph D'Souza",
    email: 'joseph@ashachildrenshome.example',
    role: 'receiver',
    organization: { name: "Asha Children's Home", type: 'shelter' },
    phone: '+91 95949 30117',
    city: 'Pune',
    area: 'Yerawada',
    address: 'Behind St. Joseph Church',
  },
  hadapsarKitchen: {
    name: 'Sunita Pawar',
    email: 'sunita@hadapsarkitchen.example',
    role: 'receiver',
    organization: { name: 'Hadapsar Community Kitchen', type: 'community_kitchen' },
    phone: '+91 88050 64472',
    city: 'Pune',
    area: 'Hadapsar',
    address: 'Gondhale Nagar',
  },
  neha: {
    name: 'Neha Kulkarni',
    email: 'neha.kulkarni@example.com',
    role: 'receiver',
    organization: { name: 'Neha Kulkarni', type: 'individual' },
    phone: '+91 99229 81506',
    city: 'Pune',
    area: 'Baner',
    address: '',
  },
  andheriBank: {
    name: 'Imran Shaikh',
    email: 'imran@andherifoodbank.example',
    role: 'receiver',
    organization: { name: 'Andheri Food Bank', type: 'food_bank' },
    phone: '+91 91670 22984',
    city: 'Mumbai',
    area: 'Andheri East',
    address: 'Chakala',
  },
};

/** Listing specs with times in hours relative to now; reservations describe how each request played out. */
const LISTINGS = [
  {
    donor: 'saffron',
    title: 'Veg pulao, dal makhani and jeera rice from wedding buffet',
    description:
      'Prepared for a 400-guest reception last night and held in hot cases until close. Packed in 10-litre food-grade containers, labelled by dish.',
    category: 'cooked_meal', dietType: 'veg', quantity: 120, unit: 'servings', storage: 'room_temp', allergens: ['dairy'],
    created: -1.5, prepared: -3, expires: 5, pickup: [-0.5, 3],
    instructions: 'Use the service gate behind the banquet hall. Bring your own containers for the dal.',
    reservations: [
      { receiver: 'rotiSeva', quantity: 60, status: RS.ACCEPTED, created: -1.2, decided: -1, eta: 1, note: 'We run an evening meal line for 70 people near Hadapsar station.' },
      { receiver: 'asha', quantity: 30, status: RS.PENDING, created: -0.4, eta: 1.5, note: 'For dinner at the home - 28 children and 4 staff.' },
    ],
  },
  {
    donor: 'saffron',
    title: 'Gulab jamun and kaju katli trays',
    description: 'Sweets from the same reception, untouched trays still sealed with cling film.',
    category: 'sweets', dietType: 'veg', quantity: 6, unit: 'trays', storage: 'room_temp', allergens: ['dairy', 'nuts'],
    created: -1, prepared: -10, expires: 20, pickup: [1, 8],
    instructions: 'Ask for the stores in-charge at the service gate.',
    reservations: [
      { receiver: 'neha', quantity: 2, status: RS.PENDING, created: -0.3, eta: 3, note: 'Distributing at the Baner construction-site creche this evening.' },
    ],
  },
  {
    donor: 'saffron',
    title: 'Paneer butter masala and butter naan from corporate lunch',
    description: 'Lunch for a 150-person offsite, surplus portions packed in foil trays.',
    category: 'cooked_meal', dietType: 'veg', quantity: 90, unit: 'servings', storage: 'room_temp', allergens: ['dairy', 'gluten'],
    created: -26, prepared: -27, expires: -18, pickup: [-26, -21],
    reservations: [
      { receiver: 'rotiSeva', quantity: 60, status: RS.COLLECTED, created: -25.5, decided: -25, eta: -23, collected: -22.8 },
      { receiver: 'asha', quantity: 30, status: RS.COLLECTED, created: -25, decided: -24.5, eta: -22, collected: -21.9 },
    ],
  },
  {
    donor: 'shivneri',
    title: 'Chapatis and mixed veg sabzi (lunch surplus)',
    description: 'Fresh from today’s lunch service. Chapatis wrapped in cloth, sabzi in steel containers that we can lend against return.',
    category: 'cooked_meal', dietType: 'veg', quantity: 45, unit: 'servings', storage: 'room_temp', allergens: ['gluten'],
    created: -0.75, prepared: -2, expires: 4, pickup: [0, 2.5],
    instructions: 'Enter from Gate 2. The canteen is next to the library block.',
    reservations: [
      { receiver: 'rotiSeva', quantity: 20, status: RS.PENDING, created: -0.5, eta: 1.25, note: 'Can collect on our way back from Koregaon Park.' },
    ],
  },
  {
    donor: 'shivneri',
    title: 'Bananas and seasonal fruit',
    description: 'Bananas, sweet lime and guava from the hostel mess order. Ripe, best used within a day.',
    category: 'produce', dietType: 'vegan', quantity: 12, unit: 'kg', storage: 'room_temp',
    created: -2, expires: 28, pickup: [0.5, 9],
    instructions: 'Packed in crates at the canteen back door.',
  },
  {
    donor: 'shivneri',
    title: 'Idli and sambar from breakfast counter',
    category: 'cooked_meal', dietType: 'veg', quantity: 50, unit: 'servings', storage: 'room_temp',
    created: -50, prepared: -51, expires: -44, pickup: [-50, -46],
    reservations: [
      { receiver: 'hadapsarKitchen', quantity: 50, status: RS.COLLECTED, created: -49.5, decided: -49, eta: -48, collected: -47.8 },
      { receiver: 'asha', quantity: 25, status: RS.DECLINED, created: -49.2, decided: -49, eta: -47, decision: 'Already promised to Hadapsar Community Kitchen' },
    ],
  },
  {
    donor: 'dailyCrumb',
    title: 'Day-old multigrain loaves and pav',
    description: 'Baked yesterday morning, fine for toast or with bhaji. Sliced loaves in bags of one, pav in packs of six.',
    category: 'bakery', dietType: 'veg', quantity: 18, unit: 'packets', storage: 'room_temp', allergens: ['gluten'],
    created: -3, prepared: -27, expires: 30, pickup: [1, 6],
    instructions: 'Collect from the counter; mention Spareplate.',
    reservations: [
      { receiver: 'neha', quantity: 6, status: RS.CANCELLED, created: -2.5, decided: -2, eta: 2, decision: 'Plans changed, will request again tomorrow' },
    ],
  },
  {
    donor: 'dailyCrumb',
    title: 'Assorted cream pastries',
    description: 'Black forest and pineapple pastries from the display counter, boxed in fours.',
    category: 'sweets', dietType: 'egg', quantity: 8, unit: 'boxes', storage: 'refrigerated', allergens: ['dairy', 'gluten', 'egg'],
    created: -0.5, prepared: -6, expires: 7, pickup: [0.25, 4],
    instructions: 'Needs an insulated bag in this weather.',
  },
  {
    donor: 'dailyCrumb',
    title: 'Garlic bread',
    category: 'bakery', dietType: 'veg', quantity: 10, unit: 'packets', storage: 'room_temp',
    created: -20, expires: 10, pickup: [-19, 4], status: 'withdrawn', withdrawnReason: 'Sold out at the counter',
  },
  {
    donor: 'lakeside',
    title: 'Breakfast buffet leftovers: poha, upma and boiled eggs',
    description: 'From this morning’s buffet. Kept covered; eggs packed separately so they can be left out for vegetarian recipients.',
    category: 'cooked_meal', dietType: 'egg', quantity: 35, unit: 'servings', storage: 'room_temp', allergens: ['egg', 'peanuts'],
    created: -0.6, prepared: -3, expires: 2, pickup: [-0.25, 1.5],
    instructions: 'Staff entrance on the left of the main porch. Call the F&B desk on arrival.',
  },
  {
    donor: 'lakeside',
    title: 'Sealed fruit juice tetra packs (200 ml)',
    description: 'Mixed fruit and mango, from cancelled conference kits. All packs sealed with best-before in March.',
    category: 'beverages', dietType: 'vegan', quantity: 60, unit: 'packets', storage: 'room_temp',
    created: -4, expires: 340, pickup: [2, 26],
    instructions: 'Stored at the loading bay; collect any time between 10 am and 8 pm.',
  },
  {
    donor: 'lakeside',
    title: 'Dinner buffet: veg biryani and raita',
    category: 'cooked_meal', dietType: 'veg', quantity: 40, unit: 'servings', storage: 'refrigerated', allergens: ['dairy'],
    created: -40, prepared: -41, expires: -30, pickup: [-40, -32],
    reservations: [
      { receiver: 'rotiSeva', quantity: 40, status: RS.EXPIRED, created: -39, decided: -30, eta: -33, decision: 'The food passed its best-before time', system: true },
    ],
  },
  {
    donor: 'harbour',
    title: 'Chicken biryani from corporate lunch',
    description: 'Surplus from a 200-plate office lunch. Packed in sealed aluminium containers of 5 portions each.',
    category: 'cooked_meal', dietType: 'non_veg', quantity: 80, unit: 'servings', storage: 'room_temp',
    created: -0.8, prepared: -2.5, expires: 3.5, pickup: [0, 2.5],
    instructions: 'Loading dock at the rear of Unit 12.',
    reservations: [
      { receiver: 'andheriBank', quantity: 50, status: RS.ACCEPTED, created: -0.6, decided: -0.4, eta: 1, note: 'Van will come with two volunteers.' },
    ],
  },
];

const HOUR = 3_600_000;
const FIVE_MIN = 300_000;

function buildHistory(spec, at, donorId, receiverId) {
  const decidedBy = spec.status === RS.CANCELLED ? receiverId : spec.system ? null : donorId;
  const history = [{ status: RS.PENDING, at: at(spec.created), by: receiverId, note: 'Request sent' }];
  if ([RS.ACCEPTED, RS.COLLECTED].includes(spec.status)) {
    history.push({ status: RS.ACCEPTED, at: at(spec.decided), by: donorId, note: 'Request accepted' });
  } else if (spec.status !== RS.PENDING) {
    history.push({ status: spec.status, at: at(spec.decided), by: decidedBy, note: spec.decision });
  }
  if (spec.status === RS.COLLECTED) {
    history.push({ status: RS.COLLECTED, at: at(spec.collected), by: donorId, note: 'Handed over and confirmed with pickup code' });
  }
  return history;
}

/** Wipes the database and loads demo accounts, listings and requests. */
export async function seedDemoData(now = Date.now()) {
  const at = (hours) => new Date(Math.round((now + hours * HOUR) / FIVE_MIN) * FIVE_MIN);

  await Promise.all([User.deleteMany({}), Listing.deleteMany({}), Reservation.deleteMany({})]);

  const passwordHash = await User.hashPassword(DEMO_PASSWORD);
  const keys = Object.keys(USERS);
  const created = await User.insertMany(keys.map((k) => ({ ...USERS[k], passwordHash })));
  const users = Object.fromEntries(keys.map((k, i) => [k, created[i]]));

  for (const spec of LISTINGS) {
    const donor = users[spec.donor];
    const reservations = spec.reservations ?? [];
    const committed = reservations
      .filter((r) => [RS.ACCEPTED, RS.COLLECTED].includes(r.status))
      .reduce((sum, r) => sum + r.quantity, 0);

    const listing = new Listing({
      donor: donor._id,
      title: spec.title,
      description: spec.description ?? '',
      category: spec.category,
      dietType: spec.dietType,
      quantity: spec.quantity,
      quantityRemaining: spec.quantity - committed,
      unit: spec.unit,
      storage: spec.storage,
      allergens: spec.allergens ?? [],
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
      },
      status: spec.status ?? 'open',
      withdrawnReason: spec.withdrawnReason,
      createdAt: at(spec.created),
      updatedAt: at(spec.created),
    });
    await listing.save({ timestamps: false });

    for (const r of reservations) {
      const receiver = users[r.receiver];
      const history = buildHistory(r, at, donor._id, receiver._id);
      const reservation = new Reservation({
        listing: listing._id,
        donor: donor._id,
        receiver: receiver._id,
        quantity: r.quantity,
        requestedQuantity: r.quantity,
        pickupEta: at(r.eta),
        note: r.note ?? '',
        status: r.status,
        pickupCode: [RS.ACCEPTED, RS.COLLECTED].includes(r.status) ? String(crypto.randomInt(1000, 10000)) : undefined,
        decisionNote: r.decision,
        collectedAt: r.collected === undefined ? undefined : at(r.collected),
        history,
        createdAt: history[0].at,
        updatedAt: history.at(-1).at,
      });
      await reservation.save({ timestamps: false });
    }
    await syncListingStatus(listing._id, new Date(now));
  }

  return { users: created.length, listings: LISTINGS.length };
}

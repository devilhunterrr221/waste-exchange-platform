// Enums, labels and business rules. Identical copy of backend/src/constants.js - keep both in step.

export const ROLES = Object.freeze({ DONOR: 'donor', RECEIVER: 'receiver' });

export const ROLE_VIEW_LABELS = Object.freeze({ donor: 'Donor View', receiver: 'NGO Dispatch Hub' });

export const ORG_TYPES = Object.freeze({
  donor: [
    { value: 'restaurant', label: 'Restaurant' },
    { value: 'hotel', label: 'Hotel' },
    { value: 'canteen', label: 'College / office canteen' },
    { value: 'caterer', label: 'Caterer / banquet hall' },
    { value: 'event_organizer', label: 'Event organizer' },
    { value: 'bakery', label: 'Bakery' },
    { value: 'grocery', label: 'Grocery / supermarket' },
    { value: 'other_donor', label: 'Other food provider' },
  ],
  receiver: [
    { value: 'ngo', label: 'NGO' },
    { value: 'shelter', label: 'Shelter / home' },
    { value: 'community_kitchen', label: 'Community kitchen' },
    { value: 'food_bank', label: 'Food bank / rescue hub' },
    { value: 'individual', label: 'Individual volunteer' },
  ],
});

export const FOOD_CATEGORIES = Object.freeze([
  { value: 'cooked_meal', label: 'Cooked meals' },
  { value: 'bakery', label: 'Bakery & breads' },
  { value: 'produce', label: 'Fruit & vegetables' },
  { value: 'packaged', label: 'Packaged food' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'sweets', label: 'Sweets & desserts' },
  { value: 'beverages', label: 'Beverages' },
]);

export const DIET_TYPES = Object.freeze([
  { value: 'veg', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'egg', label: 'Contains egg' },
  { value: 'non_veg', label: 'Non-vegetarian' },
]);

export const STORAGE_TYPES = Object.freeze([
  { value: 'hot', label: 'Hot Cambro' },
  { value: 'room_temp', label: 'Ambient' },
  { value: 'refrigerated', label: 'Refrigerated' },
  { value: 'frozen', label: 'Frozen' },
]);

/** Feed filter groups used by the surplus feed ("Hot/Prepared", "Cold/Dairy", ...). */
export const FEED_GROUPS = Object.freeze([
  { value: 'hot', label: 'Hot/Prepared', match: { storage: ['hot'], category: ['cooked_meal'] } },
  { value: 'cold', label: 'Cold/Dairy', match: { storage: ['refrigerated', 'frozen'], category: ['dairy'] } },
  { value: 'bakery', label: 'Bakery', match: { category: ['bakery'] } },
  { value: 'produce', label: 'Produce', match: { category: ['produce'] } },
]);

/** One rescued meal is counted per 400 g of food. */
export const KG_PER_MEAL = 0.4;
export const mealsFromKg = (kg) => Math.floor((Number(kg) || 0) / KG_PER_MEAL + 1e-9);

/** Hours before best-before at which a batch counts as "expiring soon". */
export const URGENT_HOURS = 2;

/**
 * Food-safety temperature rules applied when a courier logs a reading at pickup
 * (hot holding at or above 60 °C, chilled at or below 5 °C, frozen at or below -18 °C).
 */
export const TEMPERATURE_RULES = Object.freeze({
  hot: { min: 60, label: 'Hot holding ≥ 60°C' },
  refrigerated: { max: 5, label: 'Chilled ≤ 5°C' },
  frozen: { max: -18, label: 'Frozen ≤ -18°C' },
  room_temp: null,
});

export function temperatureStatus(storage, celsius) {
  const rule = TEMPERATURE_RULES[storage];
  if (!rule) return 'recorded';
  if (rule.min !== undefined) return celsius >= rule.min ? 'verified' : 'out_of_range';
  return celsius <= rule.max ? 'verified' : 'out_of_range';
}

export const COURIER_KINDS = Object.freeze([
  { value: 'van', label: 'Refrigerated van' },
  { value: 'tempo', label: 'Mini truck' },
  { value: 'two_wheeler', label: 'Two-wheeler' },
  { value: 'volunteer_car', label: 'Volunteer car' },
]);

export const LISTING_STATUS = Object.freeze({
  OPEN: 'open', // weight still available to claim
  RESERVED: 'reserved', // nothing left to claim, pickups outstanding
  COMPLETED: 'completed', // all claimed food collected
  EXPIRED: 'expired', // passed best-before with nothing collected
  WITHDRAWN: 'withdrawn', // removed by donor
});

export const LISTING_STATUS_LABELS = Object.freeze({
  open: 'Open',
  reserved: 'Fully claimed',
  completed: 'Completed',
  expired: 'Expired',
  withdrawn: 'Withdrawn',
});

export const RESERVATION_STATUS = Object.freeze({
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  COLLECTED: 'collected',
  DELIVERED: 'delivered',
  DECLINED: 'declined',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
});

export const RESERVATION_STATUS_LABELS = Object.freeze({
  pending: 'Awaiting donor',
  accepted: 'Pickup scheduled',
  collected: 'Picked up',
  delivered: 'Delivered',
  declined: 'Declined',
  cancelled: 'Cancelled',
  expired: 'Lapsed',
});

export const ACTIVE_RESERVATION_STATUSES = Object.freeze(['pending', 'accepted']);
/** Statuses in which food has left the donor's kitchen. */
export const RESCUED_STATUSES = Object.freeze(['collected', 'delivered']);

export const CITY_CENTERS = Object.freeze({
  pune: { lat: 18.5204, lng: 73.8567 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  delhi: { lat: 28.6139, lng: 77.209 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
});

export const cityCenter = (city) => CITY_CENTERS[String(city ?? '').trim().toLowerCase()] ?? null;

export const formatBatchNo = (n) => (n ? `#SP-${n}` : '');

export const optionValues = (options) => options.map((o) => o.value);

export const labelOf = (options, value) => options.find((o) => o.value === value)?.label ?? value;

export const ALL_ORG_TYPES = Object.freeze([...ORG_TYPES.donor, ...ORG_TYPES.receiver]);

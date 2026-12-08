// Single source of truth for enums and display labels, shared by the API and the web client.

export const ROLES = Object.freeze({ DONOR: 'donor', RECEIVER: 'receiver' });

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
    { value: 'food_bank', label: 'Food bank' },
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

export const UNITS = Object.freeze([
  { value: 'servings', label: 'servings' },
  { value: 'kg', label: 'kg' },
  { value: 'packets', label: 'packets' },
  { value: 'trays', label: 'trays' },
  { value: 'boxes', label: 'boxes' },
  { value: 'litres', label: 'litres' },
]);

export const STORAGE_TYPES = Object.freeze([
  { value: 'room_temp', label: 'Room temperature' },
  { value: 'refrigerated', label: 'Keep refrigerated' },
  { value: 'frozen', label: 'Frozen' },
]);

export const LISTING_STATUS = Object.freeze({
  OPEN: 'open', // quantity still available to request
  RESERVED: 'reserved', // nothing left to request, pickups outstanding
  COMPLETED: 'completed', // all reserved quantity collected
  EXPIRED: 'expired', // passed best-before with nothing collected
  WITHDRAWN: 'withdrawn', // removed by donor
});

export const LISTING_STATUS_LABELS = Object.freeze({
  open: 'Open',
  reserved: 'Fully reserved',
  completed: 'Completed',
  expired: 'Expired',
  withdrawn: 'Withdrawn',
});

export const RESERVATION_STATUS = Object.freeze({
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  COLLECTED: 'collected',
  DECLINED: 'declined',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
});

export const RESERVATION_STATUS_LABELS = Object.freeze({
  pending: 'Awaiting response',
  accepted: 'Pickup scheduled',
  collected: 'Collected',
  declined: 'Declined',
  cancelled: 'Cancelled',
  expired: 'Lapsed',
});

export const ACTIVE_RESERVATION_STATUSES = Object.freeze(['pending', 'accepted']);

export const optionValues = (options) => options.map((o) => o.value);

export const labelOf = (options, value) => options.find((o) => o.value === value)?.label ?? value;

export const ALL_ORG_TYPES = Object.freeze([...ORG_TYPES.donor, ...ORG_TYPES.receiver]);

export const CITY_SUGGESTIONS = ['Pune', 'Mumbai', 'Bengaluru', 'Delhi', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad', 'Jaipur'];

export const ALLERGENS = ['dairy', 'gluten', 'nuts', 'peanuts', 'egg', 'soy', 'fish', 'shellfish', 'sesame'];

/** "Expiry window" presets in the List Surplus Food drawer. */
export const EXPIRY_WINDOWS = [
  { value: '2', label: '2 h' },
  { value: '4', label: '4 h' },
  { value: '6', label: '6 h' },
  { value: '12', label: '12 h' },
  { value: '24', label: '24 h' },
  { value: 'custom', label: 'Custom' },
];

export const READY_FROM = [
  { value: '0', label: 'Ready now' },
  { value: '30', label: 'In 30 min' },
  { value: '60', label: 'In 1 hour' },
  { value: '120', label: 'In 2 hours' },
];

export const SORT_OPTIONS = [
  { value: 'expiring', label: 'Expiring soonest' },
  { value: 'newest', label: 'Newest first' },
  { value: 'weight', label: 'Heaviest first' },
];

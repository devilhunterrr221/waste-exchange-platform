import { Apple, CakeSlice, CookingPot, Croissant, CupSoda, Milk, Package, Snowflake, Thermometer } from 'lucide-react';
import { DIET_TYPES, FOOD_CATEGORIES, STORAGE_TYPES, labelOf } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';

/** Square food-type mark as printed on Indian food packaging: green dot for veg, brown triangle for non-veg. */
export function DietMark({ type, withLabel = false }) {
  const label = labelOf(DIET_TYPES, type);
  return (
    <span className={cx('diet', `diet--${type}`)} title={label}>
      <span className="diet__mark" aria-hidden>
        <span className="diet__symbol" />
      </span>
      {withLabel ? <span>{label}</span> : <span className="sr-only">{label}</span>}
    </span>
  );
}

const CATEGORY_ICONS = {
  cooked_meal: CookingPot,
  bakery: Croissant,
  produce: Apple,
  packaged: Package,
  dairy: Milk,
  sweets: CakeSlice,
  beverages: CupSoda,
};

export function CategoryIcon({ category, size = 20 }) {
  const Icon = CATEGORY_ICONS[category] ?? Package;
  return (
    <span className="category-icon" title={labelOf(FOOD_CATEGORIES, category)}>
      <Icon size={size} strokeWidth={1.75} aria-hidden />
    </span>
  );
}

export function StorageNote({ storage }) {
  if (!storage || storage === 'room_temp') return null;
  const Icon = storage === 'frozen' ? Snowflake : Thermometer;
  return (
    <span className="storage-note">
      <Icon size={14} aria-hidden />
      {labelOf(STORAGE_TYPES, storage)}
    </span>
  );
}

import { Apple, CakeSlice, CookingPot, Croissant, CupSoda, Flame, Milk, Package, Snowflake, Thermometer, Wind } from 'lucide-react';
import { DIET_TYPES, FOOD_CATEGORIES, STORAGE_TYPES, labelOf } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';

const DIET_COLORS = {
  veg: 'border-[#1f8a3b] [--mark:#1f8a3b]',
  vegan: 'border-[#1f8a3b] [--mark:#1f8a3b]',
  egg: 'border-[#c08400] [--mark:#c08400]',
  non_veg: 'border-[#8a3a1c] [--mark:#8a3a1c]',
};

/** The square veg / non-veg mark printed on Indian food packaging (CSS shapes, not an icon). */
export function DietMark({ type, withLabel = false, className }) {
  const label = labelOf(DIET_TYPES, type);
  const symbol =
    type === 'non_veg'
      ? 'h-[6px] w-[7px] [clip-path:polygon(50%_0,100%_100%,0_100%)]'
      : type === 'vegan'
        ? 'size-[6px] rounded-[0_60%]'
        : 'size-[6px] rounded-full';
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-[12px] whitespace-nowrap text-ink', className)} title={label}>
      <span className={cx('grid size-3 shrink-0 place-items-center rounded-[2px] border-[1.5px] bg-white', DIET_COLORS[type])} aria-hidden>
        <span className={cx('bg-[var(--mark)]', symbol)} />
      </span>
      {withLabel ? label : <span className="sr-only">{label}</span>}
    </span>
  );
}

const STORAGE_ICONS = { hot: Flame, room_temp: Wind, refrigerated: Thermometer, frozen: Snowflake };
const STORAGE_TONES = {
  hot: 'border-[#f0d3c4] bg-terracotta-soft/60 text-[#9a3412]',
  room_temp: 'border-line bg-stone/60 text-ink',
  refrigerated: 'border-[#cfe0d5] bg-moss-tint text-moss-2',
  frozen: 'border-[#cfe0d5] bg-moss-tint text-moss-2',
};

/** Compact operational tag, e.g. "Hot Cambro", "Refrigerated", "Vegetarian". */
export function Tag({ children, icon: Icon, className }) {
  return (
    <span className={cx('inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[11px] font-medium whitespace-nowrap', className)}>
      {Icon && <Icon size={11} aria-hidden />}
      {children}
    </span>
  );
}

export const StorageTag = ({ storage }) => (
  <Tag icon={STORAGE_ICONS[storage]} className={STORAGE_TONES[storage]}>
    {labelOf(STORAGE_TYPES, storage)}
  </Tag>
);

export const DietTag = ({ type }) => (
  <Tag className="border-line bg-alabaster text-ink">
    <DietMark type={type} withLabel className="text-[11px]" />
  </Tag>
);

const CATEGORY_ICONS = {
  cooked_meal: CookingPot,
  bakery: Croissant,
  produce: Apple,
  packaged: Package,
  dairy: Milk,
  sweets: CakeSlice,
  beverages: CupSoda,
};

export const categoryIcon = (category) => CATEGORY_ICONS[category] ?? Package;
export const categoryLabel = (category) => labelOf(FOOD_CATEGORIES, category);

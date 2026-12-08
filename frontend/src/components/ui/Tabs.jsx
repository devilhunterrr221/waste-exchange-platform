import { cx } from '../../lib/cx.js';

/** Underlined filter tabs with optional counts. */
export function Tabs({ items, value, onChange, label }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={item.value === value}
          className={cx('tabs__tab', item.value === value && 'is-active')}
          onClick={() => onChange(item.value)}
        >
          {item.label}
          {item.count > 0 && <span className={cx('tabs__count', item.highlight && 'tabs__count--alert')}>{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

import { cx } from '../../lib/cx.js';

/** A compact row of key figures - deliberately not oversized stat cards. */
export function SummaryStrip({ items }) {
  return (
    <dl className="summary-strip">
      {items.map((item) => (
        <div key={item.label} className={cx('summary-strip__item', item.alert && 'is-alert')}>
          <dt>{item.label}</dt>
          <dd>
            {item.value}
            {item.detail && <span className="summary-strip__detail">{item.detail}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

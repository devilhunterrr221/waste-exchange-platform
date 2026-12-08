import { AnimatePresence, motion } from 'framer-motion';
import { cx } from '../../lib/cx.js';

/** Compact inline operational counters separated by hairlines (no stat cards). */
export function MetricsStrip({ items }) {
  return (
    <dl className="metrics-strip grid grid-cols-2 overflow-hidden rounded-lg border border-line-soft bg-alabaster md:grid-cols-4">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={cx(
            'flex min-w-0 items-center gap-3 px-4 py-3',
            i % 2 === 1 && 'border-l border-line-soft',
            i >= 2 && 'border-t border-line-soft md:border-t-0',
            i === 2 && 'md:border-l',
          )}
        >
          {item.icon && (
            <span className={cx('grid size-8 shrink-0 place-items-center rounded-md', item.alert ? 'bg-terracotta-soft text-terracotta' : 'bg-moss-tint text-moss-2')}>
              <item.icon size={16} aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <dt className="text-[11.5px] leading-tight font-medium text-muted">{item.label}</dt>
            <dd className={cx('mono flex items-baseline gap-1 text-[19px] leading-tight font-semibold', item.alert ? 'text-terracotta' : 'text-charcoal')}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={String(item.value)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                  {item.value}
                </motion.span>
              </AnimatePresence>
              {item.unit && <span className="text-[12px] font-medium text-muted">{item.unit}</span>}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

import { motion } from 'framer-motion';
import { useId } from 'react';
import { cx } from '../../lib/cx.js';

/** Underlined tabs whose indicator glides between options. */
export function Tabs({ items, value, onChange, label, className }) {
  const id = useId();
  return (
    <div role="tablist" aria-label={label} className={cx('flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]', className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cx(
              'relative inline-flex items-center gap-2 px-3 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors',
              active ? 'text-charcoal' : 'text-muted hover:text-charcoal',
            )}
          >
            {item.label}
            {item.count > 0 && (
              <span
                className={cx(
                  'mono min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5',
                  item.highlight ? 'bg-ember-soft text-[#9a5205]' : 'bg-stone text-ink',
                )}
              >
                {item.count}
              </span>
            )}
            {active && (
              <motion.span
                layoutId={`tab-${id}`}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-moss"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Pill-shaped segmented control (role switcher, storage filters) with a gliding highlight. */
export function Segmented({ options, value, onChange, label, size = 'md', tone = 'light', className }) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        'inline-flex shrink-0 items-center rounded-full p-0.5',
        tone === 'dark' ? 'bg-white/10' : 'border border-line bg-stone',
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'relative inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-3.5 text-[12.5px]',
              tone === 'dark'
                ? active
                  ? 'text-moss'
                  : 'text-white/75 hover:text-white'
                : active
                  ? 'text-white'
                  : 'text-ink hover:text-charcoal',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className={cx('absolute inset-0 rounded-full', tone === 'dark' ? 'bg-white' : 'bg-gradient-to-r from-moss to-moss-2')}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">
              {o.icon && <o.icon size={13} aria-hidden />}
              {o.label}
              {o.count > 0 && <span className="mono text-[11px] opacity-80">{o.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

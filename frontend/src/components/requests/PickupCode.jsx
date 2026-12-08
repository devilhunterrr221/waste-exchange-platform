import { KeyRound } from 'lucide-react';
import { cx } from '../../lib/cx.js';

/** The 4-digit code the courier shows the donor at handover. */
export function PickupCode({ code, compact = false, hint = 'Show this to the donor at handover', className }) {
  if (!code) return null;
  return (
    <div className={cx('pickup-code rounded-lg border border-[#cfe0d5] bg-moss-tint', compact ? 'px-2.5 py-2' : 'px-4 py-3', className)}>
      <p className="eyebrow mb-1.5 flex items-center gap-1 text-moss-2">
        <KeyRound size={11} aria-hidden /> Pickup code
      </p>
      <span className="flex gap-1.5" aria-label={`Pickup code ${code.split('').join(' ')}`}>
        {code.split('').map((digit, i) => (
          <span
            key={i}
            className={cx(
              'mono grid place-items-center rounded-md border border-[#cfe0d5] bg-alabaster font-semibold text-charcoal',
              compact ? 'h-8 w-7 text-[16px]' : 'h-11 w-9 text-[22px]',
            )}
          >
            {digit}
          </span>
        ))}
      </span>
      {!compact && hint && <p className="mt-1.5 text-[12px] text-moss-2">{hint}</p>}
    </div>
  );
}

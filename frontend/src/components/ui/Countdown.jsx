import { Timer } from 'lucide-react';
import { useNow } from '../../hooks/useNow.js';
import { cx } from '../../lib/cx.js';
import { formatCountdown, urgencyOf } from '../../lib/format.js';

export const URGENCY_TEXT = {
  critical: 'text-terracotta',
  urgent: 'text-ember',
  normal: 'text-ink',
  expired: 'text-faint',
};

export const URGENCY_BAR = {
  critical: 'bg-terracotta',
  urgent: 'bg-ember',
  normal: 'bg-line',
  expired: 'bg-line',
};

export function useUrgency(deadline) {
  const now = useNow();
  const ms = new Date(deadline).getTime() - now;
  return { ms, urgency: urgencyOf(ms) };
}

/** Live "Expires in 1h 14m" countdown, coloured by urgency. */
export function Countdown({ to, prefix = 'Expires in', expiredLabel = 'Expired', className, icon = true }) {
  const { ms, urgency } = useUrgency(to);
  return (
    <span className={cx('mono inline-flex items-center gap-1 text-[12px] font-medium whitespace-nowrap', URGENCY_TEXT[urgency], className)}>
      {icon && <Timer size={12} aria-hidden />}
      {ms <= 0 ? expiredLabel : `${prefix} ${formatCountdown(ms)}`}
    </span>
  );
}

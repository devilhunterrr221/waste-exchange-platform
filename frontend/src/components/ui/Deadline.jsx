import { Timer } from 'lucide-react';
import { useNow } from '../../hooks/useNow.js';
import { formatDuration, urgencyOf } from '../../lib/format.js';

/** Live countdown to a pickup deadline, coloured by urgency. */
export function Deadline({ end, label = 'Pickup closes in', closedLabel = 'Pickup closed', compact = false }) {
  const now = useNow();
  const ms = new Date(end).getTime() - now;
  const urgency = urgencyOf(ms);
  const text = ms <= 0 ? closedLabel : compact ? `${formatDuration(ms)} left` : `${label} ${formatDuration(ms)}`;

  return (
    <span className={`deadline deadline--${urgency}`}>
      <Timer size={14} aria-hidden />
      {text}
    </span>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { Thermometer } from 'lucide-react';
import { LISTING_STATUS_LABELS, RESERVATION_STATUS_LABELS } from '../../lib/constants.js';
import { cx } from '../../lib/cx.js';

// One meaning per colour everywhere: amber = waiting on someone, moss = scheduled/active,
// leaf = done and verified, terracotta = problem, stone = closed.
const TONE = {
  amber: 'bg-ember-soft text-[#9a5205]',
  moss: 'bg-moss-soft text-moss',
  leaf: 'bg-leaf-soft text-leaf',
  red: 'bg-terracotta-soft text-terracotta',
  stone: 'bg-stone text-muted',
  ink: 'bg-stone-deep text-charcoal',
};

/** A status pill that cross-fades when its status changes. */
export function Badge({ tone = 'stone', children, statusKey, className, dot = true }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={statusKey ?? String(children)}
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.92 }}
        transition={{ duration: 0.16 }}
        className={cx(
          'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] leading-5 font-semibold whitespace-nowrap',
          TONE[tone],
          className,
        )}
      >
        {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

const CLAIM_TONES = { pending: 'amber', accepted: 'moss', collected: 'moss', delivered: 'leaf', declined: 'red', cancelled: 'stone', expired: 'stone' };
const BATCH_TONES = { open: 'leaf', reserved: 'moss', completed: 'ink', expired: 'stone', withdrawn: 'stone' };

export const ClaimStatus = ({ status, label }) => (
  <Badge tone={CLAIM_TONES[status]} statusKey={status}>
    {label ?? RESERVATION_STATUS_LABELS[status]}
  </Badge>
);

export const BatchStatus = ({ status }) => (
  <Badge tone={BATCH_TONES[status]} statusKey={status}>
    {LISTING_STATUS_LABELS[status]}
  </Badge>
);

const STAGES = {
  awaiting_donor: { tone: 'amber', label: 'Awaiting donor' },
  to_pickup: { tone: 'moss', label: 'En route to pickup' },
  to_dropoff: { tone: 'leaf', label: 'En route to drop-off' },
  available: { tone: 'stone', label: 'Available' },
  off_duty: { tone: 'stone', label: 'Off duty' },
};

export const StageBadge = ({ stage }) => (
  <Badge tone={STAGES[stage]?.tone} statusKey={stage}>
    {STAGES[stage]?.label ?? stage}
  </Badge>
);

/** Food-safety temperature log, e.g. "68°C Verified". */
export function TempBadge({ log }) {
  if (!log) {
    return <span className="mono text-[12px] text-faint">No reading</span>;
  }
  const tone = log.status === 'verified' ? 'leaf' : log.status === 'out_of_range' ? 'red' : 'stone';
  const label = log.status === 'verified' ? 'Verified' : log.status === 'out_of_range' ? 'Out of range' : 'Ambient';
  return (
    <Badge tone={tone} statusKey={`${log.celsius}-${log.status}`} dot={false} className="mono">
      <Thermometer size={12} aria-hidden />
      {log.celsius}°C {label}
    </Badge>
  );
}

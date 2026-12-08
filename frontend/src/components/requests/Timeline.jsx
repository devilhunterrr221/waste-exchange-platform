import { cx } from '../../lib/cx.js';
import { formatDayTime } from '../../lib/format.js';

const ROUTINE_NOTES = new Set(['Claim sent', 'Claim accepted', 'Handed over and confirmed with pickup code', 'Delivered to the drop-off centre']);

const DOT = {
  pending: 'bg-ember',
  accepted: 'bg-moss',
  collected: 'bg-moss-2',
  delivered: 'bg-leaf',
  declined: 'bg-terracotta',
  courier_assigned: 'bg-moss-2',
  temperature_logged: 'bg-leaf',
};

function titleFor(event, reservation) {
  if (event.event === 'courier_assigned') return 'Courier assigned';
  if (event.event === 'temperature_logged') return 'Temperature logged';
  switch (event.status) {
    case 'pending':
      return `Claimed by ${reservation.receiver?.organization?.name ?? 'NGO'}`;
    case 'accepted':
      return `Accepted by ${reservation.donor?.organization?.name ?? 'donor'}`;
    case 'collected':
      return 'Picked up, handover confirmed';
    case 'delivered':
      return 'Delivered to drop-off centre';
    case 'declined':
      return 'Declined by donor';
    case 'cancelled':
      return event.by && event.by === reservation.donor?.id ? 'Cancelled by donor' : 'Cancelled by NGO';
    case 'expired':
      return 'Lapsed';
    default:
      return event.status;
  }
}

function nextStep(reservation, role) {
  const donor = role === 'donor';
  switch (reservation.status) {
    case 'pending':
      return donor ? 'Waiting for you to accept or decline' : `Waiting for ${reservation.donor?.organization?.name ?? 'the donor'} to respond`;
    case 'accepted':
      return donor
        ? `Courier expected ${formatDayTime(reservation.pickupEta)}. Ask for the 4-digit code at handover.`
        : `Collect ${formatDayTime(reservation.pickupEta)}; the courier shows the pickup code.`;
    case 'collected':
      return donor ? `On the way to ${reservation.receiver?.organization?.name ?? 'the NGO'}` : 'Log the temperature and mark delivered at the drop-off centre';
    default:
      return null;
  }
}

/** Status and dispatch history of a claim, oldest first, with the next expected step. */
export function Timeline({ reservation, role }) {
  const upcoming = nextStep(reservation, role);
  const items = reservation.history;
  return (
    <ol className="timeline relative">
      {items.map((event, i) => (
        <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
          {(i < items.length - 1 || upcoming) && <span className="absolute top-3.5 bottom-0 left-[5px] w-px bg-line" aria-hidden />}
          <span className={cx('relative mt-1.5 size-[11px] shrink-0 rounded-full ring-3 ring-alabaster', DOT[event.event ?? event.status] ?? 'bg-faint')} />
          <div className="min-w-0">
            <p className="timeline-title text-[13px] font-semibold text-charcoal">{titleFor(event, reservation)}</p>
            {event.note && !ROUTINE_NOTES.has(event.note) && <p className="text-[12.5px] text-ink">{event.note}</p>}
            <time className="mono text-[11.5px] text-muted" dateTime={event.at}>
              {formatDayTime(event.at)}
            </time>
          </div>
        </li>
      ))}
      {upcoming && (
        <li className="relative flex gap-3">
          <span className="relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-dashed border-faint bg-alabaster" />
          <div>
            <p className="text-[13px] font-semibold text-charcoal">Next</p>
            <p className="text-[12.5px] text-ink">{upcoming}</p>
          </div>
        </li>
      )}
    </ol>
  );
}

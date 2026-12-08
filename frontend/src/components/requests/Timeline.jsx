import { formatDayTime } from '../../lib/format.js';

const ROUTINE_NOTES = new Set(['Request sent', 'Request accepted', 'Handed over and confirmed with pickup code']);

function titleFor(event, reservation) {
  switch (event.status) {
    case 'pending':
      return `Requested by ${reservation.receiver?.organization?.name ?? 'receiver'}`;
    case 'accepted':
      return `Accepted by ${reservation.donor?.organization?.name ?? 'donor'}`;
    case 'collected':
      return 'Collected, handover confirmed';
    case 'declined':
      return 'Declined by donor';
    case 'cancelled':
      return event.by && event.by === reservation.donor?.id ? 'Cancelled by donor' : 'Cancelled by receiver';
    case 'expired':
      return 'Lapsed';
    default:
      return event.status;
  }
}

function nextStep(reservation, role) {
  if (reservation.status === 'pending') {
    return role === 'donor'
      ? 'Waiting for your response'
      : `Waiting for ${reservation.donor?.organization?.name ?? 'the donor'} to respond`;
  }
  if (reservation.status === 'accepted') {
    const when = formatDayTime(reservation.pickupEta);
    return role === 'donor'
      ? `Pickup expected ${when}. Ask for the 4-digit code at handover.`
      : `Collect ${when} and show your pickup code.`;
  }
  return null;
}

/** Status history of a request, oldest first, with the next expected step. */
export function Timeline({ reservation, role }) {
  const upcoming = nextStep(reservation, role);
  return (
    <ol className="timeline">
      {reservation.history.map((event, i) => (
        <li key={i} className={`timeline__item timeline__item--${event.status}`}>
          <span className="timeline__dot" aria-hidden />
          <div className="timeline__body">
            <p className="timeline__title">{titleFor(event, reservation)}</p>
            {event.note && !ROUTINE_NOTES.has(event.note) && <p className="timeline__note">{event.note}</p>}
            <time className="timeline__time" dateTime={event.at}>
              {formatDayTime(event.at)}
            </time>
          </div>
        </li>
      ))}
      {upcoming && (
        <li className="timeline__item timeline__item--next">
          <span className="timeline__dot" aria-hidden />
          <div className="timeline__body">
            <p className="timeline__title">Next</p>
            <p className="timeline__note">{upcoming}</p>
          </div>
        </li>
      )}
    </ol>
  );
}

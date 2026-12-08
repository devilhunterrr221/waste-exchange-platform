import { History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNow } from '../../hooks/useNow.js';
import { formatQuantity, formatRelative } from '../../lib/format.js';
import { EmptyState } from '../ui/Feedback.jsx';

function describe(event, role) {
  const who = event.counterpart ?? 'Someone';
  const food = event.listingTitle ?? 'a listing';
  const qty = event.unit ? formatQuantity(event.quantity, event.unit) : '';
  const donor = role === 'donor';

  switch (event.status) {
    case 'pending':
      return donor ? `${who} requested ${qty} of ${food}` : `You requested ${qty} of ${food}`;
    case 'accepted':
      return donor ? `You accepted ${who}’s request for ${food}` : `${who} accepted your request for ${food}`;
    case 'collected':
      return donor ? `${who} collected ${qty} of ${food}` : `You collected ${qty} of ${food} from ${who}`;
    case 'declined':
      return donor ? `You declined ${who}’s request for ${food}` : `${who} declined your request for ${food}`;
    case 'cancelled':
      return event.byMe ? `You cancelled the pickup of ${food}` : `${who} cancelled the pickup of ${food}`;
    case 'expired':
      return `Request for ${food} lapsed`;
    default:
      return food;
  }
}

export function ActivityFeed({ events, role }) {
  const now = useNow();
  if (!events.length) {
    return (
      <EmptyState icon={History} title="No activity yet" compact>
        Requests, acceptances and pickups will be recorded here.
      </EmptyState>
    );
  }
  return (
    <ol className="activity">
      {events.map((event, i) => (
        <li key={`${event.reservationId}-${i}`} className={`activity__item activity__item--${event.status}`}>
          <span className="activity__dot" aria-hidden />
          <Link to={`/requests/${event.reservationId}`} className="activity__text">
            {describe(event, role)}
          </Link>
          <time className="activity__time" dateTime={event.at}>
            {formatRelative(event.at, now)}
          </time>
        </li>
      ))}
    </ol>
  );
}

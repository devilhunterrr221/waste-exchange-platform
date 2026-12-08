import { Clock, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ALL_ORG_TYPES, labelOf } from '../../lib/constants.js';
import { useNow } from '../../hooks/useNow.js';
import { formatDayTime, formatQuantity, formatRelative, formatWindow } from '../../lib/format.js';
import { DirectionsLink } from '../ui/DirectionsLink.jsx';
import { ReservationStatus } from '../ui/Status.jsx';
import { PickupCode } from './PickupCode.jsx';
import { RequestActions } from './RequestActions.jsx';

/** A request as seen by one side of the exchange, with its inline actions. */
export function RequestItem({ reservation, role, showListing = true, showStatus = false }) {
  const now = useNow();
  const { listing, status } = reservation;
  const counterpart = role === 'donor' ? reservation.receiver : reservation.donor;
  const phone = counterpart?.phone;
  const isPending = status === 'pending';
  const quantity = isPending ? reservation.requestedQuantity : reservation.quantity;
  const partial = !isPending && reservation.quantity < reservation.requestedQuantity;

  return (
    <li className="request-item">
      <div className="request-item__main">
        <p className="request-item__headline">
          <Link to={`/requests/${reservation.id}`} className="request-item__who">
            {role === 'donor' ? counterpart?.organization?.name : listing?.title}
          </Link>
          {showStatus && <ReservationStatus status={status} />}
        </p>

        <p className="request-item__food">
          <strong>{formatQuantity(quantity, listing?.unit)}</strong>
          {partial && <span className="muted"> (asked for {reservation.requestedQuantity})</span>}
          {role === 'donor' ? (
            showListing && (
              <>
                {' · '}
                <Link to={`/food/${listing?.id}`} className="subtle-link">
                  {listing?.title}
                </Link>
              </>
            )
          ) : (
            <span className="muted">
              {' '}
              from {counterpart?.organization?.name}
            </span>
          )}
        </p>

        <p className="request-item__meta">
          <span className="with-icon">
            <Clock size={13} aria-hidden />
            {isPending ? 'Wants to collect' : 'Collecting'} {formatDayTime(reservation.pickupEta, now)}
          </span>
          {role === 'donor' && (
            <span className="muted">{labelOf(ALL_ORG_TYPES, counterpart?.organization?.type)}</span>
          )}
          {phone && (
            <a className="with-icon subtle-link" href={`tel:${phone.replace(/\s/g, '')}`}>
              <Phone size={13} aria-hidden />
              {phone}
            </a>
          )}
          {isPending && <span className="muted">requested {formatRelative(reservation.createdAt, now)}</span>}
        </p>

        {role === 'receiver' && status === 'accepted' && listing?.pickup?.address && (
          <p className="request-item__meta">
            <span className="with-icon">
              <MapPin size={13} aria-hidden />
              {[listing.pickup.address, listing.pickup.area].filter(Boolean).join(', ')}
            </span>
            <DirectionsLink pickup={listing.pickup} />
            <span className="muted">Window {formatWindow(listing.pickupStart, listing.pickupEnd, now)}</span>
          </p>
        )}

        {reservation.note && role === 'donor' && <p className="request-item__note">“{reservation.note}”</p>}
      </div>

      <div className="request-item__side">
        {role === 'receiver' && status === 'accepted' && <PickupCode code={reservation.pickupCode} compact />}
        <RequestActions reservation={reservation} role={role} />
      </div>
    </li>
  );
}

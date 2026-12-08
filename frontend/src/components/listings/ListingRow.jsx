import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNow } from '../../hooks/useNow.js';
import { formatTime, formatUnit, formatWindow } from '../../lib/format.js';
import { Deadline } from '../ui/Deadline.jsx';
import { CategoryIcon, DietMark, StorageNote } from '../ui/FoodMarks.jsx';
import { ReservationStatus } from '../ui/Status.jsx';

/** One available listing in the browse feed. The whole row is clickable through the title link. */
export function ListingRow({ listing }) {
  const now = useNow();
  const notStarted = new Date(listing.pickupStart).getTime() > now;

  return (
    <li className="listing-row">
      <CategoryIcon category={listing.category} />
      <div className="listing-row__main">
        <Link to={`/food/${listing.id}`} className="listing-row__title stretched-link">
          {listing.title}
        </Link>
        <p className="listing-row__meta">
          <DietMark type={listing.dietType} withLabel />
          <span>{listing.donor?.organization?.name}</span>
          <span className="with-icon">
            <MapPin size={13} aria-hidden />
            {[listing.pickup.area, listing.pickup.city].filter(Boolean).join(', ')}
          </span>
          <StorageNote storage={listing.storage} />
        </p>
      </div>
      <div className="listing-row__qty">
        <span className="listing-row__amount">{listing.quantityRemaining.toLocaleString('en-IN')}</span>
        <span className="listing-row__unit">
          {formatUnit(listing.unit, listing.quantityRemaining)} left
          {listing.quantityRemaining < listing.quantity && <span className="muted"> of {listing.quantity}</span>}
        </span>
      </div>
      <div className="listing-row__time">
        {listing.myRequestStatus ? (
          <ReservationStatus status={listing.myRequestStatus} />
        ) : (
          <Deadline end={listing.pickupEnd} compact />
        )}
        <span className="listing-row__window">
          {notStarted ? `Pickup from ${formatTime(listing.pickupStart)}` : formatWindow(listing.pickupStart, listing.pickupEnd, now)}
        </span>
      </div>
    </li>
  );
}

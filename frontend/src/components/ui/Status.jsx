import { LISTING_STATUS_LABELS, RESERVATION_STATUS_LABELS } from '../../lib/constants.js';

// Status colours carry the same meaning everywhere: amber = waiting, blue = scheduled, green = done/available.
const RESERVATION_TONES = {
  pending: 'amber',
  accepted: 'blue',
  collected: 'green',
  declined: 'red',
  cancelled: 'neutral',
  expired: 'neutral',
};

const LISTING_TONES = {
  open: 'green',
  reserved: 'blue',
  completed: 'ink',
  expired: 'neutral',
  withdrawn: 'neutral',
};

export const ReservationStatus = ({ status }) => (
  <span className={`badge badge--${RESERVATION_TONES[status]}`}>{RESERVATION_STATUS_LABELS[status]}</span>
);

export const ListingStatus = ({ status }) => (
  <span className={`badge badge--${LISTING_TONES[status]}`}>{LISTING_STATUS_LABELS[status]}</span>
);

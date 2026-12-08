import { RESERVATION_STATUS } from '../constants.js';

/**
 * Contact details are revealed progressively:
 * - signed-out visitors see the area and city only (no street address or map pin),
 * - signed-in users see the pickup address and pin,
 * - phone numbers (donor, NGO courier) are exchanged only once a claim is accepted.
 */

const idOf = (ref) => (ref && typeof ref === 'object' ? (ref.id ?? String(ref._id)) : String(ref));

export const LISTING_POPULATE_DONOR = { path: 'donor', select: 'name organization city area phone avatarUrl location' };

export const RESERVATION_POPULATE = [
  {
    path: 'listing',
    select:
      'batchNo title category dietType storage weightKg remainingKg imageUrl pickup pickupStart pickupEnd expiresAt status',
  },
  { path: 'donor', select: 'name organization phone avatarUrl location' },
  { path: 'receiver', select: 'name organization phone city location' },
  { path: 'courier', select: 'name kind vehicle phone capacityKg base' },
];

const publicDonor = (donor) =>
  donor && typeof donor === 'object'
    ? { id: donor.id, organization: donor.organization, city: donor.city, area: donor.area, avatarUrl: donor.avatarUrl }
    : donor;

export function listingForViewer(listing, viewer) {
  const json = listing.toJSON ? listing.toJSON() : listing;
  const isOwner = Boolean(viewer) && idOf(json.donor) === viewer.id;
  if (isOwner) return json;

  json.donor = publicDonor(json.donor);
  if (!viewer) {
    json.pickup = { area: json.pickup.area, city: json.pickup.city };
  } else {
    delete json.pickup.contactPhone;
  }
  return json;
}

const SHARED_STATUSES = [RESERVATION_STATUS.ACCEPTED, RESERVATION_STATUS.COLLECTED, RESERVATION_STATUS.DELIVERED];

export function reservationForViewer(reservation, viewer) {
  const json = reservation.toJSON();
  const isReceiver = idOf(json.receiver) === viewer.id;
  const contactShared = SHARED_STATUSES.includes(json.status);

  if (!isReceiver || json.status !== RESERVATION_STATUS.ACCEPTED) delete json.pickupCode;
  if (!contactShared) {
    if (isReceiver) {
      if (json.donor && typeof json.donor === 'object') delete json.donor.phone;
      if (json.listing?.pickup) delete json.listing.pickup.contactPhone;
    } else if (json.courier && typeof json.courier === 'object') {
      delete json.courier.phone;
    }
  }
  return json;
}

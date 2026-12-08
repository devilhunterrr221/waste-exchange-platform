import { RESERVATION_STATUS } from '../constants.js';

/**
 * Contact details are revealed progressively:
 * - anonymous visitors see the area and city only,
 * - signed-in users see the pickup address,
 * - phone numbers are exchanged only once a pickup is accepted.
 */

const idOf = (ref) => (ref && typeof ref === 'object' ? (ref.id ?? String(ref._id)) : String(ref));

export const LISTING_POPULATE_DONOR = { path: 'donor', select: 'name organization city area phone' };

export const RESERVATION_POPULATE = [
  {
    path: 'listing',
    select: 'title unit category dietType storage quantity quantityRemaining pickup pickupStart pickupEnd expiresAt status',
  },
  { path: 'donor', select: 'name organization phone' },
  { path: 'receiver', select: 'name organization phone city' },
];

const publicDonor = (donor) =>
  donor && typeof donor === 'object'
    ? { id: donor.id, organization: donor.organization, city: donor.city, area: donor.area }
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

export function reservationForViewer(reservation, viewer) {
  const json = reservation.toJSON();
  const isReceiver = idOf(json.receiver) === viewer.id;
  const contactShared = [RESERVATION_STATUS.ACCEPTED, RESERVATION_STATUS.COLLECTED].includes(json.status);

  if (!isReceiver || json.status !== RESERVATION_STATUS.ACCEPTED) delete json.pickupCode;
  if (isReceiver && !contactShared) {
    if (json.donor && typeof json.donor === 'object') delete json.donor.phone;
    if (json.listing?.pickup) delete json.listing.pickup.contactPhone;
  }
  return json;
}

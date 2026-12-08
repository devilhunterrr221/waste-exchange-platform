import { LISTING_STATUS, RESERVATION_STATUS } from '../constants.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';

const { OPEN, RESERVED, COMPLETED, EXPIRED, WITHDRAWN } = LISTING_STATUS;
const { PENDING, ACCEPTED, COLLECTED } = RESERVATION_STATUS;

export const historyEvent = (status, by, note) => ({ status, at: new Date(), by: by?._id ?? by, note });

/**
 * Derives a listing's status from its remaining quantity, expiry and reservations.
 * Called after every change that can affect it, so status never drifts from reality.
 */
export async function syncListingStatus(listingId, now = new Date()) {
  const listing = await Listing.findById(listingId);
  if (!listing || listing.status === WITHDRAWN) return listing;

  const counts = await Reservation.aggregate([
    { $match: { listing: listing._id, status: { $in: [ACCEPTED, COLLECTED] } } },
    { $group: { _id: '$status', n: { $sum: 1 } } },
  ]);
  const count = (status) => counts.find((c) => c._id === status)?.n ?? 0;

  const expired = listing.expiresAt <= now;
  let status;
  if (!expired && listing.quantityRemaining > 0) status = OPEN;
  else if (count(ACCEPTED) > 0) status = RESERVED;
  else if (count(COLLECTED) > 0) status = COMPLETED;
  else status = EXPIRED;

  if (status !== listing.status) {
    listing.status = status;
    await listing.save();
  }
  return listing;
}

// Accepted pickups that are never confirmed lapse this long after the food's best-before time.
const UNCONFIRMED_PICKUP_GRACE_MS = 12 * 60 * 60 * 1000;

/** Moves listings past their best-before time out of the open pool and lapses stale requests. */
export async function sweepExpired(now = new Date()) {
  const dueIds = await Listing.distinct('_id', { status: OPEN, expiresAt: { $lte: now } });

  if (dueIds.length) {
    await Reservation.updateMany(
      { listing: { $in: dueIds }, status: PENDING },
      {
        $set: { status: RESERVATION_STATUS.EXPIRED, decisionNote: 'The food passed its best-before time' },
        $push: { history: historyEvent(RESERVATION_STATUS.EXPIRED, null, 'The food passed its best-before time') },
      },
    );
  }

  const staleIds = await Listing.distinct('_id', {
    status: RESERVED,
    expiresAt: { $lte: new Date(now.getTime() - UNCONFIRMED_PICKUP_GRACE_MS) },
  });
  if (staleIds.length) {
    await Reservation.updateMany(
      { listing: { $in: staleIds }, status: ACCEPTED },
      {
        $set: { status: RESERVATION_STATUS.EXPIRED, decisionNote: 'Pickup was never confirmed by the donor' },
        $push: { history: historyEvent(RESERVATION_STATUS.EXPIRED, null, 'Pickup was never confirmed by the donor') },
      },
    );
  }

  for (const id of [...dueIds, ...staleIds]) await syncListingStatus(id, now);
  return dueIds.length + staleIds.length;
}

export function startExpiryJob(intervalMs = 60_000) {
  const run = () => sweepExpired().catch((err) => console.error('[expiry] sweep failed', err));
  run();
  return setInterval(run, intervalMs).unref();
}

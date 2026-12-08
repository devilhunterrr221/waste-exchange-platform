import { LISTING_STATUS, RESCUED_STATUSES, RESERVATION_STATUS } from '../constants.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
import { releaseCouriers } from './couriers.js';

const { OPEN, RESERVED, COMPLETED, EXPIRED, WITHDRAWN } = LISTING_STATUS;
const { PENDING, ACCEPTED } = RESERVATION_STATUS;

export const historyEvent = (status, by, note, event) => ({
  status,
  at: new Date(),
  by: by?._id ?? by,
  note,
  ...(event && { event }),
});

/**
 * Derives a listing's status from its remaining weight, expiry and claims.
 * Called after every change that can affect it, so status never drifts from reality.
 */
export async function syncListingStatus(listingId, now = new Date()) {
  const listing = await Listing.findById(listingId);
  if (!listing || listing.status === WITHDRAWN) return listing;

  const counts = await Reservation.aggregate([
    { $match: { listing: listing._id, status: { $in: [ACCEPTED, ...RESCUED_STATUSES] } } },
    { $group: { _id: { $cond: [{ $eq: ['$status', ACCEPTED] }, 'scheduled', 'rescued'] }, n: { $sum: 1 } } },
  ]);
  const count = (key) => counts.find((c) => c._id === key)?.n ?? 0;

  const expired = listing.expiresAt <= now;
  let status;
  if (!expired && listing.remainingKg > 0) status = OPEN;
  else if (count('scheduled') > 0) status = RESERVED;
  else if (count('rescued') > 0) status = COMPLETED;
  else status = EXPIRED;

  if (status !== listing.status) {
    listing.status = status;
    await listing.save();
  }
  return listing;
}

// Accepted pickups that are never confirmed lapse this long after the food's best-before time.
const UNCONFIRMED_PICKUP_GRACE_MS = 12 * 60 * 60 * 1000;

async function lapse(listingIds, fromStatus, note) {
  const stale = await Reservation.find({ listing: { $in: listingIds }, status: fromStatus }).select('_id');
  if (!stale.length) return;
  const ids = stale.map((r) => r._id);
  await Reservation.updateMany(
    { _id: { $in: ids } },
    {
      $set: { status: RESERVATION_STATUS.EXPIRED, decisionNote: note },
      $push: { history: historyEvent(RESERVATION_STATUS.EXPIRED, null, note) },
    },
  );
  await releaseCouriers(ids);
}

/** Moves batches past their best-before time out of the open pool and lapses stale claims. */
export async function sweepExpired(now = new Date()) {
  const dueIds = await Listing.distinct('_id', { status: OPEN, expiresAt: { $lte: now } });
  if (dueIds.length) await lapse(dueIds, PENDING, 'The food passed its best-before time');

  const staleIds = await Listing.distinct('_id', {
    status: RESERVED,
    expiresAt: { $lte: new Date(now.getTime() - UNCONFIRMED_PICKUP_GRACE_MS) },
  });
  if (staleIds.length) await lapse(staleIds, ACCEPTED, 'Pickup was never confirmed by the donor');

  for (const id of [...dueIds, ...staleIds]) await syncListingStatus(id, now);
  return dueIds.length + staleIds.length;
}

export function startExpiryJob(intervalMs = 60_000) {
  const run = () => sweepExpired().catch((err) => console.error('[expiry] sweep failed', err));
  run();
  return setInterval(run, intervalMs).unref();
}

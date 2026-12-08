import crypto from 'node:crypto';
import {
  ACTIVE_RESERVATION_STATUSES,
  LISTING_STATUS,
  RESERVATION_STATUS,
  RESERVATION_STATUS_LABELS,
} from '../constants.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
import { ApiError } from '../utils/ApiError.js';
import { historyEvent, syncListingStatus } from './listingStatus.js';

const { PENDING, ACCEPTED, COLLECTED, DECLINED, CANCELLED } = RESERVATION_STATUS;
const ETA_TOLERANCE_MS = 5 * 60 * 1000;

const generatePickupCode = () => String(crypto.randomInt(1000, 10000));

const alreadyIn = (status) => ApiError.conflict(`This request is already ${RESERVATION_STATUS_LABELS[status].toLowerCase()}`);

/** Atomically moves a reservation from one status to another; returns null if it changed underneath us. */
function transition(id, from, to, { by, note, set = {} } = {}) {
  return Reservation.findOneAndUpdate(
    { _id: id, status: { $in: [].concat(from) } },
    { $set: { status: to, ...set }, $push: { history: historyEvent(to, by, note) } },
    { returnDocument: 'after' },
  );
}

export async function createReservation({ listingId, receiver, quantity, pickupEta, note }) {
  const listing = await Listing.findById(listingId);
  if (!listing) throw ApiError.notFound('This listing no longer exists');

  const now = Date.now();
  if (listing.status !== LISTING_STATUS.OPEN || listing.expiresAt.getTime() <= now) {
    throw ApiError.conflict('This listing is no longer accepting requests');
  }
  if (listing.pickupEnd.getTime() <= now) throw ApiError.conflict('The pickup window for this listing has closed');
  if (quantity > listing.quantityRemaining) {
    throw ApiError.badRequest('Requested quantity is not available', {
      quantity: `Only ${listing.quantityRemaining} ${listing.unit} left`,
    });
  }
  const eta = pickupEta.getTime();
  if (eta < listing.pickupStart.getTime() || eta > listing.pickupEnd.getTime()) {
    throw ApiError.badRequest('Pickup time is outside the window', { pickupEta: 'Choose a time within the pickup window' });
  }
  if (eta < now - ETA_TOLERANCE_MS) {
    throw ApiError.badRequest('Pickup time has passed', { pickupEta: 'Choose a time that has not passed yet' });
  }

  const duplicate = await Reservation.exists({
    listing: listing._id,
    receiver: receiver._id,
    status: { $in: ACTIVE_RESERVATION_STATUSES },
  });
  if (duplicate) throw ApiError.conflict('You already have an active request for this listing');

  return Reservation.create({
    listing: listing._id,
    donor: listing.donor,
    receiver: receiver._id,
    quantity,
    requestedQuantity: quantity,
    pickupEta,
    note,
    history: [historyEvent(PENDING, receiver, 'Request sent')],
  });
}

export async function acceptReservation({ id, donor, quantity }) {
  const reservation = await Reservation.findOne({ _id: id, donor: donor._id });
  if (!reservation) throw ApiError.notFound('Request not found');
  if (reservation.status !== PENDING) throw alreadyIn(reservation.status);

  const qty = quantity ?? reservation.requestedQuantity;
  if (qty > reservation.requestedQuantity) {
    throw ApiError.badRequest('Cannot accept more than requested', {
      quantity: `They asked for ${reservation.requestedQuantity}`,
    });
  }

  // Reserve stock first with a conditional update so concurrent accepts cannot oversell.
  const listing = await Listing.findOneAndUpdate(
    { _id: reservation.listing, status: LISTING_STATUS.OPEN, quantityRemaining: { $gte: qty }, expiresAt: { $gt: new Date() } },
    { $inc: { quantityRemaining: -qty } },
    { returnDocument: 'after' },
  );
  if (!listing) {
    const current = await Listing.findById(reservation.listing).select('quantityRemaining unit status');
    throw ApiError.conflict(
      current?.status === LISTING_STATUS.OPEN
        ? `Only ${current.quantityRemaining} ${current.unit} left. Accept a smaller quantity or decline.`
        : 'This listing is no longer open',
    );
  }

  const note =
    qty < reservation.requestedQuantity
      ? `Accepted ${qty} of ${reservation.requestedQuantity} ${listing.unit} requested`
      : 'Request accepted';
  const accepted = await transition(id, PENDING, ACCEPTED, {
    by: donor,
    note,
    set: { quantity: qty, pickupCode: generatePickupCode() },
  });
  if (!accepted) {
    await Listing.updateOne({ _id: listing._id }, { $inc: { quantityRemaining: qty } });
    throw ApiError.conflict('This request was withdrawn before you accepted it');
  }

  if (listing.quantityRemaining === 0) {
    const reason = 'All food on this listing has been reserved';
    await Reservation.updateMany(
      { listing: listing._id, status: PENDING },
      { $set: { status: DECLINED, decisionNote: reason }, $push: { history: historyEvent(DECLINED, donor, reason) } },
    );
  }
  await syncListingStatus(listing._id);
  return accepted;
}

export async function declineReservation({ id, donor, reason }) {
  const reservation = await Reservation.findOne({ _id: id, donor: donor._id });
  if (!reservation) throw ApiError.notFound('Request not found');
  if (reservation.status !== PENDING) throw alreadyIn(reservation.status);

  const declined = await transition(id, PENDING, DECLINED, {
    by: donor,
    note: reason || 'Request declined',
    set: { decisionNote: reason },
  });
  if (!declined) throw ApiError.conflict('This request changed before you declined it');
  return declined;
}

/** Receivers can cancel pending or scheduled pickups; donors can cancel scheduled pickups (e.g. a no-show). */
export async function cancelReservation({ id, user, reason }) {
  const reservation = await Reservation.findOne({ _id: id, $or: [{ donor: user._id }, { receiver: user._id }] });
  if (!reservation) throw ApiError.notFound('Request not found');

  const isDonor = reservation.donor.equals(user._id);
  const cancellable = isDonor ? [ACCEPTED] : [PENDING, ACCEPTED];
  if (!cancellable.includes(reservation.status)) {
    if (isDonor && reservation.status === PENDING) throw ApiError.conflict('Decline the request instead of cancelling it');
    throw alreadyIn(reservation.status);
  }

  const wasAccepted = reservation.status === ACCEPTED;
  const fallback = isDonor ? 'Cancelled by donor' : 'Cancelled by receiver';
  const cancelled = await transition(id, reservation.status, CANCELLED, {
    by: user,
    note: reason || fallback,
    set: { decisionNote: reason || fallback },
  });
  if (!cancelled) throw ApiError.conflict('This request changed before you cancelled it');

  if (wasAccepted) {
    await Listing.updateOne(
      { _id: reservation.listing, status: { $ne: LISTING_STATUS.WITHDRAWN } },
      { $inc: { quantityRemaining: reservation.quantity } },
    );
    await syncListingStatus(reservation.listing);
  }
  return cancelled;
}

export async function confirmCollection({ id, donor, code }) {
  const reservation = await Reservation.findOne({ _id: id, donor: donor._id }).select('+pickupCode');
  if (!reservation) throw ApiError.notFound('Request not found');
  if (reservation.status !== ACCEPTED) throw alreadyIn(reservation.status);
  if (reservation.pickupCode !== code) {
    throw ApiError.badRequest('Pickup code does not match', { code: 'That code does not match. Ask the receiver to check again.' });
  }

  const collected = await transition(id, ACCEPTED, COLLECTED, {
    by: donor,
    note: 'Handed over and confirmed with pickup code',
    set: { collectedAt: new Date() },
  });
  if (!collected) throw ApiError.conflict('This pickup changed before you confirmed it');
  await syncListingStatus(reservation.listing);
  return collected;
}

/** Withdrawing a listing closes all of its open requests. */
export async function withdrawListing({ listing, donor, reason }) {
  if (![LISTING_STATUS.OPEN, LISTING_STATUS.RESERVED].includes(listing.status)) {
    throw ApiError.conflict('Only open or reserved listings can be withdrawn');
  }
  const note = reason ? `Listing withdrawn: ${reason}` : 'Donor withdrew this listing';

  listing.status = LISTING_STATUS.WITHDRAWN;
  listing.withdrawnReason = reason || undefined;
  await listing.save();

  await Promise.all(
    [
      [PENDING, DECLINED],
      [ACCEPTED, CANCELLED],
    ].map(([from, to]) =>
      Reservation.updateMany(
        { listing: listing._id, status: from },
        { $set: { status: to, decisionNote: note }, $push: { history: historyEvent(to, donor, note) } },
      ),
    ),
  );
  return listing;
}

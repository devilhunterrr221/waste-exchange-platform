import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  ACTIVE_RESERVATION_STATUSES,
  LISTING_STATUS,
  RESERVATION_STATUS,
  RESERVATION_STATUS_LABELS,
  TEMPERATURE_RULES,
  labelOf,
  COURIER_KINDS,
  temperatureStatus,
} from '../constants.js';
import { Courier } from '../models/Courier.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
import { ApiError } from '../utils/ApiError.js';
import { bookCourier, releaseCouriers } from './couriers.js';
import { verificationPhotos } from './images.js';
import { historyEvent, syncListingStatus } from './listingStatus.js';

const { PENDING, ACCEPTED, COLLECTED, DELIVERED, DECLINED, CANCELLED } = RESERVATION_STATUS;
const ETA_TOLERANCE_MS = 5 * 60 * 1000;

const generatePickupCode = () => String(crypto.randomInt(1000, 10000));
const alreadyIn = (status) => ApiError.conflict(`This claim is already ${RESERVATION_STATUS_LABELS[status].toLowerCase()}`);
const courierLabel = (c) => [c.name, c.vehicle || labelOf(COURIER_KINDS, c.kind)].filter(Boolean).join(' · ');

/** Adds (or subtracts) kg from a listing's remaining weight, rounded to 0.1 kg to avoid float drift. */
const adjustRemaining = (filter, deltaKg) =>
  Listing.findOneAndUpdate(
    filter,
    [{ $set: { remainingKg: { $round: [{ $add: ['$remainingKg', deltaKg] }, 1] } } }],
    { returnDocument: 'after', updatePipeline: true },
  );

/** Atomically moves a claim from one status to another; returns null if it changed underneath us. */
function transition(id, from, to, { by, note, set = {} } = {}) {
  return Reservation.findOneAndUpdate(
    { _id: id, status: { $in: [].concat(from) } },
    { $set: { status: to, ...set }, $push: { history: historyEvent(to, by, note) } },
    { returnDocument: 'after' },
  );
}

async function courierUnavailable(courierId, ngoId, weightKg) {
  const courier = await Courier.findOne({ _id: courierId, ngo: ngoId });
  if (!courier) return ApiError.badRequest('Choose one of your own vans or volunteers', { courierId: 'Not in your fleet' });
  if (!courier.onDuty) return ApiError.badRequest('Courier is off duty', { courierId: `${courier.name} is off duty` });
  if (courier.capacityKg < weightKg) {
    return ApiError.badRequest('Payload too heavy', { courierId: `${courier.name} carries up to ${courier.capacityKg} kg` });
  }
  return ApiError.conflict(`${courier.name} is already on another collection`);
}

export async function createReservation({ listingId, receiver, weightKg, pickupEta, note, courierId }) {
  const listing = await Listing.findById(listingId);
  if (!listing) throw ApiError.notFound('This batch no longer exists');
  if (listing.donor.equals(receiver._id)) throw ApiError.badRequest('You cannot claim your own batch');

  const now = Date.now();
  if (listing.status !== LISTING_STATUS.OPEN || listing.expiresAt.getTime() <= now) {
    throw ApiError.conflict('This batch is no longer open for claims');
  }
  if (listing.pickupEnd.getTime() <= now) throw ApiError.conflict('The pickup window for this batch has closed');
  if (weightKg > listing.remainingKg) {
    throw ApiError.badRequest('Requested weight is not available', { weightKg: `Only ${listing.remainingKg} kg left` });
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
  if (duplicate) throw ApiError.conflict('You already have an active claim on this batch');

  // Book the courier first under the new claim's id, so two claims can't take the same van.
  const id = new mongoose.Types.ObjectId();
  let courier = null;
  if (courierId) {
    courier = await bookCourier({ courierId, ngoId: receiver._id, reservationId: id, weightKg });
    if (!courier) throw await courierUnavailable(courierId, receiver._id, weightKg);
  }

  const history = [historyEvent(PENDING, receiver, 'Claim sent')];
  if (courier) history.push(historyEvent(PENDING, receiver, `Assigned ${courierLabel(courier)}`, 'courier_assigned'));

  try {
    return await Reservation.create({
      _id: id,
      listing: listing._id,
      donor: listing.donor,
      receiver: receiver._id,
      weightKg,
      requestedKg: weightKg,
      pickupEta,
      note,
      courier: courier?._id ?? null,
      assignedAt: courier ? new Date() : undefined,
      history,
    });
  } catch (err) {
    if (courier) await releaseCouriers(id);
    throw err;
  }
}

export async function acceptReservation({ id, donor, weightKg }) {
  const reservation = await Reservation.findOne({ _id: id, donor: donor._id });
  if (!reservation) throw ApiError.notFound('Claim not found');
  if (reservation.status !== PENDING) throw alreadyIn(reservation.status);

  const qty = weightKg ?? reservation.requestedKg;
  if (qty > reservation.requestedKg) {
    throw ApiError.badRequest('Cannot accept more than requested', { weightKg: `They asked for ${reservation.requestedKg} kg` });
  }

  // Reserve stock first with a conditional update so concurrent accepts cannot oversell.
  const listing = await adjustRemaining(
    { _id: reservation.listing, status: LISTING_STATUS.OPEN, remainingKg: { $gte: qty }, expiresAt: { $gt: new Date() } },
    -qty,
  );
  if (!listing) {
    const current = await Listing.findById(reservation.listing).select('remainingKg status');
    throw ApiError.conflict(
      current?.status === LISTING_STATUS.OPEN
        ? `Only ${current.remainingKg} kg left. Accept less or decline.`
        : 'This batch is no longer open',
    );
  }

  const note = qty < reservation.requestedKg ? `Accepted ${qty} of ${reservation.requestedKg} kg claimed` : 'Claim accepted';
  const accepted = await transition(id, PENDING, ACCEPTED, {
    by: donor,
    note,
    set: { weightKg: qty, pickupCode: generatePickupCode() },
  });
  if (!accepted) {
    await adjustRemaining({ _id: listing._id }, qty);
    throw ApiError.conflict('This claim was withdrawn before you accepted it');
  }

  if (listing.remainingKg <= 0) {
    const reason = 'All food in this batch has been claimed';
    const others = await Reservation.find({ listing: listing._id, status: PENDING }).select('_id');
    await Reservation.updateMany(
      { _id: { $in: others.map((r) => r._id) } },
      { $set: { status: DECLINED, decisionNote: reason }, $push: { history: historyEvent(DECLINED, donor, reason) } },
    );
    await releaseCouriers(others.map((r) => r._id));
  }
  await syncListingStatus(listing._id);
  return accepted;
}

export async function declineReservation({ id, donor, reason }) {
  const reservation = await Reservation.findOne({ _id: id, donor: donor._id });
  if (!reservation) throw ApiError.notFound('Claim not found');
  if (reservation.status !== PENDING) throw alreadyIn(reservation.status);

  const declined = await transition(id, PENDING, DECLINED, {
    by: donor,
    note: reason || 'Claim declined',
    set: { decisionNote: reason },
  });
  if (!declined) throw ApiError.conflict('This claim changed before you declined it');
  await releaseCouriers(declined._id);
  return declined;
}

/** Receivers can cancel pending or scheduled pickups; donors can cancel scheduled pickups (e.g. a no-show). */
export async function cancelReservation({ id, user, reason }) {
  const reservation = await Reservation.findOne({ _id: id, $or: [{ donor: user._id }, { receiver: user._id }] });
  if (!reservation) throw ApiError.notFound('Claim not found');

  const isReceiver = reservation.receiver.equals(user._id);
  const cancellable = isReceiver ? [PENDING, ACCEPTED] : [ACCEPTED];
  if (!cancellable.includes(reservation.status)) {
    if (!isReceiver && reservation.status === PENDING) throw ApiError.conflict('Decline the claim instead of cancelling it');
    throw alreadyIn(reservation.status);
  }

  const wasAccepted = reservation.status === ACCEPTED;
  const fallback = isReceiver ? 'Cancelled by the NGO' : 'Cancelled by the donor';
  const cancelled = await transition(id, reservation.status, CANCELLED, {
    by: user,
    note: reason || fallback,
    set: { decisionNote: reason || fallback },
  });
  if (!cancelled) throw ApiError.conflict('This claim changed before you cancelled it');
  await releaseCouriers(cancelled._id);

  if (wasAccepted) {
    await adjustRemaining({ _id: reservation.listing, status: { $ne: LISTING_STATUS.WITHDRAWN } }, reservation.weightKg);
    await syncListingStatus(reservation.listing);
  }
  return cancelled;
}

export async function confirmCollection({ id, donor, code }) {
  const reservation = await Reservation.findOne({ _id: id, donor: donor._id }).select('+pickupCode');
  if (!reservation) throw ApiError.notFound('Claim not found');
  if (reservation.status !== ACCEPTED) throw alreadyIn(reservation.status);
  if (reservation.pickupCode !== code) {
    throw ApiError.badRequest('Pickup code does not match', { code: 'That code does not match. Ask the courier to check again.' });
  }

  const collected = await transition(id, ACCEPTED, COLLECTED, {
    by: donor,
    note: 'Handed over and confirmed with pickup code',
    set: { collectedAt: new Date(), photos: verificationPhotos(reservation.id) },
  });
  if (!collected) throw ApiError.conflict('This pickup changed before you confirmed it');
  await syncListingStatus(reservation.listing);
  return collected;
}

async function ownClaim(id, ngo) {
  const reservation = await Reservation.findOne({ _id: id, receiver: ngo._id });
  if (!reservation) throw ApiError.notFound('Claim not found');
  return reservation;
}

/** Assigns (or reassigns) a van/volunteer to a claim before the food is picked up. */
export async function assignCourier({ id, ngo, courierId }) {
  const reservation = await ownClaim(id, ngo);
  if (![PENDING, ACCEPTED].includes(reservation.status)) throw alreadyIn(reservation.status);
  if (reservation.courier?.equals(courierId)) return reservation;

  const courier = await bookCourier({ courierId, ngoId: ngo._id, reservationId: reservation._id, weightKg: reservation.weightKg });
  if (!courier) throw await courierUnavailable(courierId, ngo._id, reservation.weightKg);

  const previous = reservation.courier;
  const updated = await Reservation.findOneAndUpdate(
    { _id: reservation._id, status: { $in: [PENDING, ACCEPTED] } },
    {
      $set: { courier: courier._id, assignedAt: new Date() },
      $push: { history: historyEvent(reservation.status, ngo, `Assigned ${courierLabel(courier)}`, 'courier_assigned') },
    },
    { returnDocument: 'after' },
  );
  if (!updated) {
    await Courier.updateOne({ _id: courier._id, activeReservation: reservation._id }, { $set: { activeReservation: null } });
    throw ApiError.conflict('This claim changed before the courier was assigned');
  }
  if (previous) await Courier.updateOne({ _id: previous, activeReservation: reservation._id }, { $set: { activeReservation: null } });
  return updated;
}

/** Records a food-safety temperature reading taken by the courier at pickup. */
export async function logTemperature({ id, ngo, celsius }) {
  const reservation = await ownClaim(id, ngo);
  if (![ACCEPTED, COLLECTED].includes(reservation.status)) {
    throw ApiError.conflict('Temperatures are logged at pickup, once the donor has accepted');
  }
  const listing = await Listing.findById(reservation.listing).select('storage');
  const status = temperatureStatus(listing.storage, celsius);
  const rule = TEMPERATURE_RULES[listing.storage];
  const note =
    status === 'recorded'
      ? `${celsius}°C recorded (ambient food)`
      : `${celsius}°C ${status === 'verified' ? 'verified' : 'out of range'} (${rule.label})`;

  return Reservation.findOneAndUpdate(
    { _id: reservation._id },
    {
      $push: {
        tempLogs: { celsius, status, at: new Date() },
        history: historyEvent(reservation.status, ngo, note, 'temperature_logged'),
      },
    },
    { returnDocument: 'after' },
  );
}

/** The courier has dropped the food at the NGO's centre; frees the courier. */
export async function markDelivered({ id, ngo }) {
  const reservation = await ownClaim(id, ngo);
  if (reservation.status !== COLLECTED) {
    throw reservation.status === DELIVERED ? alreadyIn(DELIVERED) : ApiError.conflict('Only picked-up food can be delivered');
  }
  const delivered = await transition(id, COLLECTED, DELIVERED, {
    by: ngo,
    note: 'Delivered to the drop-off centre',
    set: { deliveredAt: new Date() },
  });
  if (!delivered) throw ApiError.conflict('This claim changed before delivery was confirmed');
  await releaseCouriers(delivered._id);
  return delivered;
}

/** Withdrawing a batch closes all of its open claims. */
export async function withdrawListing({ listing, donor, reason }) {
  if (![LISTING_STATUS.OPEN, LISTING_STATUS.RESERVED].includes(listing.status)) {
    throw ApiError.conflict('Only open or claimed batches can be withdrawn');
  }
  const note = reason ? `Batch withdrawn: ${reason}` : 'Donor withdrew this batch';

  listing.status = LISTING_STATUS.WITHDRAWN;
  listing.withdrawnReason = reason || undefined;
  await listing.save();

  const affected = await Reservation.find({ listing: listing._id, status: { $in: [PENDING, ACCEPTED] } }).select('_id status');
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
  await releaseCouriers(affected.map((r) => r._id));
  return listing;
}

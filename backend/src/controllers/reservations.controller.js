import mongoose from 'mongoose';
import { ROLES } from '../constants.js';
import { viewRole } from '../middleware/auth.js';
import { Reservation } from '../models/Reservation.js';
import {
  acceptReservation,
  assignCourier,
  cancelReservation,
  confirmCollection,
  createReservation,
  declineReservation,
  logTemperature,
  markDelivered,
} from '../services/reservations.js';
import { RESERVATION_POPULATE, reservationForViewer } from '../services/visibility.js';
import { ApiError } from '../utils/ApiError.js';

const ownerKey = (role) => (role === ROLES.DONOR ? 'donor' : 'receiver');

/** A claim the viewer is party to, as donor or receiver. */
async function loadForViewer(id, viewer) {
  if (!mongoose.isValidObjectId(id)) throw ApiError.notFound('Claim not found');
  const reservation = await Reservation.findOne({ _id: id, $or: [{ donor: viewer._id }, { receiver: viewer._id }] })
    .select('+pickupCode')
    .populate(RESERVATION_POPULATE);
  if (!reservation) throw ApiError.notFound('Claim not found');
  return reservationForViewer(reservation, viewer);
}

const respondWith = async (res, id, viewer, status = 200) =>
  res.status(status).json({ reservation: await loadForViewer(id, viewer) });

export async function create(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound('This batch no longer exists');
  const reservation = await createReservation({ listingId: req.params.id, receiver: req.user, ...req.body });
  await respondWith(res, reservation._id, req.user, 201);
}

export async function list(req, res) {
  const { status, page, limit } = req.validated;
  const owner = { [ownerKey(viewRole(req))]: req.user._id };
  const filter = { ...owner, ...(status.length && { status: { $in: status } }) };

  const [items, total, counts] = await Promise.all([
    Reservation.find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('+pickupCode')
      .populate(RESERVATION_POPULATE),
    Reservation.countDocuments(filter),
    Reservation.aggregate([{ $match: owner }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  res.json({
    items: items.map((r) => reservationForViewer(r, req.user)),
    total,
    page,
    pageSize: limit,
    counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
  });
}

export async function getOne(req, res) {
  await respondWith(res, req.params.id, req.user);
}

/** Wraps a lifecycle action so every action responds with the refreshed claim. */
const action = (fn) => async (req, res) => {
  await fn(req);
  await respondWith(res, req.params.id, req.user);
};

export const accept = action((req) => acceptReservation({ id: req.params.id, donor: req.user, weightKg: req.body.weightKg }));
export const decline = action((req) => declineReservation({ id: req.params.id, donor: req.user, reason: req.body.reason }));
export const cancel = action((req) => cancelReservation({ id: req.params.id, user: req.user, reason: req.body.reason }));
export const collect = action((req) => confirmCollection({ id: req.params.id, donor: req.user, code: req.body.code }));
export const assign = action((req) => assignCourier({ id: req.params.id, ngo: req.user, courierId: req.body.courierId }));
export const temperature = action((req) => logTemperature({ id: req.params.id, ngo: req.user, celsius: req.body.celsius }));
export const deliver = action((req) => markDelivered({ id: req.params.id, ngo: req.user }));

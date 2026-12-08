import mongoose from 'mongoose';
import { ROLES } from '../constants.js';
import { Reservation } from '../models/Reservation.js';
import {
  acceptReservation,
  cancelReservation,
  confirmCollection,
  createReservation,
  declineReservation,
} from '../services/reservations.js';
import { RESERVATION_POPULATE, reservationForViewer } from '../services/visibility.js';
import { ApiError } from '../utils/ApiError.js';

const ownerKey = (user) => (user.role === ROLES.DONOR ? 'donor' : 'receiver');

async function loadForViewer(id, viewer) {
  if (!mongoose.isValidObjectId(id)) throw ApiError.notFound('Request not found');
  const reservation = await Reservation.findOne({ _id: id, [ownerKey(viewer)]: viewer._id })
    .select('+pickupCode')
    .populate(RESERVATION_POPULATE);
  if (!reservation) throw ApiError.notFound('Request not found');
  return reservationForViewer(reservation, viewer);
}

const respondWith = async (res, id, viewer, status = 200) =>
  res.status(status).json({ reservation: await loadForViewer(id, viewer) });

export async function create(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound('This listing no longer exists');
  const reservation = await createReservation({ listingId: req.params.id, receiver: req.user, ...req.body });
  await respondWith(res, reservation._id, req.user, 201);
}

export async function list(req, res) {
  const { status, page, limit } = req.validated;
  const owner = { [ownerKey(req.user)]: req.user._id };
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

export async function accept(req, res) {
  await acceptReservation({ id: req.params.id, donor: req.user, quantity: req.body.quantity });
  await respondWith(res, req.params.id, req.user);
}

export async function decline(req, res) {
  await declineReservation({ id: req.params.id, donor: req.user, reason: req.body.reason });
  await respondWith(res, req.params.id, req.user);
}

export async function cancel(req, res) {
  await cancelReservation({ id: req.params.id, user: req.user, reason: req.body.reason });
  await respondWith(res, req.params.id, req.user);
}

export async function collect(req, res) {
  await confirmCollection({ id: req.params.id, donor: req.user, code: req.body.code });
  await respondWith(res, req.params.id, req.user);
}

import { ACTIVE_RESERVATION_STATUSES, LISTING_STATUS, RESERVATION_STATUS, ROLES } from '../constants.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
import { User } from '../models/User.js';
import { LISTING_POPULATE_DONOR, RESERVATION_POPULATE, listingForViewer, reservationForViewer } from '../services/visibility.js';
import { exactInsensitive } from '../utils/regex.js';

const { PENDING, ACCEPTED, COLLECTED } = RESERVATION_STATUS;

/** Quantity collected this calendar month, grouped by unit (servings, kg, ...). */
async function collectedThisMonth(match = {}) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const rows = await Reservation.aggregate([
    { $match: { ...match, status: COLLECTED, collectedAt: { $gte: monthStart } } },
    { $lookup: { from: 'listings', localField: 'listing', foreignField: '_id', as: 'l', pipeline: [{ $project: { unit: 1 } }] } },
    { $group: { _id: { $first: '$l.unit' }, total: { $sum: '$quantity' }, pickups: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);
  return {
    pickups: rows.reduce((sum, r) => sum + r.pickups, 0),
    quantities: rows.map((r) => ({ unit: r._id, total: r.total })),
  };
}

/** Flattens the status history of recent reservations into a single activity feed. */
function toActivity(reservations, viewer) {
  const isDonor = viewer.role === ROLES.DONOR;
  return reservations
    .flatMap((r) =>
      r.history.map((h) => ({
        reservationId: r.id,
        status: h.status,
        at: h.at,
        note: h.note,
        byMe: h.by ? h.by.equals(viewer._id) : false,
        listingTitle: r.listing?.title,
        counterpart: (isDonor ? r.receiver : r.donor)?.organization?.name,
        quantity: r.quantity,
        unit: r.listing?.unit,
      })),
    )
    .sort((a, b) => b.at - a.at)
    .slice(0, 8);
}

const recentReservations = (match) =>
  Reservation.find(match)
    .sort({ updatedAt: -1 })
    .limit(10)
    .populate([
      { path: 'listing', select: 'title unit' },
      { path: 'donor', select: 'organization' },
      { path: 'receiver', select: 'organization' },
    ]);

async function donorDashboard(user) {
  const match = { donor: user._id };
  const [pending, scheduled, listings, pendingCount, scheduledCount, openCount, collected, recent] = await Promise.all([
    Reservation.find({ ...match, status: PENDING }).sort({ pickupEta: 1 }).limit(10).populate(RESERVATION_POPULATE),
    Reservation.find({ ...match, status: ACCEPTED }).sort({ pickupEta: 1 }).limit(10).populate(RESERVATION_POPULATE),
    Listing.find({ donor: user._id, status: { $in: [LISTING_STATUS.OPEN, LISTING_STATUS.RESERVED] } })
      .sort({ expiresAt: 1 })
      .limit(8),
    Reservation.countDocuments({ ...match, status: PENDING }),
    Reservation.countDocuments({ ...match, status: ACCEPTED }),
    Listing.countDocuments({ donor: user._id, status: LISTING_STATUS.OPEN }),
    collectedThisMonth(match),
    recentReservations(match),
  ]);

  return {
    summary: { openListings: openCount, pendingRequests: pendingCount, scheduledPickups: scheduledCount, collected },
    pending: pending.map((r) => reservationForViewer(r, user)),
    scheduled: scheduled.map((r) => reservationForViewer(r, user)),
    listings,
    activity: toActivity(recent, user),
  };
}

async function receiverDashboard(user) {
  const match = { receiver: user._id };
  const now = new Date();
  const activeListingIds = await Reservation.distinct('listing', {
    ...match,
    status: { $in: ACTIVE_RESERVATION_STATUSES },
  });

  const [upcoming, pending, nearby, collected, recent] = await Promise.all([
    Reservation.find({ ...match, status: ACCEPTED })
      .sort({ pickupEta: 1 })
      .select('+pickupCode')
      .populate(RESERVATION_POPULATE),
    Reservation.find({ ...match, status: PENDING }).sort({ createdAt: -1 }).populate(RESERVATION_POPULATE),
    Listing.find({
      status: LISTING_STATUS.OPEN,
      expiresAt: { $gt: now },
      pickupEnd: { $gt: now },
      'pickup.city': exactInsensitive(user.city),
      _id: { $nin: activeListingIds },
    })
      .sort({ pickupEnd: 1 })
      .limit(6)
      .populate(LISTING_POPULATE_DONOR),
    collectedThisMonth(match),
    recentReservations(match),
  ]);

  return {
    summary: { upcomingPickups: upcoming.length, pendingRequests: pending.length, collected },
    upcoming: upcoming.map((r) => reservationForViewer(r, user)),
    pending: pending.map((r) => reservationForViewer(r, user)),
    nearby: nearby.map((l) => listingForViewer(l, user)),
    activity: toActivity(recent, user),
  };
}

/** Public, aggregate-only figures for the landing page. */
export async function publicStats(_req, res) {
  const now = new Date();
  const [collected, openListings, roles] = await Promise.all([
    collectedThisMonth(),
    Listing.countDocuments({ status: LISTING_STATUS.OPEN, expiresAt: { $gt: now }, pickupEnd: { $gt: now } }),
    User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
  ]);
  const count = (role) => roles.find((r) => r._id === role)?.n ?? 0;
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ collected, openListings, donors: count(ROLES.DONOR), receivers: count(ROLES.RECEIVER) });
}

export async function overview(req, res) {
  const data = req.user.role === ROLES.DONOR ? await donorDashboard(req.user) : await receiverDashboard(req.user);
  res.json(data);
}

import {
  LISTING_STATUS,
  RESCUED_STATUSES,
  RESERVATION_STATUS,
  ROLES,
  URGENT_HOURS,
  mealsFromKg,
} from '../constants.js';
import { viewRole } from '../middleware/auth.js';
import { Courier } from '../models/Courier.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
import { User } from '../models/User.js';
import { COURIER_TASK_POPULATE, fleetFor, fleetRow } from '../services/dispatch.js';
import { RESERVATION_POPULATE, reservationForViewer } from '../services/visibility.js';
import { exactInsensitive } from '../utils/regex.js';
import { availableFilter } from './listings.controller.js';

const { PENDING, ACCEPTED, COLLECTED } = RESERVATION_STATUS;
const HOUR = 3_600_000;

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const round1 = (n) => Math.round(n * 10) / 10;
const sumKg = (rows) => round1(rows.reduce((s, r) => s + r.weightKg, 0));

/** Rescued (collected or delivered) kg since midnight for a donor or receiver. */
async function rescuedTodayKg(match) {
  const [row] = await Reservation.aggregate([
    { $match: { ...match, status: { $in: RESCUED_STATUSES }, collectedAt: { $gte: startOfToday() } } },
    { $group: { _id: null, kg: { $sum: '$weightKg' } } },
  ]);
  return round1(row?.kg ?? 0);
}

const pin = (l) => ({
  id: l.id,
  batchNo: l.batchNo,
  title: l.title,
  remainingKg: l.remainingKg,
  weightKg: l.weightKg,
  expiresAt: l.expiresAt,
  storage: l.storage,
  status: l.status,
  location: l.pickup.location,
});

const dropoff = (u, viewer) => ({
  id: u.id,
  name: u.organization.name,
  area: u.area,
  location: u.location,
  isMine: u._id.equals(viewer._id),
});

async function ngoConsole(user) {
  const now = new Date();
  const city = exactInsensitive(user.city);
  const [fleet, claims, rescuedKg, cityBatches, centres] = await Promise.all([
    fleetFor(user._id),
    Reservation.find({ receiver: user._id, status: { $in: [PENDING, ACCEPTED, COLLECTED] } }).select('status weightKg courier'),
    rescuedTodayKg({ receiver: user._id }),
    Listing.find({ ...availableFilter(now), 'pickup.city': city, 'pickup.location': { $ne: null } }).sort({ expiresAt: 1 }),
    User.find({ roles: ROLES.RECEIVER, city, location: { $ne: null } }).select('organization area location'),
  ]);
  const active = claims.filter((c) => [ACCEPTED, COLLECTED].includes(c.status));
  const urgentBefore = now.getTime() + URGENT_HOURS * HOUR;

  return {
    view: ROLES.RECEIVER,
    metrics: {
      activePickups: active.length,
      enRouteKg: sumKg(active.filter((c) => c.courier)),
      expiringSoon: cityBatches.filter((l) => l.expiresAt.getTime() <= urgentBefore && !l.donor.equals(user._id)).length,
      mealsRescuedToday: mealsFromKg(rescuedKg),
      kgRescuedToday: rescuedKg,
      awaitingDonor: claims.filter((c) => c.status === PENDING).length,
    },
    map: {
      pickups: cityBatches.filter((l) => !l.donor.equals(user._id)).map(pin),
      dropoffs: centres.map((u) => dropoff(u, user)),
      couriers: fleet.filter((c) => c.position),
    },
    fleet,
  };
}

async function donorConsole(user) {
  const now = new Date();
  const [batches, claims, rescuedKg] = await Promise.all([
    Listing.find({ donor: user._id, status: { $in: [LISTING_STATUS.OPEN, LISTING_STATUS.RESERVED] } }).sort({ expiresAt: 1 }),
    Reservation.find({ donor: user._id, status: { $in: [PENDING, ACCEPTED, COLLECTED] } })
      .sort({ pickupEta: 1 })
      .select('+pickupCode')
      .populate(RESERVATION_POPULATE),
    rescuedTodayKg({ donor: user._id }),
  ]);

  // Couriers heading to (or leaving) this donor's kitchen.
  const courierIds = claims.filter((c) => c.courier && c.status !== PENDING).map((c) => c.courier._id);
  const couriers = courierIds.length
    ? (await Courier.find({ _id: { $in: courierIds } }).populate(COURIER_TASK_POPULATE)).map((c) => {
        const row = fleetRow(c, { now: now.getTime() });
        delete row.phone; // shared on the claim itself once accepted
        return row;
      })
    : [];
  const ngoIds = [...new Set(claims.map((c) => String(c.receiver._id)))];
  const centres = await User.find({ _id: { $in: ngoIds }, location: { $ne: null } }).select('organization area location');
  const urgentBefore = now.getTime() + URGENT_HOURS * HOUR;

  return {
    view: ROLES.DONOR,
    metrics: {
      activePickups: claims.filter((c) => c.status === ACCEPTED).length,
      enRouteKg: sumKg(claims.filter((c) => c.status === COLLECTED)),
      expiringSoon: batches.filter((l) => l.status === LISTING_STATUS.OPEN && l.expiresAt.getTime() <= urgentBefore).length,
      mealsRescuedToday: mealsFromKg(rescuedKg),
      kgRescuedToday: rescuedKg,
      awaitingYou: claims.filter((c) => c.status === PENDING).length,
    },
    map: {
      pickups: batches.filter((l) => l.pickup.location).map(pin),
      dropoffs: centres.map((u) => dropoff(u, user)),
      couriers: couriers.filter((c) => c.position),
    },
    collections: claims.map((c) => reservationForViewer(c, user)),
  };
}

export async function overview(req, res) {
  const role = viewRole(req);
  res.json(role === ROLES.DONOR ? await donorConsole(req.user) : await ngoConsole(req.user));
}

/** Public, aggregate-only figures for the landing page. */
export async function publicStats(_req, res) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [rescued, openBatches, donors, receivers] = await Promise.all([
    Reservation.aggregate([
      { $match: { status: { $in: RESCUED_STATUSES }, collectedAt: { $gte: monthStart } } },
      { $group: { _id: null, kg: { $sum: '$weightKg' }, pickups: { $sum: 1 } } },
    ]),
    Listing.countDocuments(availableFilter(now)),
    User.countDocuments({ roles: ROLES.DONOR }),
    User.countDocuments({ roles: ROLES.RECEIVER }),
  ]);
  const kg = round1(rescued[0]?.kg ?? 0);
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ month: { kg, meals: mealsFromKg(kg), pickups: rescued[0]?.pickups ?? 0 }, openBatches, donors, receivers });
}

import mongoose from 'mongoose';
import {
  ACTIVE_RESERVATION_STATUSES,
  FEED_GROUPS,
  LISTING_STATUS,
  RESERVATION_STATUS,
  ROLES,
  URGENT_HOURS,
  cityCenter,
} from '../constants.js';
import { nextBatchNo } from '../models/Counter.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
import { distanceKm } from '../services/geo.js';
import { listingImage } from '../services/images.js';
import { syncListingStatus } from '../services/listingStatus.js';
import { withdrawListing } from '../services/reservations.js';
import {
  LISTING_POPULATE_DONOR,
  RESERVATION_POPULATE,
  listingForViewer,
  reservationForViewer,
} from '../services/visibility.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, exactInsensitive } from '../utils/regex.js';

const HOUR = 3_600_000;

const BROWSE_SORT = {
  expiring: { expiresAt: 1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  weight: { remainingKg: -1, _id: 1 },
};

/** Open batches whose pickup window has not yet closed. */
export const availableFilter = (now = new Date()) => ({
  status: LISTING_STATUS.OPEN,
  expiresAt: { $gt: now },
  pickupEnd: { $gt: now },
});

async function findOwnListing(id, donor) {
  if (!mongoose.isValidObjectId(id)) throw ApiError.notFound('Batch not found');
  const listing = await Listing.findOne({ _id: id, donor: donor._id });
  if (!listing) throw ApiError.notFound('Batch not found');
  return listing;
}

export async function browse(req, res) {
  const { q, city, category, diet, group, urgent, within, sort, page, limit } = req.validated;
  const now = new Date();
  const base = availableFilter(now);
  const and = [];

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    const batch = Number(q.replace(/^#?sp-?/i, ''));
    and.push({
      $or: [
        { title: pattern },
        { description: pattern },
        { 'pickup.area': pattern },
        ...(Number.isInteger(batch) && batch > 0 ? [{ batchNo: batch }] : []),
      ],
    });
  }
  if (city) and.push({ 'pickup.city': exactInsensitive(city) });
  if (category.length) and.push({ category: { $in: category } });
  if (diet.length) and.push({ dietType: { $in: diet } });
  if (group) {
    const { match } = FEED_GROUPS.find((g) => g.value === group);
    and.push({ $or: Object.entries(match).map(([field, values]) => ({ [field]: { $in: values } })) });
  }
  if (urgent) and.push({ expiresAt: { $gt: now, $lte: new Date(now.getTime() + URGENT_HOURS * HOUR) } });
  if (within) and.push({ pickupEnd: { $gt: now, $lte: new Date(now.getTime() + within * HOUR) } });
  const filter = and.length ? { ...base, $and: and } : base;

  const [items, total, cities] = await Promise.all([
    Listing.find(filter)
      .sort(BROWSE_SORT[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(LISTING_POPULATE_DONOR),
    Listing.countDocuments(filter),
    Listing.distinct('pickup.city', base),
  ]);

  // Let NGOs see at a glance which batches they have already claimed.
  let claimed = new Map();
  if (req.user?.hasRole(ROLES.RECEIVER) && items.length) {
    const mine = await Reservation.find({
      receiver: req.user._id,
      listing: { $in: items.map((l) => l._id) },
      status: { $in: ACTIVE_RESERVATION_STATUSES },
    }).select('listing status');
    claimed = new Map(mine.map((r) => [String(r.listing), r.status]));
  }

  const origin = req.user?.location;
  res.json({
    items: items.map((l) => ({
      ...listingForViewer(l, req.user),
      isMine: Boolean(req.user) && l.donor?._id.equals(req.user._id),
      myClaimStatus: claimed.get(l.id) ?? null,
      distanceKm: req.user ? round1(distanceKm(origin, l.pickup.location)) : null,
    })),
    total,
    page,
    pageSize: limit,
    cities: cities.sort((a, b) => a.localeCompare(b)),
  });
}

const round1 = (n) => (n === null || n === undefined ? null : Math.round(n * 10) / 10);

export async function listMine(req, res) {
  const { status, page, limit } = req.validated;
  const donorId = req.user._id;
  const filter = { donor: donorId, ...(status.length && { status: { $in: status } }) };

  const [items, total, statusCounts] = await Promise.all([
    Listing.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Listing.countDocuments(filter),
    Listing.aggregate([{ $match: { donor: donorId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const claimCounts = await Reservation.aggregate([
    { $match: { listing: { $in: items.map((l) => l._id) }, status: { $in: ACTIVE_RESERVATION_STATUSES } } },
    { $group: { _id: { listing: '$listing', status: '$status' }, n: { $sum: 1 } } },
  ]);
  const countFor = (listingId, s) => claimCounts.find((c) => c._id.listing.equals(listingId) && c._id.status === s)?.n ?? 0;

  res.json({
    items: items.map((l) => ({
      ...l.toJSON(),
      pendingClaims: countFor(l._id, RESERVATION_STATUS.PENDING),
      scheduledPickups: countFor(l._id, RESERVATION_STATUS.ACCEPTED),
    })),
    total,
    page,
    pageSize: limit,
    counts: Object.fromEntries(statusCounts.map((c) => [c._id, c.n])),
  });
}

export async function getOne(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound('Batch not found');
  const listing = await Listing.findById(req.params.id).populate(LISTING_POPULATE_DONOR);
  if (!listing) throw ApiError.notFound('Batch not found');

  const viewer = req.user;
  const body = { listing: listingForViewer(listing, viewer) };

  if (viewer && listing.donor?._id.equals(viewer._id)) {
    const reservations = await Reservation.find({ listing: listing._id })
      .sort({ createdAt: -1 })
      .populate(RESERVATION_POPULATE);
    body.reservations = reservations.map((r) => reservationForViewer(r, viewer));
  } else if (viewer?.hasRole(ROLES.RECEIVER)) {
    const mine = await Reservation.findOne({ listing: listing._id, receiver: viewer._id })
      .sort({ createdAt: -1 })
      .select('+pickupCode')
      .populate(RESERVATION_POPULATE);
    body.myReservation = mine ? reservationForViewer(mine, viewer) : null;
  }
  res.json(body);
}

const resolveLocation = (pickup, donor) => pickup.location ?? donor.location ?? cityCenter(pickup.city);

export async function create(req, res) {
  const batchNo = await nextBatchNo();
  const listing = await Listing.create({
    ...req.body,
    batchNo,
    donor: req.user._id,
    remainingKg: req.body.weightKg,
    imageUrl: listingImage(req.body.category, batchNo),
    pickup: { ...req.body.pickup, location: resolveLocation(req.body.pickup, req.user) },
  });
  res.status(201).json({ listing });
}

export async function update(req, res) {
  const listing = await findOwnListing(req.params.id, req.user);
  if (![LISTING_STATUS.OPEN, LISTING_STATUS.RESERVED].includes(listing.status)) {
    throw ApiError.conflict('Only open or claimed batches can be edited');
  }

  const committed = Math.round((listing.weightKg - listing.remainingKg) * 10) / 10; // accepted + collected
  if (req.body.weightKg < committed) {
    throw ApiError.badRequest('Weight is below what is already claimed', {
      weightKg: `${committed} kg is already claimed or collected`,
    });
  }

  const categoryChanged = req.body.category !== listing.category;
  listing.set({
    ...req.body,
    remainingKg: Math.round((req.body.weightKg - committed) * 10) / 10,
    pickup: { ...req.body.pickup, location: resolveLocation(req.body.pickup, req.user) },
  });
  if (categoryChanged) listing.imageUrl = listingImage(listing.category, listing.batchNo);
  await listing.save();
  res.json({ listing: await syncListingStatus(listing._id) });
}

export async function withdraw(req, res) {
  const listing = await findOwnListing(req.params.id, req.user);
  res.json({ listing: await withdrawListing({ listing, donor: req.user, reason: req.body.reason }) });
}

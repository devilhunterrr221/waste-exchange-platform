import mongoose from 'mongoose';
import { ACTIVE_RESERVATION_STATUSES, LISTING_STATUS, RESERVATION_STATUS, ROLES } from '../constants.js';
import { Listing } from '../models/Listing.js';
import { Reservation } from '../models/Reservation.js';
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

const BROWSE_SORT = {
  expiring: { pickupEnd: 1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  quantity: { quantityRemaining: -1, _id: 1 },
};

/** Open listings whose pickup window has not yet closed. */
const availableFilter = (now = new Date()) => ({
  status: LISTING_STATUS.OPEN,
  expiresAt: { $gt: now },
  pickupEnd: { $gt: now },
});

async function findOwnListing(id, donor) {
  const listing = await Listing.findOne({ _id: id, donor: donor._id });
  if (!listing) throw ApiError.notFound('Listing not found');
  return listing;
}

export async function browse(req, res) {
  const { q, city, category, diet, within, sort, page, limit } = req.validated;
  const now = new Date();
  const base = availableFilter(now);
  const filter = { ...base };

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }, { 'pickup.area': pattern }];
  }
  if (city) filter['pickup.city'] = exactInsensitive(city);
  if (category.length) filter.category = { $in: category };
  if (diet.length) filter.dietType = { $in: diet };
  if (within) filter.pickupEnd = { $gt: now, $lte: new Date(now.getTime() + within * 3600_000) };

  const [items, total, cities] = await Promise.all([
    Listing.find(filter)
      .sort(BROWSE_SORT[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(LISTING_POPULATE_DONOR),
    Listing.countDocuments(filter),
    Listing.distinct('pickup.city', base),
  ]);

  // Let receivers see at a glance which listings they have already requested.
  let requested = new Map();
  if (req.user?.role === ROLES.RECEIVER && items.length) {
    const mine = await Reservation.find({
      receiver: req.user._id,
      listing: { $in: items.map((l) => l._id) },
      status: { $in: ACTIVE_RESERVATION_STATUSES },
    }).select('listing status');
    requested = new Map(mine.map((r) => [String(r.listing), r.status]));
  }

  res.json({
    items: items.map((l) => ({ ...listingForViewer(l, req.user), myRequestStatus: requested.get(l.id) ?? null })),
    total,
    page,
    pageSize: limit,
    cities: cities.sort((a, b) => a.localeCompare(b)),
  });
}

export async function listMine(req, res) {
  const { status, page, limit } = req.validated;
  const donorId = req.user._id;
  const filter = { donor: donorId, ...(status.length && { status: { $in: status } }) };

  const [items, total, statusCounts] = await Promise.all([
    Listing.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Listing.countDocuments(filter),
    Listing.aggregate([{ $match: { donor: donorId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const requestCounts = await Reservation.aggregate([
    { $match: { listing: { $in: items.map((l) => l._id) }, status: { $in: ACTIVE_RESERVATION_STATUSES } } },
    { $group: { _id: { listing: '$listing', status: '$status' }, n: { $sum: 1 } } },
  ]);
  const countFor = (listingId, s) =>
    requestCounts.find((c) => c._id.listing.equals(listingId) && c._id.status === s)?.n ?? 0;

  res.json({
    items: items.map((l) => ({
      ...l.toJSON(),
      pendingRequests: countFor(l._id, RESERVATION_STATUS.PENDING),
      scheduledPickups: countFor(l._id, RESERVATION_STATUS.ACCEPTED),
    })),
    total,
    page,
    pageSize: limit,
    counts: Object.fromEntries(statusCounts.map((c) => [c._id, c.n])),
  });
}

export async function getOne(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound('Listing not found');
  const listing = await Listing.findById(req.params.id).populate(LISTING_POPULATE_DONOR);
  if (!listing) throw ApiError.notFound('Listing not found');

  const viewer = req.user;
  const body = { listing: listingForViewer(listing, viewer) };

  if (viewer && listing.donor?._id.equals(viewer._id)) {
    const reservations = await Reservation.find({ listing: listing._id })
      .sort({ createdAt: -1 })
      .populate(RESERVATION_POPULATE);
    body.reservations = reservations.map((r) => reservationForViewer(r, viewer));
  } else if (viewer?.role === ROLES.RECEIVER) {
    const mine = await Reservation.findOne({ listing: listing._id, receiver: viewer._id })
      .sort({ createdAt: -1 })
      .select('+pickupCode')
      .populate(RESERVATION_POPULATE);
    body.myReservation = mine ? reservationForViewer(mine, viewer) : null;
  }
  res.json(body);
}

export async function create(req, res) {
  const listing = await Listing.create({ ...req.body, donor: req.user._id, quantityRemaining: req.body.quantity });
  res.status(201).json({ listing });
}

export async function update(req, res) {
  const listing = await findOwnListing(req.params.id, req.user);
  if (![LISTING_STATUS.OPEN, LISTING_STATUS.RESERVED].includes(listing.status)) {
    throw ApiError.conflict('Only open or reserved listings can be edited');
  }

  const committed = listing.quantity - listing.quantityRemaining; // accepted + collected
  if (req.body.quantity < committed) {
    throw ApiError.badRequest('Quantity is below what is already reserved', {
      quantity: `${committed} ${listing.unit} are already reserved or collected`,
    });
  }
  if (committed > 0 && req.body.unit !== listing.unit) {
    throw ApiError.badRequest('Unit cannot change once food is reserved', { unit: 'Unit is locked after the first acceptance' });
  }

  listing.set({ ...req.body, quantityRemaining: req.body.quantity - committed });
  await listing.save();
  res.json({ listing: await syncListingStatus(listing._id) });
}

export async function withdraw(req, res) {
  const listing = await findOwnListing(req.params.id, req.user);
  res.json({ listing: await withdrawListing({ listing, donor: req.user, reason: req.body.reason }) });
}

import { RESERVATION_STATUS } from '../constants.js';
import { Courier } from '../models/Courier.js';
import { travelMinutes } from './geo.js';

const MINUTE = 60_000;

export const COURIER_TASK_POPULATE = {
  path: 'activeReservation',
  select: '+pickupCode',
  populate: [
    { path: 'listing', select: 'batchNo title category storage imageUrl pickup expiresAt' },
    { path: 'donor', select: 'organization avatarUrl' },
    { path: 'receiver', select: 'organization location address area' },
  ],
};

/**
 * Where a courier is in its job:
 * awaiting_donor (claim not yet accepted) -> to_pickup -> to_dropoff -> (delivered, courier free again).
 */
function stageOf(reservation) {
  if (!reservation) return null;
  switch (reservation.status) {
    case RESERVATION_STATUS.PENDING:
      return 'awaiting_donor';
    case RESERVATION_STATUS.ACCEPTED:
      return 'to_pickup';
    case RESERVATION_STATUS.COLLECTED:
      return 'to_dropoff';
    default:
      return null;
  }
}

/** Serialises a courier with its current task, ETA, position and route for the fleet table and map. */
export function fleetRow(courier, { now = Date.now(), includeCode = false } = {}) {
  const json = courier.toJSON();
  const r = courier.activeReservation && typeof courier.activeReservation === 'object' ? courier.activeReservation : null;
  const stage = stageOf(r);
  delete json.activeReservation;

  const base = courier.base ? { lat: courier.base.lat, lng: courier.base.lng } : null;
  if (!stage) {
    return { ...json, status: courier.onDuty ? 'available' : 'off_duty', task: null, position: base, route: [] };
  }

  const pickupPoint = r.listing?.pickup?.location ?? null;
  const dropPoint = r.receiver?.location ?? null;
  let eta = null;
  let etaKind = 'pickup';
  if (stage === 'to_dropoff') {
    etaKind = 'dropoff';
    const minutes = travelMinutes(pickupPoint, dropPoint);
    eta = minutes === null ? null : new Date(new Date(r.collectedAt).getTime() + minutes * MINUTE);
  } else {
    const minutes = travelMinutes(base, pickupPoint);
    const earliest = minutes === null ? 0 : now + minutes * MINUTE;
    eta = new Date(Math.max(new Date(r.pickupEta).getTime(), stage === 'to_pickup' ? earliest : 0));
  }

  const lastTemp = r.tempLogs?.at(-1) ?? null;
  return {
    ...json,
    status: stage,
    position: stage === 'to_dropoff' ? pickupPoint ?? base : base,
    route: (stage === 'to_dropoff' ? [pickupPoint, dropPoint] : [base, pickupPoint, dropPoint]).filter(Boolean),
    task: {
      reservationId: r.id,
      status: r.status,
      batchNo: r.listing?.batchNo,
      title: r.listing?.title,
      category: r.listing?.category,
      storage: r.listing?.storage,
      imageUrl: r.listing?.imageUrl,
      donorName: r.donor?.organization?.name,
      donorAvatar: r.donor?.avatarUrl,
      pickupAddress: [r.listing?.pickup?.address, r.listing?.pickup?.area].filter(Boolean).join(', '),
      pickupPoint,
      dropoffName: r.receiver?.organization?.name,
      dropoffPoint: dropPoint,
      weightKg: r.weightKg,
      pickupEta: r.pickupEta,
      collectedAt: r.collectedAt,
      eta,
      etaKind,
      tempLog: lastTemp,
      tempLogs: r.tempLogs ?? [],
      photos: r.photos ?? [],
      ...(includeCode && r.status === RESERVATION_STATUS.ACCEPTED && { pickupCode: r.pickupCode }),
    },
  };
}

const STAGE_ORDER = { to_dropoff: 0, to_pickup: 1, awaiting_donor: 2, available: 3, off_duty: 4 };

/** The NGO's whole fleet, busiest first. */
export async function fleetFor(ngoId) {
  const couriers = await Courier.find({ ngo: ngoId }).sort({ name: 1 }).populate(COURIER_TASK_POPULATE);
  const now = Date.now();
  return couriers
    .map((c) => fleetRow(c, { now, includeCode: true }))
    .sort((a, b) => STAGE_ORDER[a.status] - STAGE_ORDER[b.status]);
}

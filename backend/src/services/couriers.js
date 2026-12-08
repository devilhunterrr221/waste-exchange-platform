import { Courier } from '../models/Courier.js';

/** Frees whichever courier is carrying out the given reservation(s). */
export function releaseCouriers(reservationIds) {
  const ids = [].concat(reservationIds);
  if (!ids.length) return Promise.resolve();
  return Courier.updateMany({ activeReservation: { $in: ids } }, { $set: { activeReservation: null } });
}

/**
 * Atomically books an available on-duty courier of this NGO for a reservation.
 * Returns null when the courier is busy, off duty, not theirs, or too small for the payload.
 */
export function bookCourier({ courierId, ngoId, reservationId, weightKg }) {
  return Courier.findOneAndUpdate(
    {
      _id: courierId,
      ngo: ngoId,
      onDuty: true,
      capacityKg: { $gte: weightKg },
      $or: [{ activeReservation: null }, { activeReservation: reservationId }],
    },
    { $set: { activeReservation: reservationId } },
    { returnDocument: 'after' },
  );
}

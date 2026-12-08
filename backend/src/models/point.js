import mongoose from 'mongoose';

/** A map position. Stored as plain lat/lng; distances are small enough for haversine maths. */
export const pointSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false },
);

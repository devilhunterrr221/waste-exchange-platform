import mongoose from 'mongoose';
import { RESERVATION_STATUS } from '../constants.js';
import { baseSchemaOptions } from './schemaOptions.js';

const statusValues = Object.values(RESERVATION_STATUS);

const historyEventSchema = new mongoose.Schema(
  {
    status: { type: String, enum: statusValues, required: true },
    // Dispatch steps that don't change the status (courier assigned, temperature logged).
    event: { type: String, enum: ['courier_assigned', 'temperature_logged'] },
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    note: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false },
);

const tempLogSchema = new mongoose.Schema(
  {
    celsius: { type: Number, required: true },
    status: { type: String, enum: ['verified', 'out_of_range', 'recorded'], required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const reservationSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    weightKg: { type: Number, required: true, min: 0.1 },
    requestedKg: { type: Number, required: true, min: 0.1 },
    pickupEta: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: statusValues, default: RESERVATION_STATUS.PENDING },
    // Shared with the receiver once accepted; the donor asks for it at handover.
    pickupCode: { type: String, select: false },
    decisionNote: { type: String, trim: true, maxlength: 300 },
    courier: { type: mongoose.Schema.Types.ObjectId, ref: 'Courier', default: null },
    assignedAt: { type: Date },
    collectedAt: { type: Date },
    deliveredAt: { type: Date },
    tempLogs: { type: [tempLogSchema], default: [] },
    photos: { type: [String], default: [] },
    history: { type: [historyEventSchema], default: [] },
  },
  baseSchemaOptions,
);

reservationSchema.index({ donor: 1, status: 1, updatedAt: -1 });
reservationSchema.index({ receiver: 1, status: 1, updatedAt: -1 });

export const Reservation = mongoose.model('Reservation', reservationSchema);

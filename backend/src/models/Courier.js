import mongoose from 'mongoose';
import { COURIER_KINDS, optionValues } from '../constants.js';
import { pointSchema } from './point.js';
import { baseSchemaOptions } from './schemaOptions.js';

/** A van, two-wheeler or volunteer driver belonging to an NGO's dispatch fleet. */
const courierSchema = new mongoose.Schema(
  {
    ngo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    kind: { type: String, enum: optionValues(COURIER_KINDS), required: true },
    vehicle: { type: String, trim: true, maxlength: 80, default: '' },
    phone: { type: String, required: true, trim: true },
    capacityKg: { type: Number, required: true, min: 1 },
    base: { type: pointSchema, default: null },
    onDuty: { type: Boolean, default: true },
    // One collection at a time; set while assigned until delivery.
    activeReservation: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', default: null },
  },
  baseSchemaOptions,
);

export const Courier = mongoose.model('Courier', courierSchema);

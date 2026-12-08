import mongoose from 'mongoose';
import {
  DIET_TYPES,
  FOOD_CATEGORIES,
  LISTING_STATUS,
  STORAGE_TYPES,
  UNITS,
  optionValues,
} from '../constants.js';
import { baseSchemaOptions } from './schemaOptions.js';

const listingSchema = new mongoose.Schema(
  {
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    category: { type: String, enum: optionValues(FOOD_CATEGORIES), required: true },
    dietType: { type: String, enum: optionValues(DIET_TYPES), required: true },
    quantity: { type: Number, required: true, min: 1 },
    quantityRemaining: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: optionValues(UNITS), required: true },
    storage: { type: String, enum: optionValues(STORAGE_TYPES), default: 'room_temp' },
    allergens: { type: [String], default: [] },
    preparedAt: { type: Date },
    expiresAt: { type: Date, required: true },
    pickupStart: { type: Date, required: true },
    pickupEnd: { type: Date, required: true },
    pickup: {
      address: { type: String, required: true, trim: true, maxlength: 240 },
      area: { type: String, trim: true, maxlength: 80, default: '' },
      city: { type: String, required: true, trim: true, maxlength: 60 },
      instructions: { type: String, trim: true, maxlength: 300, default: '' },
      contactPhone: { type: String, required: true, trim: true },
    },
    status: { type: String, enum: Object.values(LISTING_STATUS), default: LISTING_STATUS.OPEN },
    withdrawnReason: { type: String, trim: true, maxlength: 300 },
  },
  baseSchemaOptions,
);

listingSchema.index({ status: 1, expiresAt: 1 });
listingSchema.index({ 'pickup.city': 1, status: 1 });

export const Listing = mongoose.model('Listing', listingSchema);

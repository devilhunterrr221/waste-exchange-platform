import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { ALL_ORG_TYPES, ROLES, optionValues } from '../constants.js';
import { baseSchemaOptions } from './schemaOptions.js';
import { pointSchema } from './point.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    // An organisation can donate, receive, or both (e.g. a food-rescue hub).
    roles: {
      type: [{ type: String, enum: Object.values(ROLES) }],
      validate: { validator: (v) => v.length > 0, message: 'At least one role is required' },
    },
    organization: {
      name: { type: String, required: true, trim: true, maxlength: 120 },
      type: { type: String, enum: optionValues(ALL_ORG_TYPES), required: true },
    },
    phone: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    area: { type: String, trim: true, maxlength: 80, default: '' },
    address: { type: String, trim: true, maxlength: 240, default: '' },
    location: { type: pointSchema, default: null },
    avatarUrl: { type: String, default: null },
  },
  baseSchemaOptions,
);

userSchema.methods.hasRole = function hasRole(role) {
  return this.roles.includes(role);
};

userSchema.statics.hashPassword = (plain) => bcrypt.hash(plain, 10);

userSchema.methods.verifyPassword = function verifyPassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);

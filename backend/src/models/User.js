import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { ALL_ORG_TYPES, ROLES, optionValues } from '../constants.js';
import { baseSchemaOptions } from './schemaOptions.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), required: true },
    organization: {
      name: { type: String, required: true, trim: true, maxlength: 120 },
      type: { type: String, enum: optionValues(ALL_ORG_TYPES), required: true },
    },
    phone: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    area: { type: String, trim: true, maxlength: 80, default: '' },
    address: { type: String, trim: true, maxlength: 240, default: '' },
  },
  baseSchemaOptions,
);

userSchema.statics.hashPassword = (plain) => bcrypt.hash(plain, 10);

userSchema.methods.verifyPassword = function verifyPassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);

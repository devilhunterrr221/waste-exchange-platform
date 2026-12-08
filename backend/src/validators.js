import mongoose from 'mongoose';
import { z } from 'zod';
import {
  COURIER_KINDS,
  DIET_TYPES,
  FEED_GROUPS,
  FOOD_CATEGORIES,
  ORG_TYPES,
  RESERVATION_STATUS,
  ROLES,
  STORAGE_TYPES,
  optionValues,
} from './constants.js';

const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{7,15}$/;

const phone = z.string().trim().regex(PHONE_PATTERN, { message: 'Enter a valid phone number' });
const requiredText = (label, max) =>
  z.string({ message: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const optionalText = (max) => z.string().trim().max(max, 'This is too long').optional().default('');
const enumOf = (options, message) => z.enum(optionValues(options), { message });
const date = (message) => z.coerce.date({ message }).refine((d) => !Number.isNaN(d.getTime()), { message });
const optionalDate = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  date('Enter a valid date and time').optional(),
);
/** Weight in kg, to one decimal place. */
const kg = (label) =>
  z.coerce
    .number({ message: `Enter ${label}` })
    .min(0.1, 'Must be at least 0.1 kg')
    .max(10000, 'That is more than one batch can hold')
    .transform((n) => Math.round(n * 10) / 10);
const point = z
  .object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) })
  .nullable()
  .optional();
const objectId = (message) => z.string().refine((v) => mongoose.isValidObjectId(v), { message });
const role = z.enum(Object.values(ROLES));
/** Comma separated list in a query string, filtered to known values. */
const csvOf = (values) =>
  z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',').filter((v) => values.includes(v)) : []));
const page = z.coerce.number().int().min(1).default(1);
const limit = (max, fallback) => z.coerce.number().int().min(1).max(max).default(fallback);

/* ---------- Auth & profile ---------- */

const organization = z.object({
  name: requiredText('Organization name', 120),
  type: z.string({ message: 'Choose an organization type' }),
});

const profileFields = {
  name: requiredText('Your name', 80),
  phone,
  city: requiredText('City', 60),
  area: optionalText(80),
  address: optionalText(240),
  location: point,
};

const roles = z
  .array(role, { message: 'Choose how you will use Spare Plate' })
  .min(1, 'Choose how you will use Spare Plate')
  .transform((r) => [...new Set(r)]);

/** The organisation type must belong to one of the account's roles. */
const orgTypeMatchesRoles = (value, ctx) => {
  const allowed = value.roles.flatMap((r) => optionValues(ORG_TYPES[r] ?? []));
  if (!allowed.includes(value.organization.type)) {
    ctx.addIssue({ code: 'custom', path: ['organization', 'type'], message: 'Choose an organization type' });
  }
};

export const registerSchema = z
  .object({
    ...profileFields,
    email: z.string().trim().toLowerCase().email({ message: 'Enter a valid email address' }),
    password: z.string().min(8, 'Use at least 8 characters').max(72, 'Password is too long'),
    roles,
    organization,
  })
  .superRefine(orgTypeMatchesRoles);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email({ message: 'Enter a valid email address' }),
  password: z.string().min(1, 'Enter your password'),
});

export const profileSchema = z.object({ ...profileFields, organization, roles }).superRefine(orgTypeMatchesRoles);

export const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(8, 'Use at least 8 characters').max(72, 'Password is too long'),
});

export const viewQuerySchema = z.object({ as: role.optional() });

/* ---------- Listings (food batches) ---------- */

export const listingSchema = z
  .object({
    title: z.string().trim().min(4, 'Describe the food in a few words').max(120, 'Keep the title under 120 characters'),
    description: optionalText(1000),
    category: enumOf(FOOD_CATEGORIES, 'Choose a category'),
    dietType: enumOf(DIET_TYPES, 'Choose a diet type'),
    weightKg: kg('the weight in kg'),
    storage: enumOf(STORAGE_TYPES, 'Choose how it is stored').default('room_temp'),
    allergens: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
    preparedAt: optionalDate,
    expiresAt: date('Enter the best-before time'),
    pickupStart: date('Enter when pickup can start'),
    pickupEnd: date('Enter when pickup must end'),
    pickup: z.object({
      address: requiredText('Pickup address', 240),
      area: optionalText(80),
      city: requiredText('City', 60),
      instructions: optionalText(300),
      contactPhone: phone,
      location: point,
    }),
  })
  .superRefine((v, ctx) => {
    const now = Date.now();
    const issue = (path, message) => ctx.addIssue({ code: 'custom', path, message });
    if (v.expiresAt.getTime() <= now) issue(['expiresAt'], 'Best-before time must be in the future');
    if (v.pickupEnd <= v.pickupStart) issue(['pickupEnd'], 'Pickup must end after it starts');
    else if (v.pickupEnd.getTime() <= now) issue(['pickupEnd'], 'This pickup window has already ended');
    if (v.pickupEnd > v.expiresAt) issue(['pickupEnd'], 'Pickup must end before the best-before time');
    if (v.preparedAt && v.preparedAt.getTime() > now + 60_000) issue(['preparedAt'], 'Preparation time cannot be in the future');
  });

export const browseQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  city: z.string().trim().max(60).optional(),
  category: csvOf(optionValues(FOOD_CATEGORIES)),
  diet: csvOf(optionValues(DIET_TYPES)),
  group: z.enum(optionValues(FEED_GROUPS)).optional().catch(undefined),
  urgent: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  within: z.coerce.number().int().positive().max(168).optional(),
  sort: z.enum(['expiring', 'newest', 'weight']).catch('expiring').default('expiring'),
  page,
  limit: limit(100, 30),
});

export const myListingsQuerySchema = z.object({
  status: csvOf(['open', 'reserved', 'completed', 'expired', 'withdrawn']),
  page,
  limit: limit(100, 50),
});

export const reasonSchema = z.object({ reason: optionalText(300) });

/* ---------- Reservations (claims), dispatch ---------- */

export const reservationSchema = z.object({
  weightKg: kg('how many kg you need'),
  pickupEta: date('Choose when you will pick up'),
  note: optionalText(500),
  courierId: objectId('Choose a van or volunteer').optional().or(z.literal('').transform(() => undefined)),
});

export const acceptSchema = z.object({ weightKg: kg('the kg to accept').optional() });

export const collectSchema = z.object({
  code: z.string().trim().regex(/^\d{4}$/, { message: 'Enter the 4-digit pickup code' }),
});

export const assignSchema = z.object({ courierId: objectId('Choose a van or volunteer') });

export const temperatureSchema = z.object({
  celsius: z.coerce
    .number({ message: 'Enter the temperature in °C' })
    .min(-40, 'Check the reading: below -40°C')
    .max(120, 'Check the reading: above 120°C')
    .transform((n) => Math.round(n * 10) / 10),
});

export const reservationsQuerySchema = z.object({
  status: csvOf(Object.values(RESERVATION_STATUS)),
  as: role.optional(),
  page,
  limit: limit(100, 50),
});

export const courierSchema = z.object({
  name: requiredText('Name', 80),
  kind: enumOf(COURIER_KINDS, 'Choose a vehicle type'),
  vehicle: optionalText(80),
  phone,
  capacityKg: z.coerce.number({ message: 'Enter the capacity in kg' }).int('Use whole kg').min(1).max(5000),
});

export const courierUpdateSchema = z.object({ onDuty: z.boolean() });

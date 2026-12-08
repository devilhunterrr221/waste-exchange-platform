import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { ROLES } from '../constants.js';
import * as auth from '../controllers/auth.controller.js';
import * as dashboard from '../controllers/dashboard.controller.js';
import * as fleet from '../controllers/fleet.controller.js';
import * as listings from '../controllers/listings.controller.js';
import * as reservations from '../controllers/reservations.controller.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  acceptSchema,
  assignSchema,
  browseQuerySchema,
  collectSchema,
  courierSchema,
  courierUpdateSchema,
  listingSchema,
  loginSchema,
  myListingsQuerySchema,
  passwordSchema,
  profileSchema,
  reasonSchema,
  registerSchema,
  reservationSchema,
  reservationsQuerySchema,
  temperatureSchema,
  viewQuerySchema,
} from '../validators.js';

const donorOnly = [requireAuth, requireRole(ROLES.DONOR)];
const ngoOnly = [requireAuth, requireRole(ROLES.RECEIVER)];

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
});

export const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true }));
router.get('/stats', dashboard.publicStats);

// Auth & profile
router.post('/auth/register', authLimiter, validate(registerSchema), auth.register);
router.post('/auth/login', authLimiter, validate(loginSchema), auth.login);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', optionalAuth, auth.me); // { user: null } for guests
router.put('/auth/me', requireAuth, validate(profileSchema), auth.updateProfile);
router.post('/auth/password', requireAuth, validate(passwordSchema), auth.changePassword);

// Food batches
router.get('/listings', optionalAuth, validate(browseQuerySchema, 'query'), listings.browse);
router.get('/listings/mine', donorOnly, validate(myListingsQuerySchema, 'query'), listings.listMine);
router.get('/listings/:id', optionalAuth, listings.getOne);
router.post('/listings', donorOnly, validate(listingSchema), listings.create);
router.put('/listings/:id', donorOnly, validate(listingSchema), listings.update);
router.post('/listings/:id/withdraw', donorOnly, validate(reasonSchema), listings.withdraw);
router.post('/listings/:id/reservations', ngoOnly, validate(reservationSchema), reservations.create);

// Claims, pickups and dispatch
router.get('/reservations', requireAuth, validate(reservationsQuerySchema, 'query'), reservations.list);
router.get('/reservations/:id', requireAuth, reservations.getOne);
router.post('/reservations/:id/accept', donorOnly, validate(acceptSchema), reservations.accept);
router.post('/reservations/:id/decline', donorOnly, validate(reasonSchema), reservations.decline);
router.post('/reservations/:id/collect', donorOnly, validate(collectSchema), reservations.collect);
router.post('/reservations/:id/cancel', requireAuth, validate(reasonSchema), reservations.cancel);
router.post('/reservations/:id/assign', ngoOnly, validate(assignSchema), reservations.assign);
router.post('/reservations/:id/temperature', ngoOnly, validate(temperatureSchema), reservations.temperature);
router.post('/reservations/:id/deliver', ngoOnly, reservations.deliver);

// NGO fleet (vans, two-wheelers, volunteer drivers)
router.get('/fleet', ngoOnly, fleet.list);
router.post('/fleet', ngoOnly, validate(courierSchema), fleet.create);
router.patch('/fleet/:id', ngoOnly, validate(courierUpdateSchema), fleet.update);

// Operations console for the chosen view (?as=donor|receiver)
router.get('/dashboard', requireAuth, validate(viewQuerySchema, 'query'), dashboard.overview);

import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export const SESSION_COOKIE = 'sp_session';

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProduction,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
};

export const signSession = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

async function resolveUser(req) {
  const header = req.get('authorization');
  const token = req.cookies?.[SESSION_COOKIE] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return null;
  try {
    const { sub } = jwt.verify(token, env.jwtSecret);
    return await User.findById(sub);
  } catch {
    return null;
  }
}

/** Attaches req.user when a valid session exists; never rejects. */
export async function optionalAuth(req, _res, next) {
  req.user = await resolveUser(req);
  next();
}

export async function requireAuth(req, _res, next) {
  req.user = await resolveUser(req);
  if (!req.user) return next(ApiError.unauthorized());
  next();
}

export const requireRole = (role) => (req, _res, next) => {
  if (req.user?.role !== role) {
    return next(ApiError.forbidden(`Only ${role} accounts can do this`));
  }
  next();
};

import { ORG_TYPES, optionValues } from '../constants.js';
import { SESSION_COOKIE, sessionCookieOptions, signSession } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const startSession = (res, user) => res.cookie(SESSION_COOKIE, signSession(user), sessionCookieOptions);

export async function register(req, res) {
  const { password, ...profile } = req.body;
  if (await User.exists({ email: profile.email })) {
    throw ApiError.conflict('An account with this email already exists');
  }
  const user = await User.create({ ...profile, passwordHash: await User.hashPassword(password) });
  startSession(res, user);
  res.status(201).json({ user });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await user.verifyPassword(password))) {
    throw ApiError.unauthorized('Email or password is incorrect');
  }
  startSession(res, user);
  res.json({ user });
}

export function logout(_req, res) {
  const { maxAge: _maxAge, ...options } = sessionCookieOptions;
  res.clearCookie(SESSION_COOKIE, options);
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: req.user ?? null });
}

export async function updateProfile(req, res) {
  if (!optionValues(ORG_TYPES[req.user.role]).includes(req.body.organization.type)) {
    throw ApiError.badRequest('Please correct the highlighted fields', { 'organization.type': 'Choose an organization type' });
  }
  req.user.set(req.body);
  await req.user.save();
  res.json({ user: req.user });
}

export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.verifyPassword(req.body.currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect', { currentPassword: 'Current password is incorrect' });
  }
  user.passwordHash = await User.hashPassword(req.body.newPassword);
  await user.save();
  res.status(204).end();
}

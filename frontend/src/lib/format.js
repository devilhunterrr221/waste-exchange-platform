import { mealsFromKg } from './constants.js';

const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const LOCALE = 'en-IN';

const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit', hour12: true });
const dateFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
const longDateFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const formatTime = (value) =>
  timeFmt.format(new Date(value)).replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toLowerCase()}`);

export function formatDay(value, now = Date.now()) {
  const diff = Math.round((startOfDay(new Date(value)) - startOfDay(new Date(now))) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return dateFmt.format(new Date(value));
}

export const formatLongDate = (value = Date.now()) => longDateFmt.format(new Date(value));

export const formatDayTime = (value, now) => `${formatDay(value, now)}, ${formatTime(value)}`;

export function formatWindow(start, end, now) {
  const sameDay = startOfDay(new Date(start)) === startOfDay(new Date(end));
  return sameDay
    ? `${formatDay(start, now)}, ${formatTime(start)} – ${formatTime(end)}`
    : `${formatDayTime(start, now)} – ${formatDayTime(end, now)}`;
}

/** "1h 14m", "45m", "2d 3h" - compact for dense rows. */
export function formatCountdown(ms) {
  if (ms <= 0) return '0m';
  if (ms < HOUR) return `${Math.max(1, Math.floor(ms / MINUTE))}m`;
  if (ms < DAY) {
    const h = Math.floor(ms / HOUR);
    const m = Math.floor((ms % HOUR) / MINUTE);
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(ms / DAY);
  const h = Math.floor((ms % DAY) / HOUR);
  return h ? `${d}d ${h}h` : `${d}d`;
}

export function formatRelative(value, now = Date.now()) {
  const diff = now - new Date(value).getTime();
  if (diff < MINUTE) return 'just now';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} min ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} h ago`;
  return formatDayTime(value, now);
}

/** 12 -> "12 kg", 12.5 -> "12.5 kg". */
export const formatKg = (kg) => `${Number(kg ?? 0).toLocaleString(LOCALE, { maximumFractionDigits: 1 })} kg`;

export const formatMeals = (kg) => {
  const n = mealsFromKg(kg);
  return `${n.toLocaleString(LOCALE)} meal${n === 1 ? '' : 's'}`;
};

/**
 * Expiry pressure, shared by the feed bars, countdowns and map pins:
 * critical (< 1 h) terracotta, urgent (< 2 h) burnt amber, then normal.
 */
export function urgencyOf(msLeft) {
  if (msLeft <= 0) return 'expired';
  if (msLeft < HOUR) return 'critical';
  if (msLeft < 2 * HOUR) return 'urgent';
  return 'normal';
}

/* <input type="datetime-local"> works in local time without a timezone suffix. */
const pad = (n) => String(n).padStart(2, '0');

export function toInputValue(value) {
  if (!value) return '';
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fromInputValue = (value) => (value ? new Date(value).toISOString() : null);

export const roundUpToQuarterHour = (ms = Date.now()) => new Date(Math.ceil(ms / (15 * MINUTE)) * 15 * MINUTE);

/** Pickup time choices every 15 minutes within a window, starting from now. */
export function pickupSlots(start, end, now = Date.now()) {
  const slots = [];
  const first = roundUpToQuarterHour(Math.max(new Date(start).getTime(), now)).getTime();
  for (let t = first; t <= new Date(end).getTime(); t += 15 * MINUTE) slots.push(new Date(t));
  return slots;
}

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter((w) => /[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

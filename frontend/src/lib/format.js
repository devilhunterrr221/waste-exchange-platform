import { UNITS } from './constants.js';

const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const LOCALE = 'en-IN';

const timeFmt = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit', hour12: true });
const dateFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
const longDateFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const formatTime = (value) => timeFmt.format(new Date(value)).replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toLowerCase()}`);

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

export function formatDuration(ms) {
  if (ms < MINUTE) return 'under a minute';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min`;
  if (ms < DAY) {
    const h = Math.floor(ms / HOUR);
    const m = Math.floor((ms % HOUR) / MINUTE);
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  const d = Math.floor(ms / DAY);
  return `${d} day${d > 1 ? 's' : ''}`;
}

export function formatRelative(value, now = Date.now()) {
  const diff = now - new Date(value).getTime();
  if (diff < MINUTE) return 'just now';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} min ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} h ago`;
  return formatDayTime(value, now);
}

const SINGULAR = { servings: 'serving', packets: 'packet', trays: 'tray', boxes: 'box', litres: 'litre' };

export function formatUnit(unit, amount) {
  const label = UNITS.find((u) => u.value === unit)?.label ?? unit;
  return amount === 1 ? (SINGULAR[unit] ?? label) : label;
}

export const formatQuantity = (amount, unit) => `${Number(amount).toLocaleString(LOCALE)} ${formatUnit(unit, amount)}`;

/** Urgency bands for pickup deadlines, so countdowns are coloured the same everywhere. */
export function urgencyOf(ms) {
  if (ms <= 0) return 'closed';
  if (ms < HOUR) return 'critical';
  if (ms < 3 * HOUR) return 'soon';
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

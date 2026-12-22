/** Wall-clock helpers. Dates are "YYYY-MM-DD", times "HH:MM" (or "HH:MM:SS"). */

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export function toMin(t: string): number {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
}

export function fromMin(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function trimTime(t: string): string {
  return t.slice(0, 5);
}

/** Days since epoch for a date string (UTC math, no timezone surprises). */
export function dayIndex(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function dateFromIndex(idx: number): string {
  return new Date(idx * 86400000).toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  return dateFromIndex(dayIndex(date) + n);
}

export function dayOfWeek(date: string): number {
  return new Date(dayIndex(date) * 86400000).getUTCDay();
}

export function isValidDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Absolute minutes since epoch for a local date + minutes-of-day. */
export function absMinutes(date: string, min: number): number {
  return dayIndex(date) * 1440 + min;
}

/** Parse "YYYY-MM-DD HH:MM[:SS]" or ISO "YYYY-MM-DDTHH:MM" into absolute minutes. */
export function parseLocalDateTime(s: string): number {
  const [d, t = "00:00"] = s.replace("T", " ").split(" ");
  return absMinutes(d, toMin(t));
}

/** Current local date and minute-of-day in the given IANA timezone. */
export function shopNow(timeZone: string, at: Date = new Date()): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function formatTime12(t: string): string {
  const min = toMin(t);
  const h24 = Math.floor(min / 60);
  const m = min % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatDateLong(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(dayIndex(date) * 86400000));
}

export function formatDateShort(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(dayIndex(date) * 86400000));
}

export function formatPrice(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

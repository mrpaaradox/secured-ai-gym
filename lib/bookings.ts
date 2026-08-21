// Shared booking domain constants + date helpers.
// Safe to import from both client and server (no server-only deps).

/** Max simultaneous bookings allowed per hour slot (the "capacity"). */
export const SLOT_CAPACITY = 1;

/** "Allowed" advance-booking window shown in the UI (server does NOT enforce it). */
export const WINDOW_DAYS = 7;

/** Gym opening / closing hours for bookable slots (24h). */
export const OPEN_HOUR = 6; // 06:00
export const CLOSE_HOUR = 12; // last bookable hour is 22:00

/** Local YYYY-MM-DD for a Date. */
export function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Returns a new Date `n` days after `d` (local). */
export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

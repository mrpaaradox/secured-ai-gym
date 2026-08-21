// Client-side helpers shared between the /login and / dashboard pages.
// (Browser-only; imported by client components.)

export type User = { id: number; email: string; role: string; name: string };

export type Booking = {
  id: number;
  user_email: string;
  slot_date: string; // YYYY-MM-DD
  slot_hour: number; // 0-23
  created_at: string;
};

export function getBookings(token: string) {
  return apiFetch(token, '/api/bookings');
}

/** Slot occupancy for ALL users, aggregated — no emails/IDs, just counts. */
export function getAvailability(token: string) {
  return apiFetch(token, '/api/bookings/availability');
}

export function createBooking(token: string, slot_date: string, slot_hour: number) {
  return apiFetch(token, '/api/bookings', {
    method: 'POST',
    body: { slot_date, slot_hour },
  });
}

export function deleteBooking(token: string, id: number) {
  return apiFetch(token, `/api/bookings/${id}`, { method: 'DELETE' });
}


export const TOKEN_KEY = 'gym_demo_token';
export const USER_KEY = 'gym_demo_user';

export function getSession(): { token: string; user: User } | null {
  if (typeof window === 'undefined') return null;
  const t = window.localStorage.getItem(TOKEN_KEY);
  const u = window.localStorage.getItem(USER_KEY);
  if (!t || !u) return null;
  try {
    return { token: t, user: JSON.parse(u) as User };
  } catch {
    return null;
  }
}

export function setSession(token: string, user: User): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Thin fetch wrapper. Throws ApiError (with `.status`) on non-2xx so callers
 * can react to 401 (session expired) vs other errors.
 */
export async function apiFetch(
  token: string | null,
  path: string,
  opts: { method?: string; body?: unknown } = {}
): Promise<any> {
  const headers: Record<string, string> = {};
  if (opts.body) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(path, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    // Live data: never let the browser reuse a cached API response.
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.error || res.statusText);
  }
  return data;
}

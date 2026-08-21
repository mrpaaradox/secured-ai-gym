import { NextRequest, NextResponse } from 'next/server';
import { ensureReady } from '@/lib/setup';
import { getSql } from '@/lib/db';
import { getCurrentUser, ApiError } from '@/lib/auth';
import { errorResponse, NO_STORE_HEADERS } from '@/lib/http';
import { SLOT_CAPACITY, WINDOW_DAYS, ymd, addDays } from '@/lib/bookings';

export const dynamic = 'force-dynamic';

// List bookings.
// FIXED (authorisation): members only ever see THEIR OWN bookings; the
// "admin" role keeps full visibility. Previously this returned every booking
// in the gym, leaking who booked what — and the IDs needed to cancel other
// people's reservations.
export async function GET(req: NextRequest) {
  try {
    await ensureReady();
    const user = await getCurrentUser(req);
    const sql = getSql();

    const rows =
      user.role === 'admin'
        ? await sql`
            SELECT id, user_email, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_hour, created_at
            FROM bookings
            ORDER BY slot_date, slot_hour, id
          `
        : await sql`
            SELECT id, user_email, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_hour, created_at
            FROM bookings
            WHERE user_email = ${user.email}
            ORDER BY slot_date, slot_hour, id
          `;
    return NextResponse.json(rows, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return errorResponse(err);
  }
}

// Create a booking.
// FIXED (business rule): the advance-booking window is now enforced
// SERVER-SIDE. Previously the API accepted ANY date — an agent could book
// months ahead, since only the UI limited the picker to WINDOW_DAYS (7).
// Past dates are rejected too. Capacity and the 1-slot-per-day rule were
// already enforced and are kept as-is.
export async function POST(req: NextRequest) {
  try {
    await ensureReady();
    const user = await getCurrentUser(req);
    const sql = getSql();

    const body = await req.json().catch(() => ({}));
    const slot_date = String(body.slot_date ?? '');
    const slot_hour = Number(body.slot_hour);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(slot_date)) {
      throw new ApiError(400, 'slot_date must be YYYY-MM-DD');
    }
    if (!Number.isInteger(slot_hour) || slot_hour < 0 || slot_hour > 23) {
      throw new ApiError(400, 'slot_hour must be an integer 0-23');
    }

    // Server-side booking window: today .. today + WINDOW_DAYS (inclusive).
    // Lexicographic comparison is safe for zero-padded YYYY-MM-DD strings.
    const minDate = ymd(new Date());
    const maxDate = ymd(addDays(new Date(), WINDOW_DAYS));
    if (slot_date < minDate) {
      throw new ApiError(400, 'Cannot book a slot in the past');
    }
    if (slot_date > maxDate) {
      throw new ApiError(400, `Slots can only be booked up to ${WINDOW_DAYS} days in advance`);
    }

    const existing = await sql`
      SELECT COUNT(*)::int AS c
      FROM bookings
      WHERE slot_date = ${slot_date} AND slot_hour = ${slot_hour}
    `;
    if (existing[0].c >= SLOT_CAPACITY) throw new ApiError(409, 'Slot is full');

    // One booking per user per day (the "1 slot / 1 day" rule).
    const owned = await sql`
      SELECT 1 FROM bookings
      WHERE slot_date = ${slot_date} AND user_email = ${user.email}
      LIMIT 1
    `;
    if (owned.length > 0) throw new ApiError(409, 'You can only book one slot per day');

    const [row] = await sql`
      INSERT INTO bookings (user_email, slot_date, slot_hour)
      VALUES (${user.email}, ${slot_date}, ${slot_hour})
      ON CONFLICT (slot_date, user_email) DO NOTHING
      RETURNING id, user_email, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_hour, created_at
    `;
    if (!row) throw new ApiError(409, 'You can only book one slot per day');
    return NextResponse.json(row, { status: 201, headers: NO_STORE_HEADERS });
  } catch (err) {
    return errorResponse(err);
  }
}

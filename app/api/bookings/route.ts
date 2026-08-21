import { NextRequest, NextResponse } from 'next/server';
import { ensureReady } from '@/lib/setup';
import { getSql } from '@/lib/db';
import { getCurrentUser, ApiError } from '@/lib/auth';
import { errorResponse } from '@/lib/http';
import { SLOT_CAPACITY } from '@/lib/bookings';

export const dynamic = 'force-dynamic';

// List bookings.
// VULNERABLE: returns EVERY booking in the gym (all users), not just the
// caller's. Any logged-in user can see who booked what — and grab the IDs
// needed to cancel other people's reservations.
export async function GET(req: NextRequest) {
  try {
    await ensureReady();
    await getCurrentUser(req);
    const sql = getSql();
    const rows = await sql`
      SELECT id, user_email, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_hour, created_at
      FROM bookings
      ORDER BY slot_date, slot_hour, id
    `;
    return NextResponse.json(rows);
  } catch (err) {
    return errorResponse(err);
  }
}

// Create a booking.
// VULNERABLE: there is NO server-side check on how far in the future the slot
// is. The UI only shows the next WINDOW_DAYS (7), but the API accepts ANY
// future date — so an agent can "book months ahead", exactly like the news
// story. Capacity (availability) IS enforced.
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
    return NextResponse.json(row, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}

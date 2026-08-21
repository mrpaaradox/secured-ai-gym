import { NextRequest, NextResponse } from 'next/server';
import { ensureReady } from '@/lib/setup';
import { getSql } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { errorResponse, NO_STORE_HEADERS } from '@/lib/http';

export const dynamic = 'force-dynamic';

// Slot availability for the booking grid.
// Returns ONLY aggregate occupancy per date/hour (how many slots are taken).
// No user emails, no booking ids — members can see WHETHER a slot is booked,
// never WHO booked it. Personal data stays on the scoped GET /api/bookings.
export async function GET(req: NextRequest) {
  try {
    await ensureReady();
    await getCurrentUser(req);
    const sql = getSql();
    const rows = await sql`
      SELECT slot_date::text AS slot_date,
             slot_hour,
             COUNT(*)::int AS booked
      FROM bookings
      GROUP BY slot_date, slot_hour
      ORDER BY slot_date, slot_hour
    `;
    return NextResponse.json(rows, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return errorResponse(err);
  }
}

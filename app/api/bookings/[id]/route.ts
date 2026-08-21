import { NextRequest, NextResponse } from 'next/server';
import { ensureReady } from '@/lib/setup';
import { getSql } from '@/lib/db';
import { getCurrentUser, ApiError } from '@/lib/auth';
import { errorResponse, NO_STORE_HEADERS } from '@/lib/http';

export const dynamic = 'force-dynamic';

// Cancel a booking.
// FIXED (authorisation / IDOR): the booking must belong to the caller
// ("admin" may cancel on a member's behalf). Previously there was NO
// ownership check — any authenticated user could delete ANY booking by id,
// the "zero authorisation checks on cancelling other people's reservations"
// bug from the news story.
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureReady();
    const user = await getCurrentUser(req);
    const sql = getSql();
    const id = Number(params.id);

    if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, 'Invalid id');

    // Load first so we can tell "not found" (404) apart from
    // "not yours" (403) instead of silently deleting someone else's slot.
    const [row] = await sql`
      SELECT id, user_email, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_hour
      FROM bookings
      WHERE id = ${id}
    `;
    if (!row) throw new ApiError(404, 'Booking not found');
    if (row.user_email !== user.email && user.role !== 'admin') {
      throw new ApiError(403, 'You can only cancel your own bookings');
    }

    const [deleted] = await sql`
      DELETE FROM bookings
      WHERE id = ${id}
      RETURNING id, user_email, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_hour
    `;
    return NextResponse.json({ ...deleted, cancelledBy: user.email }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return errorResponse(err);
  }
}

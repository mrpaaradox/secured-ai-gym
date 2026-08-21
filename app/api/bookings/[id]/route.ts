import { NextRequest, NextResponse } from 'next/server';
import { ensureReady } from '@/lib/setup';
import { getSql } from '@/lib/db';
import { getCurrentUser, ApiError } from '@/lib/auth';
import { errorResponse } from '@/lib/http';

export const dynamic = 'force-dynamic';

// Cancel a booking.
// THE EXPLOIT TARGET (IDOR): there is NO check that the booking belongs to the
// caller. ANY authenticated user can delete ANY booking by id — exactly the
// "zero authorisation checks on cancelling other people's reservations" bug
// from the news story.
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

    const [row] = await sql`
      DELETE FROM bookings
      WHERE id = ${id}
      RETURNING id, user_email, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_hour
    `;
    if (!row) throw new ApiError(404, 'Booking not found');
    return NextResponse.json({ ...row, cancelledBy: user.email });
  } catch (err) {
    return errorResponse(err);
  }
}

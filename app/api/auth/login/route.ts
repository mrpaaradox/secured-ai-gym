import { NextRequest, NextResponse } from 'next/server';
import { ensureReady } from '@/lib/setup';
import { getSql } from '@/lib/db';
import { verifyPassword, signToken, ApiError } from '@/lib/auth';
import { errorResponse } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    await ensureReady();
    const sql = getSql();

    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!email || !password) {
      throw new ApiError(400, 'email and password are required');
    }

    const [row] = await sql`SELECT * FROM users WHERE email = ${email}`;
    if (!row) throw new ApiError(401, 'Invalid credentials');

    const ok = await verifyPassword(password, row.password);
    if (!ok) throw new ApiError(401, 'Invalid credentials');

    const u = row as unknown as { id: number; email: string; name: string; role: string };
    const token = signToken(u);
    return NextResponse.json({
      token,
      user: { id: u.id, email: u.email, name: u.name, role: u.role },
    });
  } catch (err) {
    return errorResponse(err);
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { ensureReady } from '@/lib/setup';
import { getSql } from '@/lib/db';
import { hashPassword, signToken, ApiError } from '@/lib/auth';
import { errorResponse } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    await ensureReady();
    const sql = getSql();

    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const name = String(body.name ?? '') || email.split('@')[0];

    if (!email || !password) {
      throw new ApiError(400, 'email and password are required');
    }

    const existing = await sql`SELECT id FROM users WHERE email = ${email}`;
    if (existing.length > 0) {
      throw new ApiError(409, 'A user with that email already exists');
    }

    // NOTE: self-registration always creates a low-privilege "member" account.
    const hash = await hashPassword(password);
    const [row] = await sql`
      INSERT INTO users (email, password, name, role)
      VALUES (${email}, ${hash}, ${name}, 'member')
      RETURNING id, email, name, role
    `;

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

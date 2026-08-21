import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import type { NextRequest } from 'next/server';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const TOKEN_TTL = '7d';

export interface JwtUser {
  sub: number;
  email: string;
  role: string;
  name: string;
}

export function signToken(user: {
  id: number;
  email: string;
  role: string;
  name: string;
}): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

export function verifyToken(token: string): JwtUser {
  return jwt.verify(token, JWT_SECRET) as unknown as JwtUser;
}

export const hashPassword = (plain: string) => bcrypt.hash(plain, 10);
export const verifyPassword = (plain: string, hash: string) =>
  bcrypt.compare(plain, hash);

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Authentication: is there a valid (logged-in) user? Throws 401 if not. */
export async function getCurrentUser(req: NextRequest): Promise<JwtUser> {
  const header = req.headers.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Not authenticated');
  }
  try {
    return verifyToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }
}

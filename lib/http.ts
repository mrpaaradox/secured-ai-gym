import { NextResponse } from 'next/server';
import { ApiError } from './auth';

/**
 * Live-data guard: API responses must never be cached by the browser or a
 * CDN. Vercel otherwise serves route handlers with
 * `cache-control: public, max-age=0, must-revalidate`, which lets polling
 * clients reuse stale responses (and would leak one user's scoped data to
 * another via shared caches).
 */
export const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

/** Central error handler for API route handlers. */
export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: err.message },
      { status: err.status, headers: NO_STORE_HEADERS }
    );
  }
  console.error('[api] unhandled error:', err);
  return NextResponse.json(
    { error: 'Internal server error' },
    { status: 500, headers: NO_STORE_HEADERS }
  );
}

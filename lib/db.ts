import postgres from 'postgres';

/**
 * Lazily-created Postgres client backed by Neon.
 *
 * We create the client on first use (not at import time) so that `next build`
 * — which imports route modules to collect types — does not fail in
 * environments where DATABASE_URL is not yet set.
 */
let _sql: ReturnType<typeof postgres> | null = null;

export function getSql(): ReturnType<typeof postgres> {
  if (!_sql) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not set. Add it to your .env (see .env.example).');
    }
    _sql = postgres(connectionString, { max: 10 });
  }
  return _sql;
}

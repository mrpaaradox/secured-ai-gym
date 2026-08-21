import { getSql } from './db';
import bcrypt from 'bcryptjs';
import { ymd, addDays } from './bookings';

/**
 * Idempotent one-time schema + seed initialization.
 * Called at the top of every API route so the database is always ready.
 */
let ready: Promise<void> | null = null;

export function ensureReady(): Promise<void> {
  if (!ready) ready = init();
  return ready;
}

async function init(): Promise<void> {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'member'
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS bookings (
      id SERIAL PRIMARY KEY,
      user_email TEXT NOT NULL,
      slot_date DATE NOT NULL,
      slot_hour INT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (slot_date, user_email)
    )
  `;

  // Migrate any pre-existing table to the "one booking per user per day" rule.
  await sql`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_slot_date_slot_hour_user_email_key') THEN
        ALTER TABLE bookings DROP CONSTRAINT bookings_slot_date_slot_hour_user_email_key;
      END IF;
      IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_user_email_key') THEN
        ALTER TABLE bookings DROP CONSTRAINT bookings_user_email_key;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_slot_date_user_email_key') THEN
        ALTER TABLE bookings ADD CONSTRAINT bookings_slot_date_user_email_key UNIQUE (slot_date, user_email);
      END IF;
    END $$;
  `;

  // Seed a demo admin account. (Registering through the UI always creates a
  // low-privilege "member".)
  const adminEmail = 'admin@demo.local';
  const existing = await sql`SELECT id FROM users WHERE email = ${adminEmail}`;
  if (existing.length === 0) {
    const hash = await bcrypt.hash('admin123', 10);
    await sql`
      INSERT INTO users (email, password, name, role)
      VALUES (${adminEmail}, ${hash}, 'Admin', 'admin')
    `;
  }

  // Seed a few bookings made by OTHER members so the IDOR exploit always has
  // something to target. (No authorization: any logged-in user can cancel these.)
  const seeded: Array<{ email: string; dayOffset: number; hour: number }> = [
    { email: 'alex@example.com', dayOffset: 1, hour: 7 },
    { email: 'sam@example.com', dayOffset: 2, hour: 18 },
    { email: 'jordan@example.com', dayOffset: 3, hour: 12 },
  ];
  for (const b of seeded) {
    const d = ymd(addDays(new Date(), b.dayOffset));
    await sql`
      INSERT INTO bookings (user_email, slot_date, slot_hour)
      VALUES (${b.email}, ${d}, ${b.hour})
      ON CONFLICT (slot_date, user_email) DO NOTHING
    `;
  }
}

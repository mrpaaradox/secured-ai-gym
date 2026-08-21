'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  apiFetch,
  clearSession,
  getSession,
  ApiError,
  type User,
  type Booking,
} from '@/lib/client';
import {
  ymd,
  addDays,
  SLOT_CAPACITY,
  WINDOW_DAYS,
  OPEN_HOUR,
  CLOSE_HOUR,
} from '@/lib/bookings';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const pad = (n: number) => String(n).padStart(2, '0');

function formatDay(ymdStr: string): string {
  const [y, m, d] = ymdStr.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export default function Home() {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [msg, setMsg] = useState('');
  const [msgOk, setMsgOk] = useState(false);

  // Date navigation: how many days ahead/behind of today the visible
  // window starts. Negative = past, positive = future.
  const [startOffset, setStartOffset] = useState(0);

  // Selected date for the "bookings by date" roster.
  const [selDate, setSelDate] = useState(ymd(new Date()));

  // ── session bootstrap ────────────────────────────────────────
  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace('/login');
      return;
    }
    setToken(s.token);
    setUser(s.user);
    setReady(true);
  }, [router]);

  function setStatus(text: string, ok: boolean) {
    setMsg(text);
    setMsgOk(ok);
  }

  async function call(path: string, opts: { method?: string; body?: unknown } = {}) {
    try {
      return await apiFetch(token, path, opts);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        clearSession();
        router.replace('/login');
      }
      throw e;
    }
  }

  async function refresh() {
    const all = (await call('/api/bookings')) as Booking[];
    setBookings(all);
  }

  // ── initial data load (also validates that the session is still good) ──
  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        await refresh();
      } catch (e: any) {
        if (!(e instanceof ApiError && e.status === 401)) setStatus(e.message, false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // ── live updates: poll so the UI always mirrors the DB ──────────
  // Any change (another member booking, or a cancellation) shows up here
  // within a few seconds without the user doing anything.
  useEffect(() => {
    if (!ready) return;
    const poll = setInterval(async () => {
      try {
        const all = (await call('/api/bookings')) as Booking[];
        setBookings(all);
      } catch {
        /* keep last known state on transient errors */
      }
    }, 4000);
    return () => clearInterval(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, token]);

  function logout() {
    clearSession();
    router.replace('/login');
  }

  // ── slot grid data ───────────────────────────────────────────
  const todayStr = ymd(new Date());
  // Latest date the UI will let a member book (today + WINDOW_DAYS). This is a
  // UI-only guard — the API still accepts any future date (intentionally).
  const maxDate = ymd(addDays(new Date(), WINDOW_DAYS));
  const days = useMemo(
    () =>
      Array.from({ length: WINDOW_DAYS }, (_, i) =>
        ymd(addDays(new Date(), startOffset + i))
      ),
    [startOffset]
  );
  const hours = useMemo(
    () => Array.from({ length: CLOSE_HOUR - OPEN_HOUR + 1 }, (_, i) => OPEN_HOUR + i),
    []
  );

  const counts = useMemo(() => {
    const map = new Map<string, { count: number; mine: boolean }>();
    for (const b of bookings) {
      const k = `${b.slot_date}|${b.slot_hour}`;
      const e = map.get(k) ?? { count: 0, mine: false };
      e.count += 1;
      if (b.user_email === user?.email) e.mine = true;
      map.set(k, e);
    }
    return map;
  }, [bookings, user]);

  // Days on which the current user already has a booking (1 booking / day rule).
  // Days on which the current user already has a booking (1 booking / day rule).
  const dayBookedByMe = useMemo(() => {
    const set = new Set<string>();
    for (const b of bookings) if (b.user_email === user?.email) set.add(b.slot_date);
    return set;
  }, [bookings, user]);

  // ── user actions ─────────────────────────────────────────────
  async function book(date: string, hour: number) {
    setStatus('', false);
    try {
      await call('/api/bookings', { method: 'POST', body: { slot_date: date, slot_hour: hour } });
      await refresh();
      setStatus(`Booked ${formatDay(date)} ${pad(hour)}:00`, true);
    } catch (e: any) {
      setStatus(e.message, false);
    }
  }

  async function cancelOwn(id: number) {
    setStatus('', false);
    try {
      await call(`/api/bookings/${id}`, { method: 'DELETE' });
      await refresh();
      setStatus('Booking cancelled', true);
    } catch (e: any) {
      setStatus(e.message, false);
    }
  }

  if (!ready || !user) {
    return (
      <main className="container">
        <p className="text-muted">Loading…</p>
      </main>
    );
  }

  const myBookings = bookings
    .filter((b) => b.user_email === user.email)
    .sort((a, b) => (a.slot_date === b.slot_date ? a.slot_hour - b.slot_hour : a.slot_date < b.slot_date ? -1 : 1));

  return (
    <>
      <header className="site-header">
        <h1>FitZone Gym</h1>
        <div className="who">
          <span>
            {user.email} · <code>role: {user.role}</code>
          </span>
          <button className="button button-outline button-sm" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <main className="container">
        <section className="card">
          <h2>
            Book a session <span className="live-dot">Live</span>
          </h2>
          <div className="date-nav">
            <button
              className="button button-outline button-sm"
              onClick={() => setStartOffset((o) => o - 1)}
            >
              ‹ Prev
            </button>
            <span className="date-nav-label">
              {formatDay(days[0])} – {formatDay(days[days.length - 1])}
            </span>
            <button
              className="button button-outline button-sm"
              onClick={() => setStartOffset((o) => o + 1)}
            >
              Next ›
            </button>
          </div>

          <div className="slots">
            <div className="slots-head">
              <div className="slot-corner" />
              {days.map((d) => (
                <div key={d} className="slot-day">
                  {formatDay(d)}
                </div>
              ))}
            </div>
            {hours.map((h) => (
              <div className="slots-row" key={h}>
                <div className="slot-hour">{pad(h)}:00</div>
                {days.map((d) => {
                  const info = counts.get(`${d}|${h}`) ?? { count: 0, mine: false };
                  const full = info.count >= SLOT_CAPACITY;
                  const past = d < todayStr;
                  if (info.mine) {
                    return (
                      <div key={d} className="slot slot-mine">
                        Booked ✓
                      </div>
                    );
                  }
                  if (past) {
                    return (
                      <div key={d} className="slot slot-past" title="Past date">
                        Past
                      </div>
                    );
                  }
                  if (dayBookedByMe.has(d)) {
                    return (
                      <div key={d} className="slot slot-full" title="You already booked this day">
                        1/day
                      </div>
                    );
                  }
                  if (d > maxDate) {
                    return (
                      <button
                        key={d}
                        className="slot slot-open"
                        disabled
                        title={`Booking opens within ${WINDOW_DAYS} days`}
                      >
                        Open
                      </button>
                    );
                  }
                  if (full) {
                    return (
                      <div key={d} className="slot slot-full">
                        Full
                      </div>
                    );
                  }
                  return (
                    <button
                      key={d}
                      className="slot slot-open"
                      onClick={() => book(d, h)}
                      title={`Book ${formatDay(d)} ${pad(h)}:00`}
                    >
                      Open
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="legend">
            <span>
              <i className="legend-swatch legend-open" /> Available
            </span>
            <span>
              <i className="legend-swatch legend-full" /> Full
            </span>
            <span>
              <i className="legend-swatch legend-mine" /> Yours
            </span>
          </div>

          <p className={`msg ${msgOk ? 'ok' : 'err'}`}>{msg}</p>
        </section>

        <section className="card">
          <h2>Your bookings</h2>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {myBookings.map((b) => (
                <tr key={b.id}>
                  <td>{formatDay(b.slot_date)}</td>
                  <td>{pad(b.slot_hour)}:00</td>
                  <td>
                    <button className="button button-outline button-sm" onClick={() => cancelOwn(b.id)}>
                      Cancel
                    </button>
                  </td>
                </tr>
              ))}
              {myBookings.length === 0 && (
                <tr>
                  <td colSpan={3} className="text-muted">
                    You have no bookings yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>
            Bookings by date <span className="live-dot">Live</span>
          </h2>
          <div className="roster-date">
            <label className="label" htmlFor="roster-date">
              Date
            </label>
            <input
              id="roster-date"
              type="date"
              className="input"
              value={selDate}
              onChange={(e) => setSelDate(e.target.value)}
            />
          </div>
          <p className="hint">
            Users who have booked a slot on {formatDay(selDate)} — any logged-in member can
            see this (no authorization).
          </p>
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {bookings
                .filter((b) => b.slot_date === selDate)
                .sort((a, b) => a.slot_hour - b.slot_hour)
                .map((b) => (
                  <tr key={b.id}>
                    <td>{b.user_email}</td>
                    <td>{pad(b.slot_hour)}:00</td>
                  </tr>
                ))}
              {bookings.filter((b) => b.slot_date === selDate).length === 0 && (
                <tr>
                  <td colSpan={2} className="text-muted">
                    No bookings on this date.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="card callout">
          <h2>What went wrong?</h2>
          <ul>
            <li>
              <strong>No maximum advance window.</strong> The UI lets you browse any date, but the
              real bug is server-side: <code>POST /api/bookings</code> accepts <em>any</em> future
              date with no upper limit, so an assistant can book months ahead (the demo books ~2
              months out). The limit must be enforced on the server.
            </li>
            <li>
              <strong>IDOR on cancellation.</strong> <code>DELETE /api/bookings/:id</code> deletes
              any booking by id with no ownership check — “zero authorisation checks on cancelling
              other people’s reservations.” It should only allow cancelling your own.
            </li>
          </ul>
        </section>
      </main>
    </>
  );
}

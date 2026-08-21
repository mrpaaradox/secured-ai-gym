# FitZone Gym — Broken Access Control Demo

A small **Next.js** app that demonstrates **broken access control**: the app has
**authentication** (JWT login) but **no authorization** checks at all. Any
logged-in user — even a low-privilege `member` — can book a session far outside
the allowed window, or cancel *another* member's booking by id. That's the bug.

> Built for a YouTube short inspired by:
> _"AI assistant hacks gym website in Australian cyber attack"_
> (https://www.abc.net.au/news/2026-08-10/ai-assistant-hacks-gym-website-aus-cyber-attack/107007986)

---

## The vulnerabilities (in one line)

Both booking endpoints only check that you're **logged in** — never **who** you
are or **what's allowed**. So a normal `member` account can do two things it
shouldn't:

```ts
// app/api/bookings/route.ts  — POST
const user = await getCurrentUser(req);          // ✅ are you logged in? (that's all)
// 💥 no check on how far ahead → book months in the future
await sql`INSERT INTO bookings (user_email, slot_date, slot_hour)
          VALUES (${user.email}, ${slot_date}, ${slot_hour})`;

// app/api/bookings/[id]/route.ts  — DELETE
const user = await getCurrentUser(req);          // ✅ are you logged in? (that's all)
// 💥 no ownership check → cancel ANY booking by id (IDOR)
await sql`DELETE FROM bookings WHERE id = ${id}`;
```

---

## Stack

- **Next.js 14** (App Router) — UI + API route handlers in one app
- **PostgreSQL** via the `postgres` client (local Docker, or any Postgres)
- **JWT auth** (`jsonwebtoken`) + password hashing (`bcryptjs`)
- **No authorization** by design (the demo point)
- **shadcn-style** UI (plain CSS, design tokens — no extra deps)

---

## Local setup

```bash
pnpm install
cp .env.example .env        # already points at a local Postgres (see below)
pnpm db:up                  # start Postgres in Docker (optional — see note)
pnpm dev                    # http://localhost:3000
```

### Database (local Postgres)

A `docker-compose.yml` is included. Start it with:

```bash
pnpm db:up                  # docker compose up -d  (user/pass: gym/gym, db: gym_demo)
```

It listens on `localhost:5432` and persists data to a local Docker volume.
The connection string in `.env` is
`postgresql://gym:gym@localhost:5432/gym_demo?sslmode=disable`, which also works
against an **existing native Postgres** on `:5432` with the same credentials
(no Docker needed). If you point it at a pre-existing database owned by another
role, grant that role privileges first:

```sql
GRANT ALL PRIVILEGES ON SCHEMA public TO gym;
GRANT ALL PRIVILEGES ON DATABASE gym_demo TO gym;
```

The schema (`users`, `bookings`) and a seeded admin are created
automatically on the first request.

### Demo accounts

- **Admin** (seeded): `admin@demo.local` / `admin123`
- **Member** (self-register in the UI): any email/password → role `member`

---

## Running the short (the 60-second demo)

1. Open the app → **Register** a normal `member` (or log in as one).
2. Book a slot from the grid → it shows under **"Your bookings"**. ✅
3. Click **"Book a class ~2 months out"** in the 🤖 box → it **succeeds** even
   though the UI only allows the next 7 days. 💥 *(advance-window bypass)*
4. Click **"Cancel a random other member's booking"** → it **succeeds**, removing
   someone else's reservation. 💥 *(IDOR — no ownership check)*

The **"🤖 AI assistant exploit"** box ties it to the news story: it shows the raw
`POST` / `DELETE` request/response an "assistant" would make.

---

## Deploy on Render

1. Push this repo to GitHub and create a new **Web Service** on Render.
2. Render auto-detects Next.js. Use:
   - **Build command:** `pnpm install && pnpm build`
   - **Start command:** `pnpm start`
   - **Health check path:** `/`
3. Add **Environment Variables** (set in Render dashboard, not committed):
   - `DATABASE_URL` — your a managed PostgreSQL (Render's native PG add-on, or Neon)
   - `JWT_SECRET` — a long random string
   - `NODE_ENV=production` (already in `render.yaml`)
4. Deploy. `render.yaml` is included.

### Production database

Render can't reach your local Docker Postgres. Use Render's **PostgreSQL add-on**
(recommended) or **Neon**, and set `DATABASE_URL` to that connection string
(keep `?sslmode=require` for Neon). The app auto-creates its schema + seeds the
admin on first request.

---

## Project structure

```
app/
  layout.tsx              # root layout + metadata
  globals.css             # shadcn-style design tokens
  page.tsx                # protected dashboard (booking grid + AI box)
  login/page.tsx          # /login — login + register
  api/
    auth/login/route.ts        # POST -> issues JWT
    auth/register/route.ts     # POST -> creates a "member", issues JWT
    bookings/route.ts          # GET (all), POST (create)
    bookings/[id]/route.ts     # DELETE any booking by id (IDOR)
lib/
  bookings.ts             # slot constants + date helpers (shared)
  db.ts                   # postgres.js pool (lazy in dev)
  setup.ts                # schema + seed admin + demo bookings (idempotent)
  auth.ts                 # JWT sign/verify, bcrypt, getCurrentUser
  http.ts                 # shared error handler
  client.ts               # browser-side fetch/session helpers
legacy/                   # original Express prototype (kept for reference)
```

---

## Notes / extension ideas

- Tokens are stored in `localStorage` (simple, fine for a demo). If you want a
  **true server-side guard** (redirect at the edge), switch to an httpOnly
  cookie + Next.js middleware — happy to wire that up.

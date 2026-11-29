# Trip planner

A private web app where Tomás and Inês plan trips together: a list of places with photos and
votes, a day-by-day plan on a real street map with walking routes, and a budget in euros.
The first trip is New York, 6 to 13 Feb 2027; every trip is data, so the app works for any
future trip.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind CSS · Supabase (Postgres, Auth,
Storage) · MapLibre GL with OpenFreeMap tiles · walking routes from OSRM (or OpenRouteService)
· hosted on Vercel. Everything runs on free tiers and needs **no map or routing keys**.

---

## What you need

- A free [Supabase](https://supabase.com) account and a free [Vercel](https://vercel.com) account
- A [GitHub](https://github.com) account (Vercel deploys from a Git repository)
- Node.js 20 or newer (22 recommended) on your computer, for the seed and photo scripts
- Optional, for local development and tests: Docker Desktop and the
  [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)

## Deploy in under an hour

### 1. Supabase project (10 min)

1. In Supabase, **New project** (free tier). Pick a region close to you and save the database
   password in your password manager.
2. **Project Settings › API**: copy the **Project URL**, the **anon / public key** and the
   **service_role key**. The service-role key bypasses all security: keep it on your computer only.
3. **Create the tables.** Either:
   - **SQL editor:** open each file in `supabase/migrations/` in name order, paste it, run it; or
   - **CLI:** `supabase login`, `supabase link --project-ref <your-ref>`, `supabase db push`.

### 2. Lock down sign-in (5 min)

In **Authentication**:

1. **Sign In / Providers › Email**: keep the Email provider **enabled** (the app signs in with
   email + password under the hood) but turn **off** "Confirm email".
   _Do not disable the Email provider itself: that turns off logins entirely._
2. **Sign In / Providers › User Signups**: turn **off** "Allow new users to sign up".
3. Leave the rate limits on (**Rate Limits**).
4. **Users › Add user › Create new user**:
   - Email: `<username>@planner.local`, for example `trips@planner.local` (the login form only
     asks for the username; the domain is `AUTH_EMAIL_DOMAIN`).
   - Password: a long random one from your password manager (20+ characters).
   - Tick **Auto Confirm User**.

No email is ever sent: the address is made up. There is no "forgot password" in the app; to
change the password, use **Users › … › Reset password** in the dashboard or
`npm run create-user -- <username> <new password>` from your computer.

### 3. Load the New York trip and photos (10 min)

```bash
cp .env.example .env.local      # then fill in the three Supabase values
npm install
npm run seed                    # creates the trip: 39 places, 25 on the plan, 8 budget items
npm run photos                  # downloads free-licensed photos into Supabase Storage
```

To keep a local database for development as well, put the hosted keys in `.env.cloud`
instead and prefix the commands: `ENV_FILE=.env.cloud npm run seed`.

`npm run seed` is safe to run again: it only adds what is missing. `npm run seed -- --reset`
puts the trip back exactly as in `seed-ny-2027.json` (and clears votes).

`npm run photos` looks up each place on Wikipedia / Wikimedia Commons, keeps only freely
licensed images, downloads them once (about 800 px wide) into the private `place-photos`
bucket and prints a report. Places with no single spot (pizza crawl, bagels, comedy club,
rooftop bar) keep the category illustration; you can upload your own photo in the app.
Wikimedia slows down anonymous scripts a lot: put a contact (an email or URL) in
`WIKIMEDIA_CONTACT` in `.env.local` and the script runs much faster.
`npm run photos -- --only "Central Park"` re-fetches one place.

### 4. Vercel (10 min)

1. Push this repository to GitHub (private is fine).
2. In Vercel, **Add New › Project**, import the repository. Framework: Next.js (detected).
3. **Environment variables** (Production and Preview):

   | Name                            | Value                                  |
   | ------------------------------- | -------------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`      | your Project URL                       |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your anon key                          |
   | `AUTH_EMAIL_DOMAIN`             | `planner.local` (or whatever you used) |
   | `ORS_API_KEY`                   | optional, see below                    |

   **Never** add `SUPABASE_SERVICE_ROLE_KEY` to Vercel.

4. **Deploy.** Open `https://<project>.vercel.app`, sign in with the username and password.
5. In Supabase, **Authentication › URL Configuration**, set the Site URL to your Vercel URL.

Vercel serves everything over HTTPS. A custom domain can be added later in Vercel.

### 5. On your phones

Open the site and use **Add to Home Screen** (Safari: Share menu; Chrome: ⋮ menu). Open each
trip once while online, and press **Save the map for offline use** under the map: the plan,
photos and map then open without signal (read only).

## Optional keys

- **OpenRouteService** (`ORS_API_KEY`): walking routes otherwise come from the free OSRM foot
  server at `routing.openstreetmap.de`, which needs no key. Get a free ORS key at
  [openrouteservice.org](https://openrouteservice.org/dev/#/signup) only if that server is slow.
  Routes are cached in the `route_cache` table, so each leg is fetched once.
- **Map tiles:** OpenFreeMap needs no key. MapTiler is not used.
- **Exchange rates:** "Use today's rate" (Budget and trip settings) fetches the European Central
  Bank's reference rates from [Frankfurter](https://frankfurter.dev), which needs no key. It only
  fills the USD and GBP fields when pressed; the rates stay yours to edit, and nothing updates on
  its own.
- **WIKIMEDIA_CONTACT** (local only): see step 3.

## Security and the shared account

- One username and password, shared by both of you. Every page and API route checks the
  session on the server (`src/proxy.ts`); without one you land on `/login`. Sign-up is off.
- Row Level Security is on for every table: signed-in users can read, editors can write, and
  anonymous requests see nothing (anon table privileges are revoked too). Photos are in a
  private bucket and load through signed URLs that expire after 7 days.
- The browser only ever has the anon key. The service-role key is used by `scripts/` on your
  computer.
- A device stays signed in for 30 days after signing in, then asks again. **Sign out** signs out
  that device only and deletes its offline copies.
- **The trade-off, honestly:** with one shared account the app cannot tell who changed what (the
  Yes / Maybe / No buttons are per traveller, but anyone signed in can press either), and if the
  password leaks, everything in the app is exposed. Use a long random password kept in a password
  manager, and change it in Supabase if you think it leaked (then sign in again on each device).
- **Adding separate accounts later:** create a `trip_members(trip_id, user_id)` table and replace
  each `using (true)` policy in `supabase/migrations/…_init.sql` with
  `exists (select 1 from trip_members m where m.trip_id = <table>.trip_id and m.user_id = auth.uid())`.

## A view-only login to share

To show the trip to someone without letting them change it, make a second login that can only
look. It sees everything (places, days, map, budget, flights, checklists) but has no edit
buttons, and the database refuses its writes too, so it cannot change anything even by calling
the API directly.

```bash
ENV_FILE=.env.cloud npm run create-user -- --viewer <username> <password>
```

Pick a username that is not your own (for example `guests`) and a password of 12+ characters,
and send both to the people you share with. To take access away, run the same command with a new
password. Running `create-user` without `--viewer` turns a login back into an editor. A role
change applies the next time that device refreshes its session (within an hour).

The role is stored in the login's `app_metadata` (`"role": "viewer"`), which only the
service-role key can change; `public.can_edit()` in `supabase/migrations/…_viewers.sql` reads
it in every write rule.

## How things work

- **Budget** (`src/lib/budget.ts`): fixed items × rate, plus planned places at
  `your price ?? listed price` × travellers × USD rate, plus the buffer. The Meals item uses
  meals-per-day × travellers × days. Unpriced planned places are listed, not counted. The seed
  gives **€4,705.78** (shown as €4,706), €2,352.89 each.
- **Days:** a place is on at most one day. Events with a fixed date can only go on that date
  (checked in the browser, the server and a database trigger). A fixed-date event on the same
  day as a place marked "too far to draw" shows a clash warning.
- **Map:** walking routes for legs up to 2.5 km; longer legs are dashed and labelled "subway
  likely". "Open this day in Google Maps" uses walking, or transit if any leg is over 2.5 km.
  Positions in the seed are approximate.
- **Offline:** a service worker keeps pages you opened, photos and map tiles. Offline, the app
  is read only and says so; changes are not queued.

## Local development

```bash
npm install
supabase start          # local Postgres, Auth and Storage in Docker (first run downloads images)
supabase status -o env  # copy API_URL, ANON_KEY, SERVICE_ROLE_KEY into .env.local
npm run create-user -- trips "a-long-local-password"
npm run seed
npm run dev             # http://localhost:3000
```

`supabase/config.toml` already turns sign-up off locally. `supabase db reset` rebuilds the local
database from the migrations (then run `create-user` and `seed` again).

## Commands

| Command                                                 | What it does                                                                   |
| ------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`                                           | Dev server on http://localhost:3000                                            |
| `npm run build` / `npm start`                           | Production build / server                                                      |
| `npm run lint` · `npm run typecheck` · `npm run format` | ESLint · TypeScript · Prettier                                                 |
| `npm test`                                              | Unit tests (Vitest), including the budget acceptance test                      |
| `npm run test:db`                                       | Security tests against the database in `.env.local` (RLS, sign-up off)         |
| `npm run test:e2e`                                      | Playwright at 390 px and 1360 px; **local Supabase only** (it resets the seed) |
| `npm run seed`                                          | Load or top up `seed-ny-2027.json` (`-- --reset` to restore it)                |
| `npm run photos`                                        | Fetch place photos (`-- --dry-run`, `-- --force`, `-- --only <name>`)          |
| `npm run create-user -- <username> <password>`          | Create the login or change its password                                        |
| `npm run create-user -- --viewer <username> <password>` | Create a view-only login (or make a login view-only)                           |
| `npm run db:types`                                      | Regenerate `src/lib/supabase/types.ts` from the local database                 |

For `test:db` and `test:e2e`, set `E2E_USERNAME` / `E2E_PASSWORD` in `.env.local` and create that
user with `npm run create-user -- --e2e`.

## Project layout

Routes are in `src/app`, the trip page in `src/components/trip`, pure logic in `src/lib`, database migrations in `supabase/migrations` and local scripts in `scripts`.

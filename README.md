# TripSplit

Plan a multi-stop group trip, track shared expenses and settle up with as few payments as possible.
Built for the GDG IIT Patna × Hack2Skill hackathon.

**Live:** https://tripsplit-77jn.vercel.app · **Repository:** https://github.com/srinidhireddychittedi-bit/tripsplit ·
**Try it without an account:** open the site and press **Explore demo**.

## For evaluators

| Criterion | Where to look |
|---|---|
| Problem statement alignment | [Requirements traceability](docs/REQUIREMENTS_TRACEABILITY.md): each requirement, its code, its tests and its status |
| Code quality | [Architecture](docs/ARCHITECTURE.md) · [Technical decisions](docs/TECHNICAL_DECISIONS.md) · CI in `.github/workflows/ci.yml` |
| Testing | [Testing](docs/TESTING.md): 322 automated tests passing, including 116 on the real database migrations |
| Security | [Security](docs/SECURITY.md): RLS on every table, writes only through checked database functions |
| Efficiency | [Technical decisions](docs/TECHNICAL_DECISIONS.md) · [Performance](docs/PERFORMANCE.md) (measured before and after) |
| Accessibility | [Accessibility](docs/ACCESSIBILITY.md): what is built, measured contrast, and what is not verified |

## Overview

TripSplit is one place for a group's route, its costs and who owes whom. It has four parts:

- **Plan:** a multi-stop route with times, notes and travel modes.
- **Collaborate:** invite links, Admin and Member roles, and people who join late or leave early.
- **Track:** shared expenses, split equally or by exact amounts.
- **Settle:** balances, spending charts and the fewest payments that clear every balance.

## Problem statement

Group trips are rarely tidy. Someone arrives on day 4, someone else goes home early, and one person
books the hotel for three people while another pays for scooters for four. Spreadsheets and chat
threads lose track of who was there when, so people end up paying for days they missed and
settling up takes a dozen transfers. TripSplit records who was on the trip at each moment,
charges each cost only to the people who shared it, and works out the shortest way to square up.

## Key features

- **Route:** add, edit, reorder and remove stops, with arrival and departure times, notes and travel
  mode (car or cab, bus, train, flight, bike or walk). A stop inserted between two others keeps the travel
  mode on both legs.
- **Places:** stop names are looked up on OpenStreetMap with a list to choose from when a name is
  ambiguous. Places the map does not know, such as "Auntie's House", are kept as typed and listed
  beside the map, never given an invented position.
- **Maps:** a drawn route map, plus **Watch the journey**, an animated globe that loads only when
  asked for and draws the route stop by stop.
- **Trip settings:** an admin can change the name and dates.
- **Members:** invite by link or join code; Admin and Member roles; late joiners and early leavers;
  time corrections need a reason and are recorded.
- **Expenses:** category, payer and participants; equal or exact split to the paisa; fixed costs
  for chosen people; an admin override, with a reason, to charge someone outside their dates.
- **Balances and settlement:** paid, consumed and outstanding per person, and a short list of who
  pays whom, shown on Balances and Summary.
- **Closing a trip:** close it, mark each payment as paid (recorded once, never more than is owed),
  reopen if needed.
- **Summary:** totals, paid and consumed per person, spending by category and by day.
- **Look and feel:** light and dark themes (ivory and gold, black and gold), a travel-journal style
  with postcards, postmarks and a small monkey companion, and motion that respects reduced-motion
  settings.
- **Demo:** a private sample trip for each visitor, with no account and no shared password.

## Extra features

Beyond the core requirements:

- **No-account demo:** each visitor gets a private sample trip to try everything on.
- **Live updates:** an open trip page picks up other people's changes within about 10 seconds.
- **Edit protection:** saving over someone else's newer change is refused, not silently applied.
- **Invitation expiry:** links last 1, 7 or 30 days, or until turned off.
- **Planned arrivals and departures:** an admin can enter a future joining or leaving time, up to
  the end of the trip.
- **History:** membership corrections and admin overrides are recorded with who and why.
- **Place suggestions and maps:** pick places while typing, see the route drawn, and watch it on an
  animated globe.
- **Password reset** by email.
- **Light and dark themes.**

## Screenshots

Taken from the demo trip.

<p>
  <img src="docs/screenshots/landing.jpg" alt="Landing page" width="420">
</p>
<p>
  <img src="docs/screenshots/route.jpg" alt="The trip with its route, times and notes" width="200">
  <img src="docs/screenshots/expenses.jpg" alt="Shared expenses with equal and exact splits" width="200">
  <img src="docs/screenshots/balances.jpg" alt="Balances and suggested payments" width="200">
  <img src="docs/screenshots/summary.jpg" alt="Spending summary" width="200">
  <img src="docs/screenshots/members-dark.jpg" alt="Members, a late joiner and an early leaver, in dark mode" width="200">
</p>

## Architecture

```
Browser ──► Next.js App Router (Vercel, Mumbai)
              ├─ Server Components: read through Supabase with the user's session (RLS applies)
              ├─ Server Actions: validate input with Zod, then call one database function
              ├─ src/domain: pure TypeScript for money, splitting, balances, settlement, route rules
              └─ place lookup: server-side call to Nominatim, cached, rate limited
            Supabase
              ├─ Postgres with Row Level Security on every table
              ├─ SECURITY DEFINER functions for every write, each re-checking the caller
              └─ Auth: email and password, plus anonymous sign-in for the demo
```

| Folder | Contents |
|---|---|
| `src/app` | Routes and pages |
| `src/features/<name>` | Feature UI, server actions and schemas |
| `src/domain` | Pure logic: money, splitting, eligibility, balances, settlement, route |
| `src/server` | Database access, authorization helpers, logging |
| `src/components` | Shared UI and illustrations |
| `supabase/migrations` | SQL schema, policies and functions |
| `tests/db` | Database tests that run the real migrations on embedded Postgres |

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Testing

`npm test` runs 323 tests: 322 pass and 1 is skipped (an on-demand benchmark).

- **Financial engine:** exact unit tests plus invariants over thousands of generated inputs, for
  example shares always summing to the total and settlement matching a brute-force minimum on 600
  random groups.
- **Database:** 116 tests apply the real migrations to embedded Postgres and act as different users.
  They check that outsiders read nothing, that nobody can write tables directly, role limits,
  late-joiner and early-leaver charging, closing, and payments.
- **CI:** GitHub Actions runs lint, typecheck, tests and a production build on every push.

There are no browser end-to-end tests in the repository; browser checks were done by script and by hand.
Details and exact counts: [docs/TESTING.md](docs/TESTING.md).

## Technology stack

Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 3.4, shadcn/ui, Lucide icons,
Supabase (Postgres, Auth, RLS), d3-geo with Natural Earth land shapes (via `world-atlas`) for the
globe, Zod, Vitest with PGlite for tests. Hosted on Vercel.

## Application workflow

1. **Sign up** (or press **Explore demo**).
2. **Create a trip:** name, dates, origin and destination. The first and last stops are created for
   you.
3. **Plan the route:** add stops in between, set times, notes and how you travel each leg.
4. **Invite friends:** share the link or code. They join as Members; the creator is Admin.
5. **Add expenses** as you go: who paid, who took part, equal or exact split.
6. **Record changes in who is there:** a late arrival or early departure changes who later costs
   are split with.
7. **Check balances and the summary** at any time.
8. **Close the trip**, make the suggested payments and mark each one as paid.

## Financial calculation approach

- Money is stored and computed in whole paise (integers). No floating-point arithmetic touches money.
- Shares always add up to the expense total. In an equal split, leftover paise go one each to the
  first members in a fixed order.
- A person is charged only for expenses from when they joined until they left. An expense with a
  date but no time counts on both the joining and leaving days (trip time zone).
- Joining time is recorded when someone joins. The creator of a trip that has already started counts
  from its first day. An admin can correct either time, with a reason.
- An admin can charge someone outside that window, with a reason, which is recorded.
- Shares are saved with each expense. Later membership changes never rewrite them.
- Net balance = paid − consumed, adjusted by payments marked as made. Net balances always sum to zero.
- All of this lives in `src/domain` and is computed by deterministic code.

Details: [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md).

## Settlement algorithm

Settlement works on net balances, so circular debts cancel first.

- **Up to 20 people with open balances:** an exact method. A group of *k* people whose balances sum
  to zero needs *k − 1* payments, so the fewest payments come from splitting everyone into as many
  zero-sum groups as possible. This is found with dynamic programming over subsets, about *n · 2ⁿ*
  steps. A fixed step budget, not a clock, keeps results the same on every machine.
- **Larger groups:** exact opposite pairs are cleared first, then the largest debtor pays the largest
  creditor until everyone is square. This is quick and is never called minimal.
- Every plan is checked by an independent verifier before it is shown: all amounts positive, between
  different people, and every balance ends at zero. The database checks the same when a trip closes.
- The result does not depend on input order.

In the demo, four people with balances of +₹4,300, −₹1,700, −₹3,300 and +₹700 settle in three
payments.

## Database structure

| Table | Holds |
|---|---|
| `profiles` | Display name per user |
| `trips` | Name, dates, currency, time zone, status, version counters |
| `trip_members` | Who is on a trip, role, joined and left times |
| `trip_invitations` | Invite links and join codes |
| `route_stops` | Ordered stops with times and notes |
| `route_segments` | Travel mode between two stops |
| `expenses` | Title, amount, category, payer, time, split type |
| `expense_participants` | Who took part in an expense |
| `expense_shares` | What each participant owes for it |
| `settlements` | Payments recorded when settling up |
| `activity_logs` | Audit trail of corrections and overrides |

Full schema: [docs/DATA_MODEL.md](docs/DATA_MODEL.md).

## Authentication and authorization

- Supabase Auth with email and password. The demo uses anonymous sign-in.
- Row Level Security is on for every table. Non-members cannot read a trip.
- Clients cannot write to tables directly. Every change goes through a database function that
  re-checks the caller's membership and role.
- **Admin** manages invitations, roles and membership dates, overrides charges, and closes or reopens
  the trip. **Members** can add expenses, edit the ones they created, edit the route and leave.
  People who left keep read-only access. Demo users cannot create trips or use invitations.
- Updates carry an expected version, so two people editing at once get a warning instead of
  overwriting each other. Retrying an expense submission cannot create a duplicate.
- Only the publishable key is used in the browser. The optional LocationIQ key stays on the server. The service-role key is never used or shipped.

More, including known limitations: [docs/SECURITY.md](docs/SECURITY.md).

## Local setup

Requires Node 24.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local` (see below), apply the migrations in `supabase/migrations` to your Supabase
project, then:

```bash
npm run dev
```

Checks:

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm run build
```

`npm test` runs the domain tests and the database tests on embedded Postgres; it needs no Supabase
project. `npm run check` runs lint, typecheck and tests together.

### Code quality

- **Continuous integration:** `.github/workflows/ci.yml` runs lint, typecheck, tests and a production
  build on every push to `main` and on every pull request.
- **TypeScript:** `strict` plus `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`,
  `noImplicitOverride` and `noFallthroughCasesInSwitch`.
- **ESLint:** the Next.js rules plus `eqeqeq`, `curly`, `no-console`, no `any`, and type-only imports.
- **Layers:** pure money logic in `src/domain`, data access and authorization in `src/server`, feature
  UI, actions and Zod schemas in `src/features/<name>`, and thin route files in `src/app`. Page wording
  and permission rules, such as `src/features/balances/copy.ts`, are plain functions with their own tests.
- **Configuration:** the Supabase settings are read and checked in one place, `src/lib/env.ts`.

## Environment variables

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable (browser-safe) key |
| `LOCATIONIQ_API_KEY` | Optional, server only. Faster place suggestions while typing (LocationIQ free plan: 5,000 requests a day, 2 a second, "Search by LocationIQ.com" link shown). Without it, suggestions come from Photon (OpenStreetMap, no key, slower and fair-use limited). |

Keep real values in `.env.local`, which is not committed. Without them the public pages load but
sign-in and trips do not work. The place lookup needs no key.

## Deployment

1. Create a Supabase project and apply the migrations in order.
2. In Supabase Auth, allow anonymous sign-ins (for the demo) and set the site URL and redirect URLs
   to your domain.
3. Import the repository into Vercel and set the two environment variables.
4. Push to `main` to deploy.

Step by step, with a smoke test and release checklist: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Demo instructions

1. Open https://tripsplit-77jn.vercel.app and press **Explore demo**. No account is needed.
2. Open **Rajasthan Trip**. The **Take the tour** panel links to each part.
3. **Route:** Delhi → Jaipur → Ajmer → Pushkar → Udaipur, with times, notes and travel modes. Press
   **Watch the journey** for the globe.
4. **Members:** Neha joins on day 4; Riya leaves that evening. The correction and its reason are in
   the history.
5. **Expenses:** hotel ₹9,000 and dinner ₹2,400 split between three (Neha had not joined),
   scooters ₹1,200 between four, and a camel safari ₹1,500 split by exact amounts after Riya left.
6. **Balances:** three payments settle the trip. **Summary** shows spending by person, category
   and day.
7. Change anything: the copy is yours. **Start the demo again** gives a fresh one.

## Known limitations

- Updates from others arrive by checking every 10 seconds, not instantly.
- Password reset depends on Supabase email delivery. With Supabase's default email the link
  opens only in the browser that asked for it.
- A person with a recorded departure, even a future one, can view the trip but not change it.
- No CAPTCHA or automatic cleanup for demo accounts.
- Payments are only recorded; the app does not move money.
- Place lookups are not saved with stops yet (a migration awaits approval), so the map looks them up
  after the page loads (cached on the server). If the service is down, the trip still works and
  stops are listed beside the map.
- Each person has one membership window per trip; an admin puts a returning person back.
- No security headers (Content-Security-Policy, framing) yet; other limits are listed in
  [docs/SECURITY.md](docs/SECURITY.md#limitations).
- The first visit to a page after a quiet spell can take a few seconds while the server starts.

## Credits

Places © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via
[Nominatim](https://nominatim.org/) and [Photon](https://photon.komoot.io/). Land shapes from Natural Earth. This project started from the
official Next.js [`with-supabase` example](https://github.com/vercel/next.js/tree/canary/examples/with-supabase).

## Documentation

| Topic | Document |
|---|---|
| How it is built | [Architecture](docs/ARCHITECTURE.md) · [Technical decisions](docs/TECHNICAL_DECISIONS.md) · [Data model](docs/DATA_MODEL.md) |
| Rules | [Business rules](docs/BUSINESS_RULES.md) · [Requirements traceability](docs/REQUIREMENTS_TRACEABILITY.md) |
| Quality | [Testing](docs/TESTING.md) · [QA report](docs/QA_REPORT.md) · [Accessibility](docs/ACCESSIBILITY.md) |
| Security | [Security](docs/SECURITY.md) · [Security audit](docs/SECURITY_AUDIT.md) |
| Running it | [Deployment](docs/DEPLOYMENT.md) · [Performance](docs/PERFORMANCE.md) · [Geocoding](docs/GEOCODING.md) · [Globe](docs/GLOBE.md) |

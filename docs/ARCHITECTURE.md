# Architecture

This describes the code as it is on `main`. Where something was planned but not built, it says so.

## Shape

```
Browser (React 19)
   │  HTML from Server Components; forms post to Server Actions;
   │  a 10-second poll of one number (trips.revision) for live updates
   ▼
Next.js 16 App Router on Vercel (region bom1, Mumbai)
   ├─ src/proxy.ts          refreshes the Supabase session cookie, redirects signed-out visitors
   ├─ Server Components     read through Supabase with the visitor's own session (RLS applies)
   ├─ Server Actions        validate with Zod, then make one database function call
   ├─ src/domain            pure TypeScript: money, eligibility, splitting, balances, settlement, route
   └─ /api/place            server-side place lookup (Nominatim; Photon or LocationIQ while typing)
   ▼
Supabase
   ├─ Postgres: Row Level Security on every table, read-only grants for API roles
   ├─ 21 public SECURITY DEFINER functions: the only way to change data
   └─ Auth: email and password, anonymous sign-in for the demo, password reset email
```

## Project structure

| Folder | Holds | Depends on |
|---|---|---|
| `src/app` | Routes, layouts, the auth callback and `/api/place`. Pages are thin: load data, render feature components | features, components, lib, server |
| `src/features/<name>` | One folder per area: `auth`, `balances`, `demo`, `expenses`, `join`, `map`, `members`, `route`, `summary`, `trips`. Each has its UI, `actions.ts` (Server Actions), `schema.ts` (Zod) and queries | domain, server, components, lib |
| `src/domain` | Pure money and route logic. No React, Next.js or Supabase imports | nothing outside `src/domain` |
| `src/server` | `auth.ts` (`getUser`, `requireUser`), `trip-action.ts` (the shared validate → call → refresh wrapper), `log.ts` (structured warnings) | lib, types |
| `src/lib` | Supabase clients (browser, server, proxy), `env.ts`, `safe-redirect.ts`, `datetime.ts`, `ids.ts` | types |
| `src/components` | Shared UI: shadcn/ui primitives in `ui/`, navigation, forms, travel artwork | lib |
| `src/types/database.ts` | Types generated from the migrations (`npm run db:types`) | nothing |
| `supabase/migrations` | Seven SQL migrations: tables, constraints, RLS, grants, functions | — |
| `tests/db`, `tests/app` | Database tests on embedded Postgres; tests of app-layer modules | — |

## Frontend

- **Server Components by default.** Every trip page is per-user and dynamic, so pages fetch on the
  server with the visitor's session and send HTML. `"use client"` is used only where something is
  interactive: forms, the place field, the theme toggle, the globe, live refresh.
- **Forms post to Server Actions** through a shared `ActionForm` and `SubmitButton`, which disable
  disable the submit button while a request is pending. Pages show inline success or error messages from the
  action's result.
- **Wording and visibility rules are plain functions.** For example, `src/features/balances/copy.ts`
  decides who sees "Mark as paid" and what the summary line says. `src/features/route/read-only.ts`
  explains why the route is locked. Both have unit tests, so the rules can be checked without rendering.
- **Styling:** Tailwind CSS 3.4 with colour tokens in `src/app/globals.css`, light and dark themes, and
  a travel-journal look ([DESIGN_DIRECTION.md](DESIGN_DIRECTION.md)).

## UI kept apart from domain logic

All arithmetic on money, all eligibility decisions and all route reconciliation live in `src/domain`.
Components only format the results. For example, `features/expenses/allocation.ts` turns form fields
into a call to `allocateExpense`, and `features/balances/position.ts` calls `computeBalances` and
`planSettlement`.

`cacheComponents` is off: nearly every page is per-user, so it would add Suspense and caching work
for no benefit.

## Financial engine (`src/domain`)

| Module | Responsibility |
|---|---|
| `money.ts` | Parse typed amounts into integer minor units (paise) from the string, never through floats. Currency exponents (INR 2, JPY 0, KWD 3). Safe-integer checks. Formatting at the edge |
| `eligibility.ts` | Who was on the trip at an instant or on a date (trip time zone), with a reason: `eligible`, `joined_later`, `left_earlier`, `override` |
| `splitting.ts` | `splitEqual` (leftover paise to the first people in id order), `splitExact` (must add up, never adjusted), `allocateExpense` (participants, eligibility, overrides, structured errors) |
| `balances.ts` | Paid, consumed and net per person, then payments already marked as made. Refuses figures that do not sum to zero |
| `settlement.ts` | Fewest payments: exact search for up to 20 open balances, otherwise a greedy method that is never called minimal |
| `verification.ts` | An independent check that a plan's transfers are positive, between different people and zero every balance |
| `route.ts` | Insert, remove and move stops; rebuild legs so there is exactly one per consecutive pair, keeping travel modes where pairs stay together |
| `analytics.ts` | Spending by category and by day without losing a paisa |

The engine has no I/O, so it runs the same way in the browser for live previews, on the server, and in tests.

## Supabase integration

- **Three clients** (`src/lib/supabase`): browser, server (request cookies) and proxy. All use the
  publishable key, read through `supabaseEnv()` in `src/lib/env.ts`, which fails with a clear message if
  it is missing. The service-role key is not used anywhere.
- **Reads** are ordinary `select`s with the user's session, so Row Level Security decides what comes back.
- **Writes** are `supabase.rpc(...)` calls to database functions. API roles have no insert, update or
  delete rights on any table. The one exception is a user updating their own profile's name and avatar.

## Database functions

Each function is `SECURITY DEFINER` with `set search_path = ''`. Each finds the caller with
`auth.uid()`, checks membership and role itself, locks the trip row, compares the expected version,
writes, and bumps `trips.revision`. Execution is revoked from `public` and `anon`.

| Area | Functions |
|---|---|
| Trips | `create_trip`, `update_trip`, `create_demo_trip` |
| Invitations and joining | `create_invitation`, `revoke_invitation`, `get_invitation_preview`, `join_trip` |
| Members | `set_member_role`, `leave_trip`, `mark_member_left`, `correct_membership_times` |
| Route | `add_stop`, `update_stop`, `remove_stop`, `reorder_stops`, `set_segment_mode` |
| Expenses | `save_expense` (create or update), `delete_expense` |
| Settling | `close_trip`, `reopen_trip`, `set_settlement_paid` |

Helpers such as `private.is_trip_member` and `private.is_trip_admin` live in a `private` schema that
the Data API does not expose.

## Authentication and authorization

- Supabase Auth with email and password (8–72 characters); anonymous sign-in for **Explore demo**.
- `src/proxy.ts` refreshes the session and sends signed-out visitors to login with a `next` path,
  which `safeRedirectPath` keeps on this site. The proxy is a convenience, not the security boundary.
- Pages call `requireUser()` again. Server Actions validate with Zod, and the database checks
  permissions once more.
- The UI hides controls a person may not use (`isActiveAdmin`, `canChangeSettlement`). The database
  enforces the same rules whatever the UI shows.

Details: [SECURITY.md](SECURITY.md).

## Route planning

- A trip starts with two stops, its origin and destination. Stops can be added at any position,
  edited (times, stay, notes), reordered or removed (never below two).
- Legs between stops (`route_segments`) carry the travel mode. After any change there is exactly one leg
  per consecutive pair. A stop inserted into a leg passes that leg's mode to both halves. The SQL
  functions and `src/domain/route.ts` follow the same rules, and a test runs both through the same
  changes.
- Place names are free text. Names the lookup service recognises appear on the map. Names it does not
  recognise, such as "Auntie's House", are kept as typed and listed beside the map without an invented
  position.

## Expense management

- The form collects title, amount, category, date and optional time, payer, participants, and equal or
  exact split. The form previews shares and eligibility live with the same domain functions
  (`parseAmount`, `splitEqual`, `evaluateEligibility`); the server action then runs `allocateExpense`.
- Participants are preselected by eligibility. Only an admin can include someone outside their
  dates, with a reason, which is recorded.
- `save_expense` re-checks everything: amounts, shares adding up, eligibility and the version. It stores
  the shares as a snapshot, so later membership changes never rewrite them.
- The expense id is generated when the form is opened and travels with it, so a resubmitted form
  updates the same id instead of creating a duplicate.

## Balances and settlement

- Balances are calculated when a page loads, never stored: `computeBalances` over saved shares, then
  payments marked as made.
- `planSettlement` suggests the payments. Closing a trip (`close_trip`) stores that plan after the
  database checks that it clears every balance, using the ledger version the admin saw.
- On a closed trip, the payer, the receiver or an admin marks each payment as paid
  (`set_settlement_paid`): once only, and never for more than is owed.

## Collaboration and live updates

Every change inside a trip increments `trips.revision`. While a trip page is open and visible,
`LiveRefresh` polls that one number every 10 seconds and calls `router.refresh()` when it changes.

This is polling, not Supabase Realtime, which was planned but not built. Polling was chosen because
it needs no extra subscription setup, no further RLS work for Realtime, and only one small query per
open tab. The cost is up to a 10-second delay.

Concurrent edits are protected by versions: an update made from an out-of-date version is refused
with a conflict message instead of overwriting.

## Maps

- `RouteSketch` is a server-rendered SVG of the route and costs no client script.
- The canvas globe (d3-geo plus Natural Earth land shapes) loads only through `LazyGlobe`, when someone
  presses **Watch the journey**.
- Place lookups run on the server (`src/features/map/lookup.ts`): throttled, cached, and only the name is
  sent. Suggestions while typing use LocationIQ if a key is configured, otherwise Photon.

See [GEOCODING.md](GEOCODING.md), [GLOBE.md](GLOBE.md) and [PERFORMANCE.md](PERFORMANCE.md).

## Decisions not taken (yet)

| Item | State |
|---|---|
| Supabase Realtime | Not built; polling instead |
| Saving coordinates with stops | Migration drafted in `supabase/proposed/`, not applied |
| Security headers (CSP, frame-ancestors) | Not configured; see [SECURITY.md](SECURITY.md) |
| Browser end-to-end tests in the repository | None; see [TESTING.md](TESTING.md) |

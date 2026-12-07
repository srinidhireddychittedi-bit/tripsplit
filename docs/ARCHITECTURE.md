# Architecture

## Shape

```
Browser (React) ──► Next.js on Vercel ──► Supabase
   │                  Server Components: reads     PostgreSQL + RLS
   │                  Server Actions:    writes    SQL functions (transactions)
   │                  proxy.ts:          session   Auth
   └────────────────────── Realtime subscription ──► Realtime
```

## Layers

| Layer | Location | May depend on |
|---|---|---|
| Routes and layouts | `src/app` | features, components, lib, server |
| Feature UI + actions | `src/features/<feature>` | domain, server, components, lib |
| Reusable UI | `src/components` | lib |
| Domain logic (pure) | `src/domain` | nothing outside `src/domain` |
| Database access, auth, authorization | `src/server` | lib, types |
| Framework helpers, Supabase clients | `src/lib` | types |
| Generated and shared types | `src/types` | nothing |

`src/domain` has no React, Next.js or Supabase imports. All money and settlement logic lives there.

## Folder structure

Exists now: `src/app`, `src/components`, `src/lib`, `src/proxy.ts`. The rest is created when the
first file needs it.

```
src/
  app/
    (marketing)/page.tsx            Landing
    auth/                           Login, registration (starter, kept)
    (app)/dashboard/
    (app)/trips/new/
    (app)/join/[token]/             Join by link; /join for a typed code
    (app)/trips/[tripId]/
      page.tsx                      Overview
      itinerary/ expenses/ members/ balances/
      analytics/ settlement/ settings/
  features/
    trips/ route/ members/ expenses/ balances/ analytics/ settlement/
      components/  actions.ts  schema.ts (Zod)
  components/ui/                    shadcn/ui
  components/                       App shell and shared pieces
  domain/
    money.ts eligibility.ts split.ts balances.ts settlement.ts route.ts
  server/
    auth.ts                         requireUser()
    authorization.ts                requireMember(tripId), requireAdmin(tripId)
    queries/                        One module per aggregate
  lib/supabase/                     Browser, server and proxy clients
  types/database.ts                 Generated from the schema
supabase/
  migrations/                       SQL: tables, constraints, RLS, functions
  seed/                             Demo trip
tests/e2e/                          Playwright
```

Unit tests sit next to the code (`split.test.ts`).

## Decisions

1. **Writes go through SQL functions.** Financial tables have no insert/update/delete policies;
   `create_expense`, `update_expense`, `delete_expense`, `join_trip`, `update_route`,
   `close_trip` and similar functions check authorization and run atomically.
2. **Reads use the user's session**, so RLS applies. No service-role key in the application.
3. **Server Actions** validate with Zod, then call a function. The database re-checks every rule.
4. **Realtime by one signal.** Every change inside a trip bumps `trips.revision`. Clients subscribe
   to that single row and refetch. This avoids per-table subscriptions and the limits on filtering
   delete events. Refetch on window focus is the fallback (the brief's minimum is refresh sync).
5. **Balances and analytics are derived**, never stored.
6. **`cacheComponents` is off.** The starter enables it. Nearly every TripSplit page is per-user and
   dynamic, so it would add Suspense and caching work for no benefit here.
7. **Tailwind CSS 3.4** is kept as shipped by the starter; no version migration during the event.
8. **Maps are optional.** Leaflet with OpenStreetMap tiles, loaded client-side only. Stops work
   without coordinates and the app works if tiles fail.

## Security

- Supabase Auth (email and password) with cookie sessions; `proxy.ts` refreshes them.
  The proxy is a convenience redirect, not the security boundary.
- **RLS is enabled on every table.** Select policies use `SECURITY DEFINER` helpers
  (`is_trip_member`, `is_trip_admin`) to avoid recursive policies. No `using (true)` policies.
- Functions are `SECURITY DEFINER` with `set search_path = ''`, verify `auth.uid()` themselves,
  and have `execute` revoked from `anon` and `public`.
- Invitation codes and tokens come from a cryptographic random source, can be revoked and can
  expire. Only admins can read them. They are stored in clear so an admin can re-share a link.
- Only the project URL and publishable key reach the browser. RLS is what protects the data.
- Zod validation on every Server Action; no SQL built from strings.
- Redirect parameters go through `safeRedirectPath`.

## Pages and design

Mobile first: bottom tab bar inside a trip on phones, side navigation on wider screens.
Expense entry is a single sheet with the amount focused, payer defaulting to me and
participants preselected by eligibility. Every list has loading, empty and error states.

| Token | Direction |
|---|---|
| Primary | Deep navy (about `#14213D`) |
| Accent | Warm coral/orange (about `#FF7A45`), used for primary actions |
| Surfaces | Warm off-white and neutral grays |
| Type | Geist (already configured) |

Tokens go into `src/app/globals.css` as CSS variables. Check contrast before using coral for text.

## Open decisions

| Question | Current assumption |
|---|---|
| How do evaluators get in? | Demo login with a seeded trip. Needs deciding before seeding. |
| Can someone rejoin after leaving? | No. An admin can clear a mistaken departure. |
| Can members (not only admins) share the invite? | Admins only. |
| Multiple currencies? | One base currency per trip. |
| Guests without accounts as members? | Not supported. |
| Time of day for back-dated expenses? | Form shows date and time, prefilled; eligibility updates live. |

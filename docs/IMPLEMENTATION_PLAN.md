# Implementation plan

Deadline: **8 December, 18:00 IST**. Order follows scoring risk: must-haves and deployment first,
extras last. Deploy early (Task 2) so deployment problems surface while there is time.

| Task | Scope | Done when | Rough size |
|---|---|---|---|
| 0 | Foundation and docs | Checks pass, committed | done |
| 1 | Pure domain logic: money, eligibility, split, balances, settlement, route reconcile. Add Vitest | Unit and property tests pass | 2 h |
| 2 | Supabase schema, RLS, functions; connect project; **first Vercel deploy** | Policy tests pass; public URL loads and signs in | 4 h |
| 3 | Theme, app shell, dashboard, create trip, invite and join, members and roles | Two accounts share a trip | 3 h |
| 4 | Itinerary: stops, reorder (`@dnd-kit` plus up/down buttons), travel modes | Insert-in-middle scenario works | 3 h |
| 5 | Expenses: quick add, equal and exact, fixed costs, overrides, conflict handling | Sample scenario steps 3–7 pass | 4 h |
| 6 | Balances, close trip, settlement, analytics (Recharts) | Sample scenario step 9 passes | 3 h |
| 7 | Realtime, demo trip, edge-case pass on the live site | Every row of brief Section 5 verified | 3 h |
| 8 | Extras: map (Leaflet), activity feed, settlement share/export | Works on the deployed site, listed in README | if time |
| 9 | README, screenshots, optional 2-minute video, submit | Submitted | 2 h |

Keep at least three hours of buffer before the deadline.

## Libraries to add, when first used

`zod`, `react-hook-form`, `@hookform/resolvers`, `date-fns`, `recharts`, `@dnd-kit/core`,
`@dnd-kit/sortable`, `leaflet`, `react-leaflet`, `vitest`, `@playwright/test`.
None of these are installed yet.

## Configuration needed from the project owner (before Task 2)

1. Create a Supabase project; copy its URL and publishable key into `.env.local`.
2. In Supabase Auth, decide on **email confirmation**. Turning it off is recommended for the
   event: the built-in mailer is heavily rate-limited and evaluators need instant sign-up.
3. Set the Auth site URL and redirect URLs to the Vercel domain.
4. Create the GitHub repository and the Vercel project.
5. Confirm the code-writing window and "keep live until" date: the brief leaves some of these as
   placeholders.

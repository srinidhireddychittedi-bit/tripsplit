# Implementation plan

Deadline: **8 December, 18:00 IST**. Order follows scoring risk: must-haves and deployment first,
extras last. Deploy early (Task 1), then deploy after every task's checks pass.

| Task | Scope | Done when | Rough size |
|---|---|---|---|
| 0 | Foundation and docs | Checks pass, committed | done |
| 1 | Schema, RLS, auth, demo, join flow, app shell, early deploy | Public URL passes the smoke test | built; **deploy pending** |
| 2 | Pure domain logic: money, eligibility, split, balances, settlement, route reconcile | Unit and property tests pass | 2 h |
| 3 | Create trip, invitations UI, members and roles | Two accounts share a trip | 2 h |
| 4 | Itinerary: stops, reorder (`@dnd-kit` plus up/down buttons), travel modes | Insert-in-middle scenario works | 3 h |
| 5 | Expenses: quick add, equal and exact, fixed costs, overrides, conflict handling | Sample scenario steps 3–7 pass | 4 h |
| 6 | Balances, close trip, settlement, analytics (Recharts) | Sample scenario step 9 passes | 3 h |
| 7 | Realtime, demo trip, edge-case pass on the live site | Every row of brief Section 5 verified | 3 h |
| 8 | Extras: map (Leaflet), activity feed, settlement share/export | Works on the deployed site, listed in README | if time |
| 9 | README, screenshots, optional 2-minute video, submit | Submitted | 2 h |

Keep at least three hours of buffer before the deadline.

## Libraries to add, when first used

`react-hook-form`, `@hookform/resolvers`, `date-fns`, `recharts`, `@dnd-kit/core`,
`@dnd-kit/sortable`, `leaflet`, `react-leaflet`, `@playwright/test`.

## Configuration needed from the project owner

Follow [DEPLOYMENT.md](DEPLOYMENT.md). Also confirm the code-writing window and "keep live until"
date: the brief leaves some of these as placeholders.

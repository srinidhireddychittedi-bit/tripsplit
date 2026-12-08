# Requirements traceability

**Source.** The hackathon problem statement (GDG IIT Patna × Hack2Skill, TripSplit) was provided
as a PDF that is not stored in this repository. The requirements below are taken from that brief as
it was recorded when work started; check them against the original if wording matters.

## Status key

| Status | Meaning |
|---|---|
| **Verified (automated)** | Built, and an automated test in `npm test` checks the behaviour |
| **Verified (manual)** | Built, and checked in a browser or on the live site, but no automated test |
| **Built, not separately tested** | Present in the code; no dedicated test |
| **Partial** | Part of the requirement is met; the gap is stated |
| **Not built** | — |

Test files are in `src/**/*.test.ts` and `tests/`. "journey n" means step n of `tests/db/journey.test.ts`.

## Trips and collaboration

| Requirement | Feature | Code | Test evidence | Status |
|---|---|---|---|---|
| Create a trip with name, origin, destination, dates and base currency | New trip form; origin and destination become the first and last stops | `features/trips/schema.ts`, `create_trip` | `tests/app/members.test.ts` (new trip form, 6 tests); journey 1 | Verified (automated) |
| Invite by link or code | Invite link and 10-character code; `/join/<key>` and `/join` | `create_invitation`, `get_invitation_preview`, `join_trip`, `app/(app)/join` | journey 2–3; `security.test.ts` (invitations and roles); `members.test.ts` (links survive login) | Verified (automated) |
| Join at any time; record when | Join time from the server clock; admin can correct it with a reason | `join_trip`, `correct_membership_times` | `members.test.ts` (correcting times); `dates-settings.test.ts` | Verified (automated) |
| Mark someone as having left | Leave, or admin marks left | `leave_trip`, `mark_member_left` | `members.test.ts` (leaving, 3 tests); journey 9b | Verified (automated) |
| Admin and Member roles | Role change, at least one admin kept | `set_member_role` | `members.test.ts` (roles); `security.test.ts`; journey 12 | Verified (automated) |
| Everyone sees the same data (refresh sync minimum, realtime a bonus) | Shared reads under RLS; a 10-second poll of `trips.revision` refreshes open pages | `features/trips/live-refresh.tsx`, `revision.ts` | journey 4, 4b (both users read the same data) | **Partial.** Shared data and refresh: verified (automated). Automatic 10-second refresh: built, not separately tested. Supabase Realtime: **not built** |

## Route

| Requirement | Feature | Code | Test evidence | Status |
|---|---|---|---|---|
| Multi-stop route | Ordered stops; one leg per consecutive pair | `domain/route.ts`, `add_stop`, `remove_stop`, `reorder_stops` | `route.test.ts` (7); `route-close.test.ts` (route editing, 8) | Verified (automated) |
| Add, remove, edit and reorder stops, with arrival, departure, duration and notes | Route editor | `features/route`, `update_stop` | `tests/app/route.test.ts` (stay stored in minutes, departure not before arrival); `route-close.test.ts` | Verified (automated) |
| Travel modes: car/cab, bus, train, flight, bike, walking | Mode per leg; inherited when a stop is inserted | `features/route/schema.ts` (`MODES`), `set_segment_mode` | `tests/app/route.test.ts` (known mode or none); `route-close.test.ts` (split leg keeps its mode) | Verified (automated) |
| (Extra) Places and maps | Suggestions, drawn route map, optional globe; custom places kept without invented positions | `features/map` | `places.test.ts`, `suggest.test.ts`, `picked.test.ts`, `geometry.test.ts`, `tests/app/map.test.ts`, `sketch.test.ts` | Verified (automated) for parsing and layout; display verified (manual) |

## Expenses

| Requirement | Feature | Code | Test evidence | Status |
|---|---|---|---|---|
| Expense with title, amount, category (stay, food, transport, activities, shopping, other), date, payer, participants | Expense form; optional time of day | `features/expenses`, `save_expense` | `tests/app/expense-schema.test.ts` (5); journey 5–6, 11 (invalid input refused) | Verified (automated) |
| Equal split | Integer split, leftover paise in id order | `splitEqual`, `save_expense` | `splitting.test.ts`; `ledger.test.ts`; `security.test.ts` (uneven "equal" refused) | Verified (automated) |
| Exact split | Amounts must add up; never adjusted | `splitExact` | `splitting.test.ts`; `engine.test.ts`; journey 10 | Verified (automated) |
| Late joiners not charged for earlier costs | Eligibility by instant, or by day for date-only costs | `domain/eligibility.ts`, `save_expense` | `ledger.test.ts` (boundaries to the millisecond); journey 9a; `demo.test.ts` | Verified (automated) |
| Early leavers not charged for later costs | Same | Same | journey 9b; `demo.test.ts` | Verified (automated) |
| Admin override to include someone outside their dates | Admin-only, with a reason, recorded | `allocateExpense`, `save_expense` | `engine.test.ts`; `security.test.ts` ("lets only an admin include someone before they joined, and records it"); `expense-form.test.ts` | Verified (automated) |
| Fixed costs | A "Fixed cost, booked in advance" flag, shown as a badge, split among the chosen participants | `is_fixed` column, `expense-form.tsx` | Flag passes validation (`expense-schema.test.ts`); no test that it is stored | Built, not separately tested |
| Exact rounding | Integer paise, shares sum to totals | `domain/money.ts`, `splitting.ts` | `money.test.ts` (26); `splitting.test.ts` (sums over 3,500 cases); a deferred database constraint (`security.test.ts`) | Verified (automated) |

## Balances, settlement and summary

| Requirement | Feature | Code | Test evidence | Status |
|---|---|---|---|---|
| Live balances | Paid, consumed and outstanding per person | `domain/balances.ts`, `features/balances/position.ts` | `ledger.test.ts`; `tests/app/balances.test.ts` | Verified (automated) |
| Minimised settlement | Exact fewest payments up to 20 people; verified plan | `domain/settlement.ts`, `verification.ts`, `close_trip` | `settlement.test.ts` (brute-force match on 600 groups); `route-close.test.ts` (closing); journey 13a | Verified (automated) |
| On close: totals, per person, paid vs consumed | Summary page | `app/(app)/trips/[tripId]/summary`, `domain/analytics.ts` | `analytics.test.ts` (2) for the figures; the page itself verified (manual) | Verified (automated) for figures; page verified (manual) |
| Category chart and day-wise trend | Bar lists by category and by day | `features/summary/bar-list.tsx`, `summarizeSpending` | `analytics.test.ts` | Verified (automated) for figures; display verified (manual) |
| (Extra) Close, mark payments paid, reopen | Payments recorded once, by the right people | `close_trip`, `set_settlement_paid`, `reopen_trip` | `route-close.test.ts` (closing and settling, 10); `tests/app/balances-page.test.ts` | Verified (automated) |

## Edge cases named in the brief

| Scenario | Evidence | Status |
|---|---|---|
| Joins mid-trip | `ledger.test.ts`; journey 9a; `demo.test.ts` | Verified (automated) |
| Leaves early | journey 9b; `demo.test.ts` | Verified (automated) |
| Split among some people only | `ledger.test.ts` ("leaves people outside a split untouched") | Verified (automated) |
| Payer is in the split | `ledger.test.ts` ("never counts the payer's own share as a debt") | Verified (automated) |
| Uneven amounts | `splitting.test.ts`, invariant tests | Verified (automated) |
| Circular debts | `settlement.test.ts` ("everyone is square, including circular debts") | Verified (automated) |
| Two people editing at once | journey "concurrent and repeated submissions"; version checks in `security.test.ts` and `route-close.test.ts` | Verified (automated), serialised by the embedded database; not tested truly simultaneously |
| Stop added between two stops | `route.test.ts`; `route-close.test.ts` | Verified (automated) |
| Travel mode changed | `route-close.test.ts` | Verified (automated) |

## Delivery requirements

| Requirement | Evidence | Status |
|---|---|---|
| Responsive UI with loading, empty and error states | `app/(app)/loading.tsx`, `app/error.tsx`, `app/not-found.tsx`, empty states in lists; phone widths checked in a browser ([QA_REPORT.md](QA_REPORT.md)) | Verified (manual) |
| Live public URL | https://tripsplit-77jn.vercel.app, deployed from `main` | Verified (manual) |
| Public GitHub repository | https://github.com/srinidhireddychittedi-bit/tripsplit | Verified (manual) |
| README: features, setup, environment variables, late-joiner and settlement logic, extras, screenshots | [README.md](../README.md) | Done |
| `.env.example` with placeholders | `.env.example` | Done |
| Money computed by deterministic code, no LLM | `src/domain`; the project has no LLM dependency | Done (by inspection) |
| No committed keys | `.env.local` ignored; history checked during the security audit | Verified (manual) |

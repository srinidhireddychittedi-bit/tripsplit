# Security audit

8 December 2026, branch `design-performance`. Read-only: nothing was changed during the
audit. No secret appears in this report.

## Scope and method

Migrations `0001`–`0007` (tables, RLS, grants, every `SECURITY DEFINER` function), all
server actions, the session proxy, redirects, invitation handling, the place-lookup
relay, environment handling, git history and the built client bundle. Claims marked
"tested" are covered by `tests/db/security.test.ts`, `tests/db/members.test.ts`,
`tests/db/route-close.test.ts` or `tests/db/journey.test.ts`, which run the real
migrations as separate users.

## Can a malicious member reach other people's data?

No path was found.

| Question | Answer | Evidence |
|---|---|---|
| Read another trip (IDOR) | No. Every table has RLS; reads require `private.is_trip_member(trip_id)` | tested: outsider gets no rows from trips, members, stops, expenses |
| Write anything directly | No. `anon` and `authenticated` have only `SELECT` (plus `UPDATE` of their own profile's name and avatar); all writes go through functions | `0002_security.sql`; tested |
| Edit or delete someone else's expense | Only an admin may; a member only their own | `save_expense`, `delete_expense`; tested |
| Promote themselves | No: role changes are admin-only and keep at least one admin | tested |
| Confirm a payment they are not part of | No: payer, receiver or admin only, once, and never more than is owed | tested |
| Change a closed trip | No: expenses, route and deletions all raise `trip_closed` | tested |
| Join without a valid invitation | No: revoked, replaced, expired and wrong keys are refused | tested |
| Call internal helpers | No: `private` functions are revoked from API roles | tested |
| Demo (anonymous) user reaching real data | No: cannot join real trips, create trips or invitations, or be seen by real users | tested |

## Other checks

| Area | Result |
|---|---|
| SQL injection | No dynamic SQL in any function; the app uses parameterised RPC calls only |
| Definer functions | All 30 `SECURITY DEFINER` functions pin `search_path = ''` |
| Race conditions | Writes lock the trip row (`for update`) and compare a version; stale writes get `version_conflict` |
| Replay | Expense creates are idempotent by client id; payments carry a version and refuse a second confirmation; joins are idempotent |
| Server-side validation | Every server action parses its input with Zod before calling the database, which validates again |
| Open redirect | `safeRedirectPath` keeps redirects on this origin and refuses `//` paths |
| Secrets | Only the Supabase URL and publishable key reach the browser; no service-role key in code, bundle or git history; `.env.example` holds placeholders |
| Raw HTML | One `dangerouslySetInnerHTML`: the fixed theme script, no user input |
| Dependencies | `npm audit` could not reach the advisory service (network timeout); **not run** |

## Findings, highest first

| ID | Severity | Finding | Recommended fix |
|---|---|---|---|
| S-1 | Medium | No security headers. Pages can be framed by other sites (clickjacking of "Delete now", "Close the trip"), and there is no Content-Security-Policy | Add `headers()` in `next.config.ts`: `Content-Security-Policy` with `frame-ancestors 'none'` (plus a script policy compatible with Next), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` |
| S-2 | Medium | Invitations never expire unless replaced or revoked, and an expiry in the past is accepted | Default expiry (for example 14 days) and reject past dates in `create_invitation` (new migration) |
| S-3 | Medium (product decision) | A member who left, or whom an admin marked as left, can still read everything in the trip, including costs added after they left (`is_trip_member` ignores `left_at`) | Either accept it (history stays visible, as now) or limit reads of later expenses to active members; do not change without deciding |
| S-4 | Low | Invitation tokens and codes are stored in plain text (readable by that trip's admins only) | Store a SHA-256 of the token and show it once; keep the short code for typing |
| S-5 | Low | The place-lookup relay is open to any signed-in user, including anonymous demo sessions, with no per-user limit. Abuse could get the server's address throttled by OpenStreetMap (availability, not data) | Per-user rate limit in `locatePlace` |
| S-6 | Low | Anonymous demo accounts accumulate with their sample trips | Turn on CAPTCHA for anonymous sign-ins and delete anonymous users older than a few days |
| S-7 | Info | Supabase Auth settings (email confirmation, password strength, leaked-password protection, redirect URL allow list) are not visible from the code | Owner to confirm in the Supabase dashboard |

No critical or high-severity issue was found.

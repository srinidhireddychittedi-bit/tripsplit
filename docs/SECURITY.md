# Security

This is based on the code and migrations on `main`. "Tested" means an automated test in `tests/db` runs
the real migrations as different users and checks the behaviour (see [TESTING.md](TESTING.md)). An
earlier read-only audit with more detail is in [SECURITY_AUDIT.md](SECURITY_AUDIT.md).

## Model in one paragraph

The browser only ever holds the Supabase **publishable** key, so it can do only what Postgres allows
the signed-in user to do. Postgres allows reading a trip's rows only to that trip's members (Row
Level Security). It allows no direct writes at all: every change is a `SECURITY DEFINER` function
that checks who is calling and what they may do. The Next.js layer validates input and hides
controls, but it is not trusted for authorization.

## Authentication (Supabase Auth)

- Email and password, 8–72 characters, checked by Zod in `src/features/auth/schema.ts` and by Supabase.
  Passwords go only to Supabase Auth; the app never stores or logs them.
- Sessions are cookies managed by `@supabase/ssr`. `src/proxy.ts` refreshes them on each request.
- **Demo:** "Explore demo" uses Supabase anonymous sign-in. There is no shared demo account or
  password in the code.
- **Password reset:**
  - The same message is shown whether or not the email is registered.
  - Only rate-limit errors are shown to the user.
  - The reset page works only with a recovery session less than an hour old.
  - After a new password is set, every session is signed out (`signOut({ scope: "global" })`).
- **Redirects:** every `next` parameter passes through `safeRedirectPath`, which keeps it on this site
  (tested against `//host`, `/\host`, tabs, `javascript:` and absolute URLs).

## Row Level Security

- RLS is enabled on all 11 tables. Every policy is a `select` policy. There are no `using (true)`
  policies and no insert, update or delete policies.
- Read policies call `private.is_trip_member(trip_id)`, a `SECURITY DEFINER` helper, which avoids
  recursive policies on `trip_members`.
- Invitations are readable only by that trip's admins (`private.is_trip_admin`).
- Profiles are readable by their owner and by people who share a trip with them.
- **Grants:** migration `0002` revokes Supabase's default rights from `anon` and `authenticated`, then
  grants only `select`. The one exception is `update (display_name, avatar_url)` on a user's own
  profile.

Tested: for each table an outsider gets no rows, a signed-out visitor gets no rows, and direct writes
are refused even for the trip's admin (`security.test.ts`, 54 tests).

## Database function authorization

The 21 public functions follow the same pattern:

- `SECURITY DEFINER` with `set search_path = ''`, so a caller cannot redirect names to their own objects.
- The caller comes from `auth.uid()` (`private.require_user()`), never from a parameter.
- Membership, role, trip status (open or closed) and demo status are checked inside the function.
- The trip row is locked (`select … for update`) and the caller's expected version is compared;
  an out-of-date request gets `version_conflict`.
- Execution is granted to signed-in users only. The `private` helpers are revoked from API roles.

Tested: `route-close.test.ts` checks the grants and fixed search path of the newer functions;
`security.test.ts` checks that private helpers are not exposed.

## Admin and Member permissions

| Action | Member | Admin | Someone who left |
|---|---|---|---|
| Read the trip, route, expenses, balances | Yes | Yes | Yes (read-only) |
| Add expenses; edit or delete their own | Yes | Yes | No |
| Edit or delete anyone's expense | No | Yes | No |
| Include someone outside their dates (override, with reason) | No | Yes | No |
| Edit the route | Yes | Yes | No |
| Create or revoke invitations | No | Yes | No |
| Change roles, mark someone left, correct times (with reason) | No | Yes | No |
| Change trip name and dates | No | Yes | No |
| Close or reopen the trip | No | Yes (active admin) | No |

- A trip always keeps at least one admin.
- A closed trip refuses changes to expenses and the route.

Tested in `security.test.ts`, `members.test.ts`, `journey.test.ts` and `route-close.test.ts`.

## Invitation security

- **Keys:** each invitation has a 10-character code (50 random bits from `gen_random_uuid()`, mapped
  without bias onto 32 symbols) and a 32-hex-character token (a random UUID).
- **One live invitation per trip:** creating one revokes the previous one, and admins can revoke it.
- **Expiry:** the UI offers 1, 7 (default) or 30 days, or no expiry.
- **Joining:** expired, revoked, replaced and wrong keys are refused (tested). Joining twice is harmless.
- **Previews:** `get_invitation_preview` shows only the trip name, dates and head count.
- **Referrer:** the invitation page sets `referrer: no-referrer`, so the key does not leak to other sites.
- **Demo users** cannot create or use invitations, cannot join real trips, and cannot be seen by real
  users (tested).

## Expense access

- Only members of the trip can read its expenses, participants and shares.
- Writes go only through `save_expense` and `delete_expense`, which check:
  - the caller is a current member
  - a member may change only their own expenses
  - the trip is open
  - the version is current
  - shares are whole paise and add up to the total
  - an "equal" split really is equal
  - nobody is listed twice
  - only an admin may include someone outside their dates
- A deferred database constraint refuses to commit unbalanced shares even for the database owner (tested).
- A retried create with the same id does not create a duplicate (tested).

## Payment confirmation

- Settlements are stored only when an admin closes the trip with a plan that clears every balance
  exactly, against the ledger version the admin saw.
- `set_settlement_paid`:
  - The payer, the receiver or an admin may mark a payment as paid. Only the receiver or an admin may undo it.
  - A payment is recorded once, never for more than is still owed, and marking or undoing it changes no
    expense or membership data (tested in `route-close.test.ts`).
- The app records payments only; it never moves money.

## Environment variables and secrets

- **Browser:** only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` reach it.
  Both are read in one place, `src/lib/env.ts`.
- **Server only:** `LOCATIONIQ_API_KEY` (optional) is read only in server code.
- **Service-role key:** not used anywhere in the application.
- **Files:** `.env.local` is in `.gitignore`. `.env.example` holds placeholders only.
- **Logs:** `src/server/log.ts` writes short event names and error codes, never passwords, tokens or
  form contents.
- **Raw HTML:** the only `dangerouslySetInnerHTML` is the fixed theme script, which contains no user input.

## Limitations

| Item | Detail |
|---|---|
| No security headers | No Content-Security-Policy or `frame-ancestors` in `next.config.ts`, so pages could be framed by another site |
| Past expiry accepted by the database | `create_invitation` accepts an expiry already in the past if called directly (the UI cannot send one). The invitation is then unusable, but the previous one is revoked. A test records this as a finding |
| Invitation keys stored in plain text | Readable only by that trip's admins, so they can re-share the link |
| Departed members keep read access | Including costs added after they left. Kept for history; a product decision |
| No rate limit on place lookup | Any signed-in user, including a demo user, can use it. The service is throttled to one request a second per server, so abuse affects availability, not data |
| Demo accounts not cleaned up | Anonymous accounts and their sample trips accumulate; there is no CAPTCHA |
| Not verified from code | Supabase Auth dashboard settings (email confirmation, leaked-password protection, redirect allow list) |
| Dependency audit | `npm audit` could not reach the advisory service when last tried; not run |

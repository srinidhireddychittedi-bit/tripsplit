# Deployment

**Live:** https://tripsplit-77jn.vercel.app (Vercel project `tripsplit-77jn`, deploys from `main`).
Database: Supabase project `supabase-indigo-anchor` (Mumbai); migrations applied through the SQL
Editor from 7 Dec 2026, so **apply new migrations the same way**, not with `db push`.
Server functions run in `bom1` (`vercel.json`), next to the database.

## 1. Supabase

1. [Create a project](https://supabase.com/dashboard) (Mumbai region).
2. Apply the schema. Either paste all migrations into **SQL Editor** and run once:
   ```bash
   cat supabase/migrations/*.sql | pbcopy
   ```
   or use the CLI (`npx supabase login`, `npx supabase link`, `npx supabase db push`).
   Pick one method and stay with it; `db push` does not know about SQL pasted by hand.
3. **Authentication → Sign In / Providers**
   - Turn **Confirm email** off. The built-in mailer allows only about 2 emails an hour, so
     evaluators could not complete sign-up.
   - Turn **Allow anonymous sign-ins** on (used by "Explore demo").
   - Set the minimum password length to 8, matching the app.
4. **Project Settings → API**: copy the Project URL and the **publishable** key. Never use the
   secret or service-role key; the app does not need it.

## 2. Local

```bash
cp .env.example .env.local
```

Fill in the two values, then `npm run dev`.

## 3. Vercel

1. Push the repository to GitHub.
2. In Vercel, **Add New → Project**, import the repository (framework: Next.js, no overrides).
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Production and
   Preview. They are baked in at build time, so redeploy after changing them.
4. Deploy. In Supabase **Authentication → URL Configuration** set the Site URL to the Vercel URL,
   and add `https://<your-domain>/auth/confirm**` to **Redirect URLs** (password reset links
   land there; a URL not on this list is replaced by the Site URL and the reset fails).
5. In **Authentication → Emails → Reset password**, set the subject and body from
   `supabase/templates/recovery.html`. Its link carries a one-time `token_hash` that the app
   verifies, so it also works when opened on another device. The default template still works,
   but only in the browser that asked for the reset.

After this, every push to `main` deploys to production. Push only after the checks pass.

## 4. Smoke test the public URL

- [ ] Landing page loads, with no "no Supabase settings" notice
- [ ] Register, land on the dashboard, reload (still signed in), sign out
- [ ] Sign in again
- [ ] Private window: **Explore demo** shows the Rajasthan Trip
- [ ] `/dashboard` while signed out redirects to login
- [ ] A `/join/...` link survives login or registration
- [ ] Create a trip, invite a second account, change its role, correct a time, leave

## Availability

- Supabase **Free** projects can be paused after 7 days of low activity, and are resumed by hand
  from the dashboard. Paid plans are not paused. Do not rely on keep-alive pings: upgrade to Pro if
  the evaluation runs longer than a week, and otherwise open the live site daily.
- Default limits are per IP: 30 anonymous sign-ins per hour and 30 sign-ups per 5 minutes
  (**Authentication → Rate Limits**). Many evaluators behind one network could hit them.
- Anonymous demo users are never deleted automatically, and CAPTCHA is not set up. After the
  event, remove demo data in the SQL Editor:
  ```sql
  delete from public.trips where is_demo;
  delete from auth.users where is_anonymous;
  ```

Sources: [pausing](https://supabase.com/docs/guides/platform/free-project-pausing),
[rate limits](https://supabase.com/docs/guides/auth/rate-limits),
[anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) (read 7 Dec 2026).

## Release checklist (8 December 2026)

Checked from the repository and the live site; items marked **owner** need the
Supabase or Vercel dashboard, which the code cannot see.

| Item | Status |
|---|---|
| Build, lint, typecheck, tests | Pass locally (see `docs/QA_REPORT.md`) |
| Vercel region | `bom1` (Mumbai) via `vercel.json`, next to the Supabase project |
| Node version | 24 (`.nvmrc`, `engines`) |
| Environment variables | Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are read; **owner** to confirm both are set for Production and Preview in Vercel, and that no secret key is set as `NEXT_PUBLIC_*` |
| Secrets in client bundle or git | None found |
| Migrations | `0001`–`0004`, `0006`, `0007` applied (no `0005` was ever created). `0009` (membership dates, trip settings) is **new: apply it before deploying this code**. `supabase/proposed/` is **not applied** and awaits review |
| Auth redirects | Signed-out visits to app pages go to `/auth/login?next=…`; invitation links keep their key through sign-in |
| Auth settings | **owner**: Site URL and redirect URLs list the production domain; email confirmation and leaked-password protection as intended; anonymous sign-ins on (the demo needs them), ideally with CAPTCHA |
| HTTPS | HSTS with preload is served |
| Security headers | Not set (finding S-1 in `docs/SECURITY_AUDIT.md`); needs approval |
| Errors | Route error page shows a reference that matches the server log; `global-error.tsx` covers a failing root layout |
| Logging | `src/server/log.ts`: one JSON line for failed trip and expense actions (error code only) and failed place lookups (status only) |
| Console | No errors, page errors or unhandled rejections on 13 production views |
| Performance | See `docs/PERFORMANCE.md`; the globe and land outlines load only when shown |
| Database reset or destructive migration | None planned; do not run any |

Needs the owner's approval before release: security headers (S-1), invitation
expiry (S-2, a migration), the coordinates migration in `supabase/proposed/`,
and the push and deploy themselves.

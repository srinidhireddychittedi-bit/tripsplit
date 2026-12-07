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
   - Turn **Allow anonymous sign-ins** on (used by "Try the demo").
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
4. Deploy. In Supabase **Authentication → URL Configuration** set the Site URL to the Vercel URL.

After this, every push to `main` deploys to production. Push only after the checks pass.

## 4. Smoke test the public URL

- [ ] Landing page loads, with no "no Supabase settings" notice
- [ ] Register, land on the dashboard, reload (still signed in), sign out
- [ ] Sign in again
- [ ] Private window: **Try the demo** shows the Rajasthan Trip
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

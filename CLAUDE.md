# TripSplit

Collaborative group trip planner and expense settlement web app for the GDG IIT Patna × Hack2Skill
hackathon (solo; submission 8 December 18:00 IST). Four capabilities: **Plan** (multi-stop route with
travel modes), **Collaborate** (invite, Admin/Member, late joiners, early leavers), **Track** (shared
expenses), **Settle** (balances, analytics, minimal transfers).

Status: Task 1 done and live at https://tripsplit-77jn.vercel.app (Supabase `supabase-indigo-anchor`; push to `main`
deploys). Task 2 done: all money, split, balance, settlement and route rules are in `src/domain` — use them,
do not re-implement. Import from `@/domain`. Task 3 done: trips, invitations, roles,
leaving and audited time corrections. Expenses, balances, settlement suggestions and
charts are done, as are the route editor, trip close and marking settlements paid (migration 0006
is applied), and 0007 (inherited travel mode, payment guards) is applied too. Live updates are polling of `trips.revision` (every 10 s); password reset is built.

## Read before changing things

- `docs/BUSINESS_RULES.md` — invariants (money, eligibility, settlement, route, concurrency, roles)
- `docs/DATA_MODEL.md` — schema
- `docs/ARCHITECTURE.md` — layers, decisions, security, design, open decisions
- `docs/IMPLEMENTATION_PLAN.md` — task order
- `docs/TESTING_STRATEGY.md`
- `docs/DEPLOYMENT.md` — setup, deploy and smoke test
- `docs/DESIGN_DIRECTION.md` — the visual direction (first version built); read before UI work

## Stack

Next.js 16 App Router, React 19, TypeScript (strict), Tailwind CSS 3.4, shadcn/ui, Lucide,
Supabase (Postgres, Auth, Realtime, RLS). Deploy: Vercel. Node 24 (`.nvmrc`).
Next 16 uses `src/proxy.ts`, not `middleware.ts`.

## Layout

`src/app` routes · `src/features/<name>` feature UI, actions, schemas · `src/domain` pure logic ·
`src/server` database access and authorization · `src/components` shared UI · `src/lib` helpers ·
`supabase/migrations` SQL. Import alias `@/*` → `src/*`.

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm run build
npm test           # domain tests and database tests on embedded Postgres
npm run bench      # settlement timings
npm run test:live  # isolation checks against the connected Supabase project
npm run db:types   # regenerate src/types/database.ts after changing migrations
```

On the owner's machine Node is at `~/.local/node-v24/bin`; add it to `PATH` if `node` is not found.
Port 3000 may be taken by another program; Next then picks the next free port.

## Financial invariants

- Integer minor units only (paise). **No floating-point money arithmetic.**
- `sum(shares) = expense total`; `sum(net balances) = 0`; `net = paid - consumed`.
- Eligible when `incurred_at >= joined_at && (left_at == null || incurred_at < left_at)`.
  Date-only costs count the joining and departure days (trip time zone). Overrides are admin-only and audited.
- Shares are historical snapshots; membership changes never rewrite them.
- Settlement is exact up to 20 open balances, else greedy and never called minimal; every plan is verified.
- Transfers are positive, between different members, and zero all balances.
- Money is computed by deterministic code, never by an LLM.

## Security

- RLS on every table; no permissive policies. Writes to financial data only through SQL functions.
- Check authorization on the server and in the database; never trust the client.
- Never use or expose the service-role key in application code. Secrets only in `.env.local`.
- Never commit credentials; keep `.env.example` as placeholders.

## Conventions

- Server Components by default; `"use client"` only for interactivity.
- Validate every Server Action input with Zod.
- Keep components small; no money logic in components.
- Files `kebab-case`, components `PascalCase`; database `snake_case`.
- Pass the expected `version` on updates and surface conflicts to the user.
- Add a dependency only when the code using it is being written.
- Schema changes are new migration files once the hosted database exists; never edit applied ones.
- Deploy to production after each task's checks pass.
- Tests sit next to domain code as `*.test.ts`. Do not report a check as passing unless it was run.

## Key decisions

Origin and destination are the first and last route stops. `expense_participants` records who took
part, `expense_shares` what each owes. Demo = anonymous user plus private sample trip. Realtime
(not built yet) will listen to `trips.revision` only. `cacheComponents` is off.

# TripSplit

Plan a multi-stop group trip, track shared expenses and settle up with as few payments as possible.
Built for the GDG IIT Patna × Hack2Skill hackathon.

**Live:** https://tripsplit-77jn.vercel.app

> **Status:** working: accounts, a private demo, trips, invitations, Admin/Member roles, leaving and
> audited time corrections, expenses (equal and exact splits), balances, settlement suggestions,
> spending charts, route editing, closing a trip and marking payments. Not built yet: live sync.

## Features

- Multi-stop route: add, edit, reorder and remove stops, with times, notes and travel modes; a stop
  inserted between two others keeps their travel mode on both legs
- Close a trip, mark payments as paid (recorded once, never more than is owed), reopen it
- Invite by link or join code; Admin and Member roles; late joiners and early leavers
- Expenses with category, payer and participants; equal or exact split to the paisa; fixed costs
- Admin override, with a reason, for charging someone outside their membership
- Balances and the fewest payments needed to settle
- Totals, paid and consumed per person, spending by category and by day
- A travel-journal look: postcards, postmarks, ticket-style payments and a small monkey companion
- A drawn route map on the home and trip pages; **Watch the journey** loads an animated globe that
  turns to your places and draws the route one stop at a time. It also appears while creating a trip

## Beyond the brief

- One-click private demo: a throwaway account with its own sample trip, so no shared password
- Every database change goes through a function that re-checks the caller; no direct table writes
- Two people editing at once get a warning instead of silently overwriting each other
- Membership time corrections and charge overrides need a reason and are recorded
- The database re-checks that settlement payments clear every balance before closing a trip
- Retrying an expense submission cannot create a duplicate
- Automated tests run the SQL migrations on an embedded Postgres, including access rules

## Screenshots

Taken from the live demo with sample data.

Route, expenses, balances and summary:

<p>
  <img src="docs/screenshots/route.jpg" alt="The trip with its drawn route" width="200">
  <img src="docs/screenshots/expenses.jpg" alt="Shared expenses" width="200">
  <img src="docs/screenshots/balances.jpg" alt="Suggested payments" width="200">
  <img src="docs/screenshots/summary.jpg" alt="Paid and consumed per person" width="200">
</p>

## Tech stack

Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui, Supabase (Postgres, Auth), d3-geo with
Natural Earth land shapes (via `world-atlas`) for the globe.

## Performance

The globe and its map data are downloaded only when asked for. Measurements and remaining
bottlenecks: [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

## Maps and privacy

Stop names are looked up with [Nominatim](https://nominatim.org/), using
© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Only the place name is sent,
from the server, cached and at most once a second per server instance.
The drawn map keeps stop positions true; its hills and contour lines are decoration. No key is needed. The globe
shows land only, no borders. On the close-up map the trees, hills and boats
are decoration, not real features. Coordinates are not saved, and if a name is not found or the service
is down, the trip works as before.

**Declared boilerplate:** this project started from the official Next.js
[`with-supabase` example](https://github.com/vercel/next.js/tree/canary/examples/with-supabase).

## Setup

Requires Node 24.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local`, then:

```bash
npm run dev
```

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable (browser-safe) key |

Without these the public pages load but sign-in and protected pages do not work. Database setup,
deployment and limits: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

```bash
npm test
```

## Security and demo access

Row Level Security hides each trip from non-members, and all changes go through database functions
that check the caller. "Explore demo" gives each visitor a throwaway account and a private sample
trip, so no demo password exists.

## Known limitations

- No password reset (it depends on email delivery).
- No CAPTCHA or automatic cleanup for demo accounts.
- Payments are only recorded; the app does not move money.
- Changes by others appear on reload.
- The map takes the best match for a name. If it picks the wrong place, add the state or country to
  the stop's name. It does not suggest sights along the way.
- Each person has one membership window per trip; an admin puts a returning person back.

## Late joiners, early leavers and settlement

- A person is charged only for expenses from the time they joined until the time they left. An
  expense with a date but no time counts on both the joining and leaving days.
- An admin can charge someone outside that window, with a reason, which is recorded.
- Later changes to membership never rewrite the shares of expenses already saved.
- Fixed costs (such as a booking) are split between the people explicitly chosen.
- Amounts are whole paise. In an equal split, leftover paise go one each to the first members in a
  fixed order, so shares always add up to the total.
- Balances are paid minus share, adjusted by payments marked as made. Settlement works on these net
  balances and finds the fewest payments for up to 20 people with open balances; larger groups use
  a quick method that is not claimed to be minimal.

Details: [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md).

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Data model](docs/DATA_MODEL.md) ·
[Business rules](docs/BUSINESS_RULES.md) · [Plan](docs/IMPLEMENTATION_PLAN.md) ·
[Testing](docs/TESTING_STRATEGY.md) · [Deployment](docs/DEPLOYMENT.md)

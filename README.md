# TripSplit

Plan a multi-stop group trip, track shared expenses and settle up with as few payments as possible.
Built for the GDG IIT Patna × Hack2Skill hackathon.

**Live:** https://tripsplit-77jn.vercel.app

> **Status:** early build. Working: registration, login, a private demo trip,
> trip creation, invitations, Admin/Member roles, leaving and audited time corrections. Route
> editing, expenses and settlement screens are next.

## Features (built and planned)

- Trips with origin, destination, any number of stops and a travel mode for each leg
- Invite by link or join code; Admin and Member roles; late joiners and early leavers
- Equal and exact splits, fixed costs, paise-exact rounding
- Live balances, category and day-wise charts, minimised settlement

## Tech stack

Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui, Supabase (Postgres, Auth, Realtime).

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
that check the caller. "Try the demo" gives each visitor a throwaway account and a private sample
trip, so no demo password exists.

## Known limitations

- No password reset (it depends on email delivery).
- No CAPTCHA or automatic cleanup for demo accounts.
- Itinerary editing, expenses, balances and settlement screens are not built yet.
- Each person has one membership window per trip; an admin puts a returning person back.

## Late joiners and settlement

By default a person is charged only for expenses dated from their join time until their exit time;
an admin can override this explicitly. Settlement works on net balances and finds the minimum
number of payments for up to 20 people with open balances. Details:
[docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md).

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Data model](docs/DATA_MODEL.md) ·
[Business rules](docs/BUSINESS_RULES.md) · [Plan](docs/IMPLEMENTATION_PLAN.md) ·
[Testing](docs/TESTING_STRATEGY.md) · [Deployment](docs/DEPLOYMENT.md)

## Still to add before submission

Live URL, extra-features list, screenshots.

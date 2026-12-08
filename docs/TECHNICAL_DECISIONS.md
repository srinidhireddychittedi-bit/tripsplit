# Technical decisions

Why the code is the way it is, and what each choice costs. Numbers come from the sources named next to them.

## Money as integers

**Decision.** Every amount is an integer number of minor units (paise for INR): `bigint` in Postgres,
a safe-integer `number` in TypeScript. The exponent comes from the currency (INR 2, JPY 0, KWD 3).
`MAX_AMOUNT_MINOR` is 10¹², far below `Number.MAX_SAFE_INTEGER`.

**Why.** Money is the core of the product, and binary floating point cannot represent most decimal
amounts. With integers, "shares add up to the total" and "balances sum to zero" are exact equalities,
so the code can refuse anything that breaks them instead of rounding it away.

**Trade-off.** A trip has one currency. Converting between currencies would need rates and a
rounding policy, and is not built.

## No floating point in parsing

`parseAmount` (`src/domain/money.ts`) splits the typed **string** at the decimal point and builds the
integer from the digits. It never does `parseFloat(x) * 100`, which turns `"1.15"` into 114.999…; the
tests include such values.

The parser is strict. It refuses `1e3`, `+5`, three decimals for INR, and misplaced commas
(`"1,5"`). It accepts Indian grouping (`"1,00,000"`). Strictness costs a little convenience,
but it never guesses what someone meant.

`addMinor` and `subtractMinor` refuse results that are not safe integers.

## Expense splitting

- **Equal:** `splitEqual` divides with integer arithmetic. The remainder (always fewer paise than
  people) goes one paisa each to the first people in id order. Shares differ by at most one paisa and
  always sum to the total (checked for every total from 1 to 500 paise and groups of 1 to 7).
- **Exact:** `splitExact` accepts the amounts as entered, zero included. If they do not add up, it
  reports the difference and **never adjusts** them, because silently moving a paisa to someone is a
  decision the user should make.
- **Snapshots:** shares are stored with each expense. A later membership correction never rewrites
  past expenses. Corrections affect only what the eligibility check reports from then on (tested in
  `members.test.ts`).

## Deterministic rounding

The leftover paise go to the first people in plain code-unit order of their ids (`compareIds`), not
locale order and not input order. The same expense therefore gives the same shares on every machine
and in every browser, and the database function `save_expense` can check that an "equal" split really
is equal.

The cost is that the same person can receive the extra paisa repeatedly. This is at most one paisa per
expense and is visible in the shares.

## Settlement optimisation

**Goal:** the fewest payments that clear every net balance.

- **Exact, up to 20 people with open balances.** A group of *k* people whose balances sum to zero
  needs *k − 1* payments. So the fewest payments come from splitting people into as many zero-sum
  groups as possible. `settle` finds this with dynamic programming over subsets, about *n · 2ⁿ* steps.
- **Budget in steps, not time.** `DEFAULT_MAX_OPERATIONS = 20 · 2²⁰` (about 21 million). The amount of
  work is known before starting, so a result never depends on how fast the machine is.
- **Above 20, or over budget:** exact opposite pairs are cleared first, then the largest debtor pays
  the largest creditor. This is fast, and the result is marked `isMinimal: false`, so the UI never
  calls it "fewest". `HARD_LIMIT = 24` stops the exact tables from needing hundreds of megabytes.
- **Verified:** every plan passes `verifySettlement` (positive amounts, two different people, all
  balances zero) before it is shown. `close_trip` checks the same in SQL before storing it.
- **Evidence:** the result matches a brute-force minimum on 600 random groups; the input order does not matter.
- **Timings:** one benchmark run on the owner's Mac on 7 December ([TESTING_STRATEGY.md](TESTING_STRATEGY.md)):
  - 0.3 ms (8 people), 1.9 ms (16), 7.1 ms (20)
  - 2.7 ms for 200 people with the greedy method

## Route management

- Stops are an ordered list. Legs (`route_segments`) are stored separately, so each leg can carry a
  travel mode. After every change the legs are rebuilt as exactly one per consecutive pair:
  - pairs that stay together keep their mode
  - a stop inserted into a leg gives both halves that leg's mode
  - new end legs have no mode
- The same rules exist in SQL and in `src/domain/route.ts`. `route-close.test.ts` runs both through a
  sequence of changes and compares the results.
- **Custom places:** names are free text. A position is shown only if the lookup service returned
  it for that name, and the server remembers only positions it served itself. A name like "Auntie's
  House" is kept and listed beside the map, never given a made-up point.
- **Not yet:** coordinates are not stored with stops (the migration is drafted in `supabase/proposed`),
  so the map looks names up after the page loads, from a server-side cache.

## Map and globe loading

- **Route sketch:** `RouteSketch` is an SVG rendered on the server. It needs no client JavaScript and
  shows even if the lookup service is down.
- **Globe:** the canvas globe (d3-geo plus Natural Earth land data, about 190 KB) is behind
  `LazyGlobe`, a `next/dynamic` import with `ssr: false`. It downloads only when someone presses
  **Watch the journey**.
- **Painting:** the finished map is painted once to an offscreen canvas and then copied. Animation
  stops when the globe is off-screen.
- **Place lookups:**
  - Done on the server, throttled to one request every 1.1 s for Nominatim, as its policy asks, and
    cached.
  - Suggestions while typing use LocationIQ if a key is set (requests 550 ms apart), otherwise Photon
    (1 s apart). Answers are kept for up to 47 hours.
  - If the service is busy, the field searches when the person leaves it.

## Reduced motion

- Decorative CSS animations (page fade, monkey hop, twinkling artwork) live inside
  `@media (prefers-reduced-motion: no-preference)`. With reduced motion they do not run at all.
- Button lift and press effects use Tailwind's `motion-safe:` variants.
- The globe checks `prefers-reduced-motion: reduce` and then draws the finished route without the flight.

## Performance

These are measured changes from [PERFORMANCE.md](PERFORMANCE.md): a local production build, a
throttled phone profile, one run per page.

| Change | Effect |
|---|---|
| Globe no longer animates on page load | Home main-thread blocking 5.5 s → 0.01 s; first paint 1.57 s → 0.68 s; 443 → 258 KB |
| Trip page without the globe by default | Main-thread blocking 1.9 s → 0 s; idle CPU 78% → 0% |
| Loading state inside a trip | Tab press to visible response 222–688 ms → 3–21 ms |
| Parallel data fetching on pages that fetched in sequence | Fewer round trips (not measured on its own) |
| Zod kept out of client forms (`categories.ts` is Zod-free) | Smaller client bundles |

Other choices:

- **Region:** the Vercel functions run in Mumbai (`bom1`), next to the database.
- **Live updates:** they poll one integer every 10 seconds, and only while the tab is visible.
- **Balances:** they are calculated when the page loads, not stored, so they cannot go stale.

**Known costs:**

- The first visit after a quiet period takes a few seconds while the server starts.
- Looking up new place names is limited to one per second.
- The framework script is about 160 KB compressed on every page.

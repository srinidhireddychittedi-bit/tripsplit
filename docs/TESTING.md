# Testing

Every count below comes from `npx vitest run` on commit `7c11a2f` plus this documentation change,
run on 8 December 2026. CI (`.github/workflows/ci.yml`) runs the same suite on every push to `main`.

## Results

| | Count |
|---|---|
| Test files | 34 (33 ran, 1 skipped) |
| Tests passed | **322** |
| Tests failed | 0 |
| Tests skipped | 1 (settlement timing benchmark, runs only with `npm run bench`) |
| Lint (`npm run lint`) | passes, no warnings |
| Typecheck (`npm run typecheck`) | passes |
| Production build (`npm run build`) | succeeds |
| Coverage | **not measured**: no coverage tool is installed |

## Framework and organisation

- **Vitest 5** for every automated test.
- **PGlite 0.6**, Postgres compiled to WebAssembly, for database tests. They apply the real
  migrations from `supabase/migrations` to an in-memory database with Supabase-like roles
  (`anon`, `authenticated`), default grants and a stubbed `auth.uid()`. Each test acts as a specific
  user. No Supabase project or network is needed.

| Location | Kind | Tests |
|---|---|---|
| `src/domain/*.test.ts` | Unit tests of the financial engine and route rules | 89 |
| `src/lib/*.test.ts` | Unit tests of date handling and redirect safety | 15 |
| `src/features/**/*.test.ts` | Unit tests of feature modules (auth, balances, map, route) | 50 |
| `tests/app/*.test.ts` | App-layer tests: form schemas, actions, page rules, map helpers | 52 |
| `tests/db/*.test.ts` | Integration tests: real migrations, RLS and SQL functions as different users | 116 |
| `tests/bench` | Settlement timing benchmark (skipped in `npm test`) | 1 skipped |

## Unit tests

Pure functions are tested with exact values, plus invariants checked over many generated inputs.

**Money** (`money.test.ts`, 26 tests)
- Parsing from the typed string, including amounts where float maths goes wrong (`"1.15"` → 115,
  `"4.35"` → 435) and Indian grouping (`"1,00,000"`).
- Rejections: empty, negative, `+5`, `1e3`, three decimals, misplaced commas, zero, and over the maximum.
- Per-currency decimals (JPY 0, KWD 3).

**Splitting** (`splitting.test.ts`, `ledger.test.ts`, `engine.test.ts`)
- ₹100 over three gives 3334 / 3333 / 3333, with the extra paisa going to the first id. ₹0.02 over three gives 1 / 1 / 0.
- The order people are listed in does not change the result.
- For every total from 1 to 500 paise and every group size from 1 to 7, shares sum exactly and differ by at most one paisa.
- An exact split reports the shortfall or excess and never adjusts amounts. Negative, fractional,
  duplicate, empty and zero-total inputs are refused.

**Eligibility** (`ledger.test.ts`, `engine.test.ts`)
- One millisecond before and at the exact join and departure instants, across time zones.
- Date-only costs include both the joining and departure days in the trip's zone.
- Rejoin gaps, and overrides that must match person, expense and reason.

**Balances**
- The payer is never in debt to themselves; people outside a split are untouched.
- Payments already made reduce what is outstanding.
- Figures that do not add up are refused.

**Settlement** (`settlement.test.ts`, `engine.test.ts`)
- Everyone square and circular debts need no payments.
- Groups that largest-first matching handles badly are solved.
- Results match a brute-force minimum on 600 random groups of up to 7.
- The input order does not matter.
- Exactness holds at the 20-person limit, with the greedy fallback above it never called minimal.
- Unbalanced input is rejected.
- Over random whole trips: shares equal totals, balances sum to zero, and the plan clears them.

**Brief's sample scenario** (`ledger.test.ts`)
- Neha, who joins on day 4, is charged only for the scooters.
- The trip settles in three payments.

**Route** (`route.test.ts`, 7 tests)
- Inserting a stop replaces only the leg it interrupts, and both halves keep its travel mode.
- New origin or destination legs have no mode.
- Removing a stop joins its neighbours.
- A reversed pair counts as a new leg.
- After any operation there is exactly one leg per consecutive pair.
- Invalid edits are refused.

**Places** (`places.test.ts`, `suggest.test.ts`, `picked.test.ts`, `geometry.test.ts`)
- Ambiguous names keep one match per region.
- Impossible coordinates are dropped instead of guessed.
- Unknown names become custom places without a position.
- Shops and restaurants are skipped.
- A position is remembered only if the server returned it, never one supplied by a form.
- Service failures fall back.
- Map framing works across the date line.

**Utilities**
- `datetime.test.ts`: converting to and from the trip's time zone, including either side of a
  daylight-saving change.
- `safe-redirect.test.ts`: `//host`, `/\host`, tabs, `javascript:` and absolute URLs are all sent home.

**Validation and page rules** (`tests/app`)
- Expense form: messages, versions, categories and ids.
- New trip and time-correction forms.
- Route forms: blank place, departure before arrival, unknown travel mode.
- Which payment buttons each role sees.
- The close and reopen actions refuse non-admins before reaching the database.

## Integration tests (`tests/db`)

These run the real SQL as different users.

- **`security.test.ts` (54 tests)**
  - For each of the 11 tables: an outsider reads nothing, a signed-out visitor reads nothing, and
    even an admin cannot write directly.
  - Private helpers are not exposed.
  - Invitations are visible to admins only.
  - Expenses: unbalanced, fractional, uneven "equal" and stale writes are refused; a retried create
    is not duplicated.
  - At least one admin is always kept.
  - Demo visitors are isolated from real trips and users.
- **`journey.test.ts` (17 tests)**: one trip across five accounts. Creation, invitation, joining
  (twice harmlessly), shared view, edits by others, late joiner, early leaver, exact paisa splits,
  invalid input, member limits, closing, payments confirmed once, and history kept. It also covers
  expired, revoked and replaced invitations, and two edits from the same version (one wins, one is refused).
- **`route-close.test.ts` (20 tests)**
  - Route: the SQL agrees with `src/domain/route.ts` through a run of changes; stale versions are refused.
  - Closing: only a plan that clears balances exactly can be stored, and only by an admin who saw the
    latest figures.
  - Payments: recorded once, never more than owed, and only by the right people.
- **`members.test.ts` (15 tests)**: roles, leaving, audited time corrections that never rewrite shares,
  invitations, and date-only parity with the engine.
- **`dates-settings.test.ts` (6)**, **`demo.test.ts` (3)**, **`domain-parity.test.ts` (1)**: planned
  membership dates, trip settings, the demo trip, and the database agreeing with the domain code.

## End-to-end and manual testing

There are **no browser end-to-end tests in this repository**. Playwright is not installed.

What was done outside the automated suite, during development:

| Check | How | Status |
|---|---|---|
| Full journey in a browser (sign-up of two accounts, trip, stops, place search, expense, balances, close, payment) | A headless-Chrome script against a local production build and a local Supabase stack; the script is not committed | 42 of 42 steps passed on 8 December, before the latest test-only commit |
| Password reset | The same method, with local email capture | 28 of 28 steps passed |
| Demo, page loads and mobile layout on the live site | Headless Chrome at 360, 390 and 414 px, light and dark | Passed ([QA_REPORT.md](QA_REPORT.md)) |
| Password reset email on the live site | By the owner, Gmail in the same browser | Worked |
| `npm run test:live` (isolation against a hosted project) | Exists in `tests/live-isolation.mjs` | **Not run** for this report |

## Not verified

- Supabase Auth itself (email confirmation, rate limits, password strength settings) in automated
  tests. The database tests stub `auth.uid()`.
- Two people editing at exactly the same moment. PGlite runs one statement at a time, so the
  conflict test is serialised. The protection is the version check plus a `for update` lock on the
  trip row.
- A screen-reader pass and a keyboard-only pass of every page (see [ACCESSIBILITY.md](ACCESSIBILITY.md)).
- Real phones (only emulated viewports).

## Running the tests

```bash
npm test
```

```bash
npm run check
```

```bash
npm run bench -- --disableConsoleIntercept
```

`npm test` needs no environment variables. `npm run check` runs lint, typecheck and tests.

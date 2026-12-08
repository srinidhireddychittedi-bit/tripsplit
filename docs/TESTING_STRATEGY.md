# Testing strategy

> The plan written at the start. For what is actually tested and the current results, see
> [TESTING.md](TESTING.md). Playwright end-to-end tests below were planned but not written.

Current state: `npm test` runs domain tests (`src/domain/*.test.ts`) and database tests (`tests/db`) that apply the real migrations to an
embedded Postgres (PGlite) with Supabase-like roles and default grants. This does **not** exercise
Supabase Auth or the Data API; run the smoke test in DEPLOYMENT.md against a real project.
Playwright is not installed.

## Gates for every task

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm run build
```

```bash
npm test
```

## Levels

**Domain unit tests (Vitest, written).** Money parsing and formatting, eligibility boundaries
(exact join and exit instants, date-only days across time zones, overrides, rejoin gaps), equal and
exact splits, allocation errors, balances, settlement, the independent verifier, route reconciliation,
and the brief's sample scenario.

**Benchmark:** `npm run bench -- --disableConsoleIntercept` (not part of `npm test`). One run on
the owner's Mac, 7 December: 0.3 ms (8 members), 1.9 ms (16), 7.1 ms (20), 49.7 ms (22, raised
budget), 2.7 ms (200, greedy). Timings vary between runs.

**Invariant tests over many seeded random inputs:**

- shares sum to the total; equal shares differ by at most one minor unit
- balances sum to zero
- applying the transfers zeroes every balance; all transfers positive and between two people
- exact settlement never uses more transfers than the greedy fallback, and matches a brute-force
  minimum for up to 7 members
- after any route operation there are exactly `n - 1` segments joining consecutive stops

**Database tests (written).** Non-members read nothing; members
cannot write tables directly; non-admins cannot override eligibility or create invitations; stale
versions are rejected; a share total mismatch cannot be committed.

**End-to-end (Playwright), a few paths only.** The brief's sample scenario with two browser
contexts, on a phone-sized viewport.

## Brief Section 5 checklist (evaluators may test these live)

| Scenario | Covered by |
|---|---|
| Joins mid-trip | eligibility unit test, database test, e2e |
| Leaves early | eligibility unit test, database test |
| Split among some people | split and balance unit tests |
| Payer is in the split | balance unit test |
| Uneven amounts | split invariant test |
| Circular debts | settlement unit test |
| Two people editing at once | database version test (done), manual two-browser check |
| Stop added between two stops | route unit test, e2e |
| Travel mode changed | database test, e2e |

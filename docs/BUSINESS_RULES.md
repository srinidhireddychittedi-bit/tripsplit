# Business rules and invariants

These are requirements. Any change that breaks one is a bug. Money and settlement logic is
deterministic code, never LLM output (hackathon rule).

## 1. Money

- Integer minor units everywhere: `bigint` in Postgres, safe-integer `number` in TypeScript.
- Never use floating-point arithmetic for money. No `parseFloat(amount) * 100`.
  Parse the input **string** into minor units (split on the decimal point), reject extra decimals.
- Minor-unit exponent comes from the currency (INR 2, JPY 0, KWD 3).
- Format only at the display edge.
- One base currency per trip.

## 2. Membership eligibility

A member is eligible for an expense by default when

```
incurred_at >= joined_at AND (left_at IS NULL OR incurred_at < left_at)
```

- The interval is half-open: eligible at the exact join instant, not at the exact exit instant.
- Only an admin may include an ineligible member. The participant is stored with `is_override = true`
  and `override_by`, and an `expense.override` activity entry is written.
- Enforced inside `save_expense` (authority); `src/domain/eligibility.ts` mirrors it for UI preselection (a test keeps them in step).
- `joined_at` is set by the server. An admin may correct `joined_at` / `left_at`; audited.

## 3. Historical allocations are snapshots

- Participants and shares are stored when an expense is saved.
- Joining, leaving or editing membership dates **never** rewrites existing shares.
- If a membership change makes an existing share fall outside the window (for example a
  backdated departure), the admin is shown the affected expenses and re-splits them explicitly.

## 4. Allocation

`SUM(share_minor) = amount_minor`, enforced by the domain code and a deferred database trigger.

**Equal split:** `base = total / n` (integer division), `r = total % n`. Sort participants by
member id; the first `r` get `base + 1`, the rest `base`. Deterministic; shares differ by at most
one minor unit.

**Exact split:** each amount is a positive integer; the sum must equal the total exactly,
otherwise the save is rejected (no silent adjustment).

**Fixed costs** (`is_fixed`) use the same two split types with an explicit list of who must pay.

The payer may or may not be a participant. A payer's own share nets out and is never shown as
a debt to themselves.

## 5. Balances

```
net_balance = total_paid - total_consumed            (positive: receivable, negative: payable)
outstanding = net_balance + settlements_sent - settlements_received   (paid settlements only)
```

- Soft-deleted expenses are excluded.
- `SUM(net_balance) = 0` and `SUM(outstanding) = 0` over all members, including those who left.
- Balances are derived, never stored.

## 6. Settlement

Every transfer is positive, between two different members, and no larger than the payer's
outstanding debt or the receiver's outstanding credit. After all transfers every balance is zero.
Circular debts disappear automatically because only net positions are settled.

**Exact algorithm** (up to 18 members with a non-zero balance):

The minimum number of transfers is `n - k`, where `k` is the largest number of disjoint zero-sum
groups the balances can be partitioned into.

1. Order balances by member id.
2. For every bitmask compute `sum[mask]`, and
   `dp[mask] = max over i in mask of dp[mask without i] + (sum[mask] == 0 ? 1 : 0)`.
3. Walk back from the full mask to recover the groups.
4. Settle each group greedily (largest debtor pays largest creditor, ties by member id):
   `size - 1` transfers per group.

Cost is `O(n * 2^n)`: about 4.7 million steps at n = 18.

**Fallback** (more than 18): first settle exact opposite pairs, then greedy largest-to-largest
with ties by member id. At most `n - 1` transfers. Deterministic, but not guaranteed minimal;
the UI must not claim "minimum" in this case.

**Closing a trip:** `close_trip(trip_id, expected_ledger_version, transfers)` re-derives balances
in the database, verifies the transfers zero them, stores them as `pending` and freezes expenses.
Marking a transfer paid is allowed for its sender, its receiver or an admin. Reopening (admin)
discards pending transfers and keeps paid ones.

## 7. Route integrity

- Stop positions are dense `0..n-1`; the first is the origin, the last the destination.
- There is exactly one segment for each consecutive pair: `n - 1` segments.
- Insert, delete, move and reorder run as one database function that renumbers positions and then
  reconciles segments: a pair that is still adjacent keeps its segment (and mode); a pair that no
  longer exists is deleted; a new pair is created with mode "not chosen".
- Example: inserting Ajmer between Jaipur and Pushkar removes Jaipur→Pushkar and creates
  Jaipur→Ajmer and Ajmer→Pushkar for the user to pick modes.

## 8. Concurrency

- All multi-row writes are single Postgres functions (one transaction). The browser never performs
  a sequence of dependent writes.
- Updates pass the `version` the user was editing (`expenses.version`, `trips.version`,
  `trips.route_version`). A mismatch raises a conflict; the UI reloads and shows the latest data.
  Nothing is silently overwritten.
- Functions lock the trip row (`select ... for update`) before changing the ledger or route, so
  checks such as "trip is still active" cannot race.
- New expenses use a client-generated id, making retries idempotent.

## 9. Roles

| Action | Admin | Active member | Member who left |
|---|---|---|---|
| View trip data | yes | yes | yes (read only) |
| Add expense, edit route | yes | yes | no |
| Edit / delete an expense | any | ones they created | no |
| Include an ineligible person | yes | no | no |
| Invitations, roles, membership dates, trip settings, close / reopen | yes | no | no |
| Leave the trip | yes, if another admin remains | yes | — |

A closed trip is read only except for marking settlements paid and reopening.

Demo (anonymous) users are admins of their own sample trip only; they cannot create trips or
create or use invitations.

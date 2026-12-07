# Data model

Status: implemented in `supabase/migrations`, tested in an embedded Postgres and applied to the hosted
Supabase project. The SQL is the source of truth; `npm run db:types` regenerates the TypeScript types.

Conventions

- Primary keys are `uuid default gen_random_uuid()`.
- Timestamps are `timestamptz`; every table has `created_at timestamptz not null default now()`.
- Money is `bigint` in minor units (paise for INR). Column names end in `_minor`.
- Enumerations are `text` with `check` constraints (simpler to migrate than PG enums).
- Child tables carry `trip_id` so RLS is a single membership check. Composite foreign keys
  `(trip_id, x_id)` make cross-trip references impossible.

## Relationships

```mermaid
erDiagram
  profiles ||--o{ trip_members : "is"
  trips ||--o{ trip_members : has
  trips ||--o{ trip_invitations : has
  trips ||--o{ route_stops : has
  trips ||--o{ route_segments : has
  route_stops ||--o| route_segments : "starts"
  route_stops ||--o| route_segments : "ends"
  trips ||--o{ expenses : has
  trip_members ||--o{ expenses : pays
  expenses ||--|{ expense_participants : includes
  expense_participants ||--|| expense_shares : owes
  trip_members ||--o{ expense_participants : "takes part"
  trips ||--o{ settlements : has
  trip_members ||--o{ settlements : "sends / receives"
  trips ||--o{ activity_logs : has
```

## profiles

Public identity of an auth user. Created by a trigger on `auth.users`.

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK, FK `auth.users(id)` on delete restrict |
| display_name | text | not null, 1–80 chars |
| avatar_url | text | null |
| created_at, updated_at | timestamptz | not null |

Indexes: PK only. Visible to the user and to people who share a trip with them.

## trips

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| name | text | not null, 1–120 chars |
| start_date, end_date | date | not null, `end_date >= start_date` |
| currency_code | char(3) | not null, `^[A-Z]{3}$`, default `INR`; immutable once an expense exists |
| timezone | text | not null, IANA name, default `Asia/Kolkata`; used for day grouping |
| status | text | `active` \| `closed`, default `active` |
| is_demo | boolean | not null, default false |
| closed_at | timestamptz | null; set iff `status = 'closed'` |
| created_by | uuid | FK `profiles(id)` |
| version | integer | not null, default 1; optimistic lock for trip settings |
| route_version | integer | not null, default 1; optimistic lock for the route |
| revision | bigint | not null, default 0; bumped by **every** change inside the trip (Realtime signal) |
| ledger_version | bigint | not null, default 0; bumped by expense, membership and settlement changes |
| created_at, updated_at | timestamptz | not null |

Origin and destination are **not** columns: they are the first and last `route_stops` rows.
`create_trip` inserts both, so there is one source of truth.

## trip_members

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| trip_id | uuid | FK `trips(id)` on delete cascade |
| user_id | uuid | FK `profiles(id)`; null only for sample people in a demo trip |
| display_name | text | not null, 1–80 chars; name shown within this trip |
| role | text | `admin` \| `member` |
| joined_at | timestamptz | not null, set by the server on join |
| left_at | timestamptz | null; `left_at > joined_at` |
| version | integer | not null, default 1 |
| created_at, updated_at | timestamptz | not null |

Constraints: `unique (trip_id, user_id)`, `unique (trip_id, id)` (composite FK target).
Indexes: `(user_id)`, `(trip_id)` via the unique constraint.
Rows are never deleted while the trip exists. A trigger keeps at least one admin with `left_at is null`.

## trip_invitations

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| trip_id | uuid | FK `trips(id)` on delete cascade |
| code | text | unique; 10 chars from a 32-symbol unambiguous alphabet (50 bits) |
| token | text | unique; 32 hex chars (122 random bits), used in share links |
| expires_at | timestamptz | null |
| revoked_at | timestamptz | null |
| created_by | uuid | FK `profiles(id)` |
| created_at | timestamptz | not null |

Indexes: unique on `code` and `token`; partial unique `(trip_id) where revoked_at is null`
(one live invitation per trip). Readable by admins only. Joining goes through
`join_trip(code_or_token)`, so non-members never select from this table.

## route_stops

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| trip_id | uuid | FK `trips(id)` on delete cascade |
| position | integer | not null, `>= 0`, dense (0..n-1) |
| name | text | not null, 1–120 chars |
| latitude, longitude | double precision | null (both or neither); map only, never money |
| arrival_at, departure_at | timestamptz | null; `departure_at >= arrival_at` |
| stay_minutes | integer | null, `>= 0` |
| notes | text | null, up to 2000 chars |
| created_at, updated_at | timestamptz | not null |

Constraints: `unique (trip_id, position) deferrable initially deferred` (so reorders work in one
transaction), `unique (trip_id, id)`. A trip keeps at least two stops.

## route_segments

One journey between two consecutive stops.

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| trip_id | uuid | FK `trips(id)` on delete cascade |
| from_stop_id | uuid | FK `(trip_id, from_stop_id)` → `route_stops` on delete cascade |
| to_stop_id | uuid | FK `(trip_id, to_stop_id)` → `route_stops` on delete cascade |
| mode | text | null (not chosen yet) \| `car_cab` \| `bus` \| `train` \| `flight` \| `bike` \| `walk` |
| notes | text | null |
| created_at, updated_at | timestamptz | not null |

Constraints: `from_stop_id <> to_stop_id`, `unique (from_stop_id)`, `unique (to_stop_id)`
(both deferrable). Rows are only created or removed by the route RPCs (see BUSINESS_RULES §7).

## expenses

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK; **client-generated** so a retried submit cannot duplicate |
| trip_id | uuid | FK `trips(id)` on delete cascade |
| title | text | not null, 1–120 chars |
| amount_minor | bigint | not null, `> 0 and <= 1000000000000` |
| category | text | `stay` \| `food` \| `transport` \| `activities` \| `shopping` \| `other` |
| incurred_at | timestamptz | not null; when the cost applies (check-in time for a pre-booked hotel) |
| incurred_on | date | null; set when only the date is known |
| paid_by | uuid | FK `(trip_id, paid_by)` → `trip_members` |
| split_type | text | `equal` \| `exact` |
| is_fixed | boolean | not null, default false; cost known in advance |
| notes | text | null |
| created_by | uuid | FK `(trip_id, created_by)` → `trip_members` |
| version | integer | not null, default 1 |
| deleted_at, deleted_by | timestamptz, uuid | null; soft delete |
| created_at, updated_at | timestamptz | not null |

Constraints: `unique (trip_id, id)`.
Indexes: `(trip_id, incurred_at desc) where deleted_at is null`, `(paid_by)`.

## expense_participants

Snapshot of who was included in an expense.

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| trip_id | uuid | not null |
| expense_id | uuid | FK `(trip_id, expense_id)` → `expenses` on delete cascade |
| member_id | uuid | FK `(trip_id, member_id)` → `trip_members` |
| is_override | boolean | not null, default false; the member was outside their membership window |
| override_by | uuid | admin member who approved it; set iff `is_override` |
| override_reason, override_at | text, timestamptz | null; filled for overrides |
| created_at | timestamptz | not null |

Constraints: `unique (expense_id, member_id)`. Indexes: `(trip_id)`, `(member_id)`.

## expense_shares

What each participant owes.

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| trip_id | uuid | FK `(trip_id, expense_id)` → `expenses` |
| expense_id, member_id | uuid | FK → `expense_participants (expense_id, member_id)` on delete cascade |
| share_minor | bigint | not null, `>= 0` |
| created_at | timestamptz | not null |

Constraints: `unique (expense_id, member_id)`. Indexes: `(trip_id)`, `(member_id)`.
A **deferred constraint trigger** rejects any commit where an expense has no participants, a
participant has no share, or the shares do not sum to `amount_minor`.

## settlements

Transfers snapshotted when a trip is closed, and their payment status.

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| trip_id | uuid | FK `trips(id)` on delete cascade |
| from_member_id, to_member_id | uuid | composite FKs → `trip_members`; must differ |
| amount_minor | bigint | not null, `> 0` |
| status | text | `pending` \| `paid`, default `pending` |
| paid_at, marked_by | timestamptz, uuid | null |
| version | integer | not null, default 1 |
| created_at | timestamptz | not null |

Indexes: `(trip_id, status)`.

## activity_logs

Append-only audit trail.

| Column | Type | Rules |
|---|---|---|
| id | uuid | PK |
| trip_id | uuid | FK `trips(id)` on delete cascade |
| actor_member_id | uuid | composite FK → `trip_members` |
| action | text | e.g. `expense.created`, `expense.override`, `member.left`, `route.reordered` |
| entity_type | text | not null |
| entity_id | uuid | null |
| details | jsonb | not null, default `{}`; before/after values |
| created_at | timestamptz | not null |

Indexes: `(trip_id, created_at desc)`. Insert only from database functions; no update or delete.

## Additional entities

None required for the core brief. Balances and analytics are **derived** from expenses, shares and
settlements and are never stored, so they cannot drift.

## Row Level Security

RLS is enabled on all eleven tables. `anon` has no privileges. `authenticated` has `select` only,
except `update (display_name, avatar_url)` on its own profile.

| Table | Who can read |
|---|---|
| profiles | yourself and people who share a trip with you |
| trip_invitations | active admins of the trip |
| all other tables | members of the trip, including those who left |

Helpers `is_trip_member`, `is_trip_admin` and `shares_trip_with` are `SECURITY DEFINER` functions in
the `private` schema (not exposed by the API), which avoids recursive policies.

## Write functions

| Function | Allowed for |
|---|---|
| create_trip | registered users |
| create_invitation | active admin; replaces the previous invitation |
| get_invitation_preview | any signed-in user holding a valid code or token |
| join_trip | registered users holding a valid invitation |
| save_expense | active members; edits by creator or admin; overrides by admin |
| delete_expense | creator or admin |
| create_demo_trip | anonymous demo users, once each |
| leave_trip | the caller, unless they are the only admin |
| mark_member_left, set_member_role, correct_membership_times | active admin of that trip |
| revoke_invitation | active admin |
| add_stop, update_stop, remove_stop, reorder_stops, set_segment_mode | active members of an open trip (0006) |
| close_trip, reopen_trip | active admin (0006) |
| set_settlement_paid | sender, receiver or admin; undo by receiver or admin (0006) |

Membership functions take the member `version` the user was looking at.

Route functions take the trip `route_version`, `close_trip` the `ledger_version`.

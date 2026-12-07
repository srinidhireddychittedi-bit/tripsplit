-- TripSplit schema. Money is bigint minor units (paise for INR).
-- Child tables carry trip_id; composite foreign keys keep references inside one trip.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  start_date date not null,
  end_date date not null,
  currency_code text not null default 'INR' check (currency_code ~ '^[A-Z]{3}$'),
  timezone text not null default 'Asia/Kolkata',
  status text not null default 'active' check (status in ('active', 'closed')),
  closed_at timestamptz,
  is_demo boolean not null default false,
  created_by uuid not null references public.profiles (id),
  version integer not null default 1,
  route_version integer not null default 1,
  revision bigint not null default 0,
  ledger_version bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  check ((status = 'closed') = (closed_at is not null))
);
create index trips_created_by_idx on public.trips (created_by);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  -- Null only for sample people inside a demo trip.
  user_id uuid references public.profiles (id),
  display_name text not null check (char_length(display_name) between 1 and 80),
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, user_id),
  unique (trip_id, id),
  check (left_at is null or left_at > joined_at),
  check (role <> 'admin' or user_id is not null)
);
create index trip_members_user_idx on public.trip_members (user_id);

create table public.trip_invitations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z2-9]{10}$'),
  token text not null unique check (token ~ '^[0-9a-f]{32}$'),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create unique index trip_invitations_one_live_idx
  on public.trip_invitations (trip_id) where revoked_at is null;

create table public.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  position integer not null check (position >= 0),
  name text not null check (char_length(name) between 1 and 120),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  arrival_at timestamptz,
  departure_at timestamptz,
  stay_minutes integer check (stay_minutes >= 0),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, id),
  unique (trip_id, position) deferrable initially deferred,
  check ((latitude is null) = (longitude is null)),
  check (departure_at is null or arrival_at is null or departure_at >= arrival_at)
);

create table public.route_segments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_stop_id uuid not null,
  to_stop_id uuid not null,
  mode text check (mode in ('car_cab', 'bus', 'train', 'flight', 'bike', 'walk')),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (trip_id, from_stop_id)
    references public.route_stops (trip_id, id) on delete cascade,
  foreign key (trip_id, to_stop_id)
    references public.route_stops (trip_id, id) on delete cascade,
  unique (from_stop_id) deferrable initially deferred,
  unique (to_stop_id) deferrable initially deferred,
  check (from_stop_id <> to_stop_id)
);
create index route_segments_trip_idx on public.route_segments (trip_id);

create table public.expenses (
  -- Client-generated, so a retried submit cannot create a duplicate.
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  amount_minor bigint not null check (amount_minor > 0 and amount_minor <= 1000000000000),
  category text not null
    check (category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  incurred_at timestamptz not null,
  paid_by uuid not null,
  split_type text not null check (split_type in ('equal', 'exact')),
  is_fixed boolean not null default false,
  notes text check (char_length(notes) <= 2000),
  created_by uuid not null,
  version integer not null default 1,
  deleted_at timestamptz,
  deleted_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, id),
  foreign key (trip_id, paid_by) references public.trip_members (trip_id, id),
  foreign key (trip_id, created_by) references public.trip_members (trip_id, id),
  foreign key (trip_id, deleted_by) references public.trip_members (trip_id, id)
);
create index expenses_trip_date_idx
  on public.expenses (trip_id, incurred_at desc) where deleted_at is null;
create index expenses_paid_by_idx on public.expenses (paid_by);

-- Snapshot of who was included in an expense.
create table public.expense_participants (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null,
  expense_id uuid not null,
  member_id uuid not null,
  is_override boolean not null default false,
  override_by uuid,
  created_at timestamptz not null default now(),
  unique (expense_id, member_id),
  foreign key (trip_id, expense_id)
    references public.expenses (trip_id, id) on delete cascade,
  foreign key (trip_id, member_id) references public.trip_members (trip_id, id),
  foreign key (trip_id, override_by) references public.trip_members (trip_id, id),
  check (is_override = (override_by is not null))
);
create index expense_participants_trip_idx on public.expense_participants (trip_id);
create index expense_participants_member_idx on public.expense_participants (member_id);

-- Snapshot of what each participant owes. One share per participant.
create table public.expense_shares (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null,
  expense_id uuid not null,
  member_id uuid not null,
  share_minor bigint not null check (share_minor >= 0),
  created_at timestamptz not null default now(),
  unique (expense_id, member_id),
  foreign key (expense_id, member_id)
    references public.expense_participants (expense_id, member_id) on delete cascade,
  foreign key (trip_id, expense_id)
    references public.expenses (trip_id, id) on delete cascade,
  foreign key (trip_id, member_id) references public.trip_members (trip_id, id)
);
create index expense_shares_trip_idx on public.expense_shares (trip_id);
create index expense_shares_member_idx on public.expense_shares (member_id);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_member_id uuid not null,
  to_member_id uuid not null,
  amount_minor bigint not null check (amount_minor > 0),
  status text not null default 'pending' check (status in ('pending', 'paid')),
  paid_at timestamptz,
  marked_by uuid,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (trip_id, from_member_id) references public.trip_members (trip_id, id),
  foreign key (trip_id, to_member_id) references public.trip_members (trip_id, id),
  foreign key (trip_id, marked_by) references public.trip_members (trip_id, id),
  check (from_member_id <> to_member_id),
  check ((status = 'paid') = (paid_at is not null))
);
create index settlements_trip_idx on public.settlements (trip_id, status);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  actor_member_id uuid not null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (trip_id, actor_member_id)
    references public.trip_members (trip_id, id) on delete cascade
);
create index activity_logs_trip_idx on public.activity_logs (trip_id, created_at desc);

-- Triggers -------------------------------------------------------------------

create schema if not exists private;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger touch before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger touch before update on public.trips
  for each row execute function private.touch_updated_at();
create trigger touch before update on public.trip_members
  for each row execute function private.touch_updated_at();
create trigger touch before update on public.route_stops
  for each row execute function private.touch_updated_at();
create trigger touch before update on public.route_segments
  for each row execute function private.touch_updated_at();
create trigger touch before update on public.expenses
  for each row execute function private.touch_updated_at();
create trigger touch before update on public.settlements
  for each row execute function private.touch_updated_at();

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Traveller'
    ), 80)
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- At commit, every expense must have participants, one share each, summing to the total.
create function private.check_expense_allocation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_expense_id uuid;
  v_amount bigint;
  v_participants bigint;
  v_shares bigint;
  v_total numeric;
begin
  if tg_table_name = 'expenses' then
    v_expense_id := new.id;
  elsif tg_op = 'DELETE' then
    v_expense_id := old.expense_id;
  else
    v_expense_id := new.expense_id;
  end if;

  select amount_minor into v_amount from public.expenses where id = v_expense_id;
  if not found then
    return null; -- the expense itself was deleted
  end if;

  select count(*) into v_participants
    from public.expense_participants where expense_id = v_expense_id;
  select count(*), coalesce(sum(share_minor), 0) into v_shares, v_total
    from public.expense_shares where expense_id = v_expense_id;

  if v_participants = 0 or v_participants <> v_shares or v_total <> v_amount then
    raise exception 'allocation_mismatch' using errcode = 'check_violation';
  end if;
  return null;
end $$;

create constraint trigger allocation_check after insert or update on public.expenses
  deferrable initially deferred
  for each row execute function private.check_expense_allocation();
create constraint trigger allocation_check
  after insert or update or delete on public.expense_participants
  deferrable initially deferred
  for each row execute function private.check_expense_allocation();
create constraint trigger allocation_check
  after insert or update or delete on public.expense_shares
  deferrable initially deferred
  for each row execute function private.check_expense_allocation();

-- A trip must always keep at least one active admin.
create function private.check_trip_has_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.trips where id = old.trip_id)
     and not exists (
       select 1 from public.trip_members
       where trip_id = old.trip_id and role = 'admin' and left_at is null
     ) then
    raise exception 'last_admin' using errcode = 'check_violation';
  end if;
  return null;
end $$;

create constraint trigger admin_remains after update or delete on public.trip_members
  deferrable initially deferred
  for each row execute function private.check_trip_has_admin();

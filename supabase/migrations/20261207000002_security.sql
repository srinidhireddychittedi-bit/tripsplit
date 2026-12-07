-- Row Level Security. Browsers may only SELECT; every change goes through the
-- SECURITY DEFINER functions in the next migration.

-- Helpers live in "private", which the Data API does not expose. They are
-- SECURITY DEFINER so policies on trip_members do not recurse into themselves.
create function private.is_trip_member(p_trip_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and user_id = (select auth.uid())
  );
$$;

create function private.is_trip_admin(p_trip_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and user_id = (select auth.uid())
      and role = 'admin' and left_at is null
  );
$$;

create function private.shares_trip_with(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.trip_members mine
    join public.trip_members theirs on theirs.trip_id = mine.trip_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
  );
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_trip_member(uuid) to authenticated;
grant execute on function private.is_trip_admin(uuid) to authenticated;
grant execute on function private.shares_trip_with(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_invitations enable row level security;
alter table public.route_stops enable row level security;
alter table public.route_segments enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_participants enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements enable row level security;
alter table public.activity_logs enable row level security;

-- Supabase grants everything to anon and authenticated by default; take it back.
revoke all on
  public.profiles, public.trips, public.trip_members, public.trip_invitations,
  public.route_stops, public.route_segments, public.expenses,
  public.expense_participants, public.expense_shares, public.settlements,
  public.activity_logs
from anon, authenticated;

grant select on
  public.profiles, public.trips, public.trip_members, public.trip_invitations,
  public.route_stops, public.route_segments, public.expenses,
  public.expense_participants, public.expense_shares, public.settlements,
  public.activity_logs
to authenticated;

grant update (display_name, avatar_url) on public.profiles to authenticated;

create policy "read own and trip mates' profiles" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or private.shares_trip_with(id));

create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "members read trip" on public.trips
  for select to authenticated using (private.is_trip_member(id));
create policy "members read members" on public.trip_members
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "admins read invitations" on public.trip_invitations
  for select to authenticated using (private.is_trip_admin(trip_id));
create policy "members read stops" on public.route_stops
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "members read segments" on public.route_segments
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "members read expenses" on public.expenses
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "members read participants" on public.expense_participants
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "members read shares" on public.expense_shares
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "members read settlements" on public.settlements
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "members read activity" on public.activity_logs
  for select to authenticated using (private.is_trip_member(trip_id));

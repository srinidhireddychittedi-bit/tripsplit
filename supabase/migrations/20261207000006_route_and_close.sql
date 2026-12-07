-- Route editing, closing and reopening a trip, and marking settlements paid.
--
-- Only adds functions: no table, column, policy, grant or existing function is
-- changed, and no data is touched. It does not depend on migration 0005.
-- All or nothing.
begin;

-- Route helpers ----------------------------------------------------------------

-- Locks the trip and requires an active member, an open trip and an up-to-date
-- route. "No such trip" and "not your trip" give the same answer.
create function private.lock_route(p_trip_id uuid, p_expected_version integer)
returns public.trips
language plpgsql set search_path = '' as $$
declare
  v_trip public.trips;
begin
  select * into v_trip from public.trips where id = p_trip_id for update;
  if v_trip.id is null or not exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and user_id = (select auth.uid()) and left_at is null
  ) then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_trip.status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;
  if v_trip.route_version is distinct from p_expected_version then
    raise exception 'version_conflict' using errcode = 'PT409';
  end if;
  return v_trip;
end $$;

-- The rule of src/domain/route.ts: one segment per consecutive pair. A pair that
-- is still adjacent, in the same direction, keeps its segment and travel mode.
create function private.reconcile_segments(p_trip_id uuid) returns void
language sql set search_path = '' as $$
  delete from public.route_segments g
  where g.trip_id = p_trip_id and not exists (
    select 1 from public.route_stops a
    join public.route_stops b on b.trip_id = a.trip_id and b.position = a.position + 1
    where a.trip_id = p_trip_id and a.id = g.from_stop_id and b.id = g.to_stop_id
  );

  insert into public.route_segments (trip_id, from_stop_id, to_stop_id)
  select a.trip_id, a.id, b.id
  from public.route_stops a
  join public.route_stops b on b.trip_id = a.trip_id and b.position = a.position + 1
  where a.trip_id = p_trip_id and not exists (
    select 1 from public.route_segments g
    where g.from_stop_id = a.id and g.to_stop_id = b.id
  );
$$;

create function private.log_route_change(
  p_trip_id uuid, p_stop_id uuid, p_action text, p_details jsonb
) returns void
language sql set search_path = '' as $$
  insert into public.activity_logs
    (trip_id, actor_member_id, action, entity_type, entity_id, details)
  select p_trip_id, id, p_action, 'route', p_stop_id, p_details
  from public.trip_members
  where trip_id = p_trip_id and user_id = (select auth.uid());

  update public.trips
  set route_version = route_version + 1, revision = revision + 1
  where id = p_trip_id;
$$;

-- Route functions --------------------------------------------------------------
-- Arrival and departure are wall-clock times in the trip's time zone.

create function public.add_stop(
  p_trip_id uuid, p_expected_route_version integer, p_position integer, p_name text,
  p_arrival_local timestamp default null, p_departure_local timestamp default null,
  p_stay_minutes integer default null, p_notes text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_trip public.trips := private.lock_route(p_trip_id, p_expected_route_version);
  v_count integer;
  v_stop uuid;
begin
  select count(*) into v_count from public.route_stops where trip_id = p_trip_id;
  if p_position is null or p_position < 0 or p_position > v_count then
    raise exception 'invalid_position' using errcode = 'PT400';
  end if;
  if v_count >= 50 then
    raise exception 'too_many_stops' using errcode = 'PT400';
  end if;
  if p_departure_local < p_arrival_local then
    raise exception 'invalid_times' using errcode = 'PT400';
  end if;

  -- Positions are unique only at commit, so shifting is safe.
  update public.route_stops set position = position + 1
    where trip_id = p_trip_id and position >= p_position;
  insert into public.route_stops
    (trip_id, position, name, arrival_at, departure_at, stay_minutes, notes)
  values (p_trip_id, p_position, btrim(p_name),
    p_arrival_local at time zone v_trip.timezone,
    p_departure_local at time zone v_trip.timezone,
    p_stay_minutes, nullif(btrim(p_notes), ''))
  returning id into v_stop;

  perform private.reconcile_segments(p_trip_id);
  perform private.log_route_change(p_trip_id, v_stop, 'route.stop_added',
    jsonb_build_object('name', btrim(p_name), 'position', p_position));
  return v_stop;
end $$;

-- Replaces every detail of a stop; a null clears that field.
create function public.update_stop(
  p_stop_id uuid, p_expected_route_version integer, p_name text,
  p_arrival_local timestamp default null, p_departure_local timestamp default null,
  p_stay_minutes integer default null, p_notes text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_old public.route_stops;
  v_trip public.trips;
begin
  select * into v_old from public.route_stops where id = p_stop_id;
  v_trip := private.lock_route(v_old.trip_id, p_expected_route_version);
  if p_departure_local < p_arrival_local then
    raise exception 'invalid_times' using errcode = 'PT400';
  end if;

  update public.route_stops set
    name = btrim(p_name),
    arrival_at = p_arrival_local at time zone v_trip.timezone,
    departure_at = p_departure_local at time zone v_trip.timezone,
    stay_minutes = p_stay_minutes,
    notes = nullif(btrim(p_notes), '')
  where id = p_stop_id;

  perform private.log_route_change(v_trip.id, p_stop_id, 'route.stop_updated',
    jsonb_build_object('before', v_old.name, 'after', btrim(p_name)));
end $$;

create function public.remove_stop(p_stop_id uuid, p_expected_route_version integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_old public.route_stops;
  v_trip public.trips;
begin
  select * into v_old from public.route_stops where id = p_stop_id;
  v_trip := private.lock_route(v_old.trip_id, p_expected_route_version);
  -- Read again now that concurrent changes are blocked.
  select * into v_old from public.route_stops where id = p_stop_id;
  if (select count(*) from public.route_stops where trip_id = v_trip.id) <= 2 then
    raise exception 'too_few_stops' using errcode = 'PT409';
  end if;

  -- Its segments go with it (on delete cascade).
  delete from public.route_stops where id = p_stop_id;
  update public.route_stops set position = position - 1
    where trip_id = v_trip.id and position > v_old.position;

  perform private.reconcile_segments(v_trip.id);
  perform private.log_route_change(v_trip.id, p_stop_id, 'route.stop_removed',
    jsonb_build_object('name', v_old.name));
end $$;

-- p_stop_ids is every stop of the trip, once each, in the new order.
create function public.reorder_stops(
  p_trip_id uuid, p_expected_route_version integer, p_stop_ids uuid[]
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_trip public.trips := private.lock_route(p_trip_id, p_expected_route_version);
  v_count integer;
begin
  select count(*) into v_count from public.route_stops where trip_id = p_trip_id;
  if coalesce(cardinality(p_stop_ids), 0) <> v_count
     or (select count(distinct s.id) from public.route_stops s
         where s.trip_id = p_trip_id and s.id = any (p_stop_ids)) <> v_count then
    raise exception 'invalid_order' using errcode = 'PT400';
  end if;

  update public.route_stops s set position = o.n - 1
  from unnest(p_stop_ids) with ordinality as o (id, n)
  where s.id = o.id and s.trip_id = p_trip_id;

  perform private.reconcile_segments(p_trip_id);
  perform private.log_route_change(p_trip_id, null, 'route.reordered',
    jsonb_build_object('stop_ids', to_jsonb(p_stop_ids)));
end $$;

create function public.set_segment_mode(
  p_segment_id uuid, p_expected_route_version integer,
  p_mode text default null, p_notes text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_old public.route_segments;
  v_trip public.trips;
begin
  select * into v_old from public.route_segments where id = p_segment_id;
  v_trip := private.lock_route(v_old.trip_id, p_expected_route_version);
  if p_mode is not null
     and p_mode not in ('car_cab', 'bus', 'train', 'flight', 'bike', 'walk') then
    raise exception 'invalid_mode' using errcode = 'PT400';
  end if;

  update public.route_segments set mode = p_mode, notes = nullif(btrim(p_notes), '')
    where id = p_segment_id;
  perform private.log_route_change(v_trip.id, p_segment_id, 'route.mode_changed',
    jsonb_build_object('before', v_old.mode, 'after', p_mode));
end $$;

-- Closing and settling ---------------------------------------------------------

-- Closes the trip and stores who should pay whom. The balances are worked out
-- again here; the suggested transfers are accepted only if they clear them
-- exactly. p_expected_ledger_version proves the caller saw the latest figures.
-- p_transfers: [{"from_member_id", "to_member_id", "amount_minor"}]
create function public.close_trip(
  p_trip_id uuid, p_expected_ledger_version bigint, p_transfers jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_trip public.trips;
  v_me uuid;
begin
  select * into v_trip from public.trips where id = p_trip_id for update;
  if v_trip.id is null or not private.is_trip_admin(p_trip_id) then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_trip.status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;
  if v_trip.ledger_version is distinct from p_expected_ledger_version then
    raise exception 'version_conflict' using errcode = 'PT409';
  end if;

  if jsonb_typeof(p_transfers) is distinct from 'array' then
    raise exception 'invalid_transfers' using errcode = 'PT400';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_transfers) t
    where coalesce(t ->> 'amount_minor', '') !~ '^[1-9][0-9]{0,15}$'
       or t ->> 'from_member_id' is null
       or t ->> 'to_member_id' is null
       or t ->> 'from_member_id' = t ->> 'to_member_id'
       or not exists (select 1 from public.trip_members m
         where m.trip_id = p_trip_id and m.id::text = t ->> 'from_member_id')
       or not exists (select 1 from public.trip_members m
         where m.trip_id = p_trip_id and m.id::text = t ->> 'to_member_id')
  ) then
    raise exception 'invalid_transfers' using errcode = 'PT400';
  end if;

  -- Each person must send exactly what they owe, or receive exactly what they
  -- are owed, and never both.
  if exists (
    with transfers as (
      select t ->> 'from_member_id' as sender, t ->> 'to_member_id' as receiver,
             (t ->> 'amount_minor')::numeric as amount
      from jsonb_array_elements(p_transfers) t
    ),
    balances as (
      select m.id::text as member_id,
        coalesce((select sum(e.amount_minor) from public.expenses e
          where e.trip_id = p_trip_id and e.paid_by = m.id and e.deleted_at is null), 0)
        - coalesce((select sum(s.share_minor) from public.expense_shares s
          join public.expenses e on e.id = s.expense_id
          where s.member_id = m.id and e.deleted_at is null), 0)
        + coalesce((select sum(p.amount_minor) from public.settlements p
          where p.from_member_id = m.id and p.status = 'paid'), 0)
        - coalesce((select sum(p.amount_minor) from public.settlements p
          where p.to_member_id = m.id and p.status = 'paid'), 0) as outstanding
      from public.trip_members m
      where m.trip_id = p_trip_id
    )
    select 1 from balances b
    where coalesce((select sum(amount) from transfers where sender = b.member_id), 0)
            <> greatest(-b.outstanding, 0)
       or coalesce((select sum(amount) from transfers where receiver = b.member_id), 0)
            <> greatest(b.outstanding, 0)
  ) then
    raise exception 'transfers_do_not_settle' using errcode = 'PT400';
  end if;

  select id into v_me from public.trip_members
    where trip_id = p_trip_id and user_id = v_uid;
  delete from public.settlements where trip_id = p_trip_id and status = 'pending';
  insert into public.settlements (trip_id, from_member_id, to_member_id, amount_minor)
  select p_trip_id, (t ->> 'from_member_id')::uuid, (t ->> 'to_member_id')::uuid,
         (t ->> 'amount_minor')::bigint
  from jsonb_array_elements(p_transfers) t;

  update public.trips
    set status = 'closed', closed_at = now(), version = version + 1,
        revision = revision + 1, ledger_version = ledger_version + 1
    where id = p_trip_id;
  insert into public.activity_logs
    (trip_id, actor_member_id, action, entity_type, entity_id, details)
  values (p_trip_id, v_me, 'trip.closed', 'trip', p_trip_id,
          jsonb_build_object('transfers', p_transfers));
end $$;

-- Unpaid suggestions are discarded; payments already made stay and keep counting.
create function public.reopen_trip(p_trip_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_status text;
begin
  select status into v_status from public.trips where id = p_trip_id for update;
  if not private.is_trip_admin(p_trip_id) then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_status <> 'closed' then
    raise exception 'trip_not_closed' using errcode = 'PT409';
  end if;

  delete from public.settlements where trip_id = p_trip_id and status = 'pending';
  update public.trips
    set status = 'active', closed_at = null, version = version + 1,
        revision = revision + 1, ledger_version = ledger_version + 1
    where id = p_trip_id;
  insert into public.activity_logs
    (trip_id, actor_member_id, action, entity_type, entity_id)
  select p_trip_id, id, 'trip.reopened', 'trip', p_trip_id
  from public.trip_members where trip_id = p_trip_id and user_id = v_uid;
end $$;

-- Marking paid: the payer, the receiver or an admin. Undoing it: the receiver or
-- an admin, so a payer cannot take back what the receiver confirmed. Someone who
-- has left can still settle their own payments.
create function public.set_settlement_paid(
  p_settlement_id uuid, p_expected_version integer, p_paid boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_settlement public.settlements;
  v_status text;
  v_me uuid;
  v_admin boolean;
begin
  select * into v_settlement from public.settlements where id = p_settlement_id;
  select status into v_status from public.trips
    where id = v_settlement.trip_id for update;
  select * into v_settlement from public.settlements where id = p_settlement_id;
  select id into v_me from public.trip_members
    where trip_id = v_settlement.trip_id and user_id = v_uid;
  v_admin := coalesce(private.is_trip_admin(v_settlement.trip_id), false);

  if v_me is null or p_paid is null or not (
    v_admin
    or v_me = v_settlement.to_member_id
    or (p_paid and v_me = v_settlement.from_member_id)
  ) then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_status <> 'closed' then
    raise exception 'trip_not_closed' using errcode = 'PT409';
  end if;
  if v_settlement.version is distinct from p_expected_version then
    raise exception 'version_conflict' using errcode = 'PT409';
  end if;

  update public.settlements set
    status = case when p_paid then 'paid' else 'pending' end,
    paid_at = case when p_paid then now() end,
    marked_by = v_me,
    version = version + 1
  where id = p_settlement_id;
  update public.trips
    set revision = revision + 1, ledger_version = ledger_version + 1
    where id = v_settlement.trip_id;
  insert into public.activity_logs
    (trip_id, actor_member_id, action, entity_type, entity_id, details)
  values (v_settlement.trip_id, v_me,
          case when p_paid then 'settlement.paid' else 'settlement.unpaid' end,
          'settlement', p_settlement_id,
          jsonb_build_object('amount_minor', v_settlement.amount_minor));
end $$;

-- Permissions ------------------------------------------------------------------

revoke all on function
  private.lock_route(uuid, integer),
  private.reconcile_segments(uuid),
  private.log_route_change(uuid, uuid, text, jsonb)
from public, anon, authenticated;

revoke all on function
  public.add_stop(uuid, integer, integer, text, timestamp, timestamp, integer, text),
  public.update_stop(uuid, integer, text, timestamp, timestamp, integer, text),
  public.remove_stop(uuid, integer),
  public.reorder_stops(uuid, integer, uuid[]),
  public.set_segment_mode(uuid, integer, text, text),
  public.close_trip(uuid, bigint, jsonb),
  public.reopen_trip(uuid),
  public.set_settlement_paid(uuid, integer, boolean)
from public, anon;

grant execute on function
  public.add_stop(uuid, integer, integer, text, timestamp, timestamp, integer, text),
  public.update_stop(uuid, integer, text, timestamp, timestamp, integer, text),
  public.remove_stop(uuid, integer),
  public.reorder_stops(uuid, integer, uuid[]),
  public.set_segment_mode(uuid, integer, text, text),
  public.close_trip(uuid, bigint, jsonb),
  public.reopen_trip(uuid),
  public.set_settlement_paid(uuid, integer, boolean)
to authenticated;

commit;

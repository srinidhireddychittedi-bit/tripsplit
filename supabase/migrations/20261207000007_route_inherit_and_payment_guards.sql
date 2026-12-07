-- Inserted stops inherit the travel mode, and payments get stricter checks.
--
-- Replaces three functions from 0006 (add_stop, close_trip, set_settlement_paid)
-- with the same signatures, and adds one private helper. No table, column,
-- policy or data changes. Needs 0001 to 0004 and 0006; not 0005. All or nothing.
begin;

-- What a member is still owed (positive) or still owes (negative): the ledger,
-- adjusted by payments already confirmed. The rule of src/domain/balances.ts.
create function private.outstanding_minor(p_member_id uuid) returns numeric
language sql stable set search_path = '' as $$
  select
    coalesce((select sum(e.amount_minor) from public.expenses e
      where e.paid_by = p_member_id and e.deleted_at is null), 0)
    - coalesce((select sum(s.share_minor) from public.expense_shares s
      join public.expenses e on e.id = s.expense_id
      where s.member_id = p_member_id and e.deleted_at is null), 0)
    + coalesce((select sum(p.amount_minor) from public.settlements p
      where p.from_member_id = p_member_id and p.status = 'paid'), 0)
    - coalesce((select sum(p.amount_minor) from public.settlements p
      where p.to_member_id = p_member_id and p.status = 'paid'), 0)
$$;

revoke all on function private.outstanding_minor(uuid) from public, anon, authenticated;

-- A stop inserted between A and B: both new legs take the mode A to B had.
create or replace function public.add_stop(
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
  v_mode text;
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

  -- The leg being split, read before positions move. None at either end.
  select g.mode into v_mode
  from public.route_segments g
  join public.route_stops a on a.id = g.from_stop_id and a.position = p_position - 1
  join public.route_stops b on b.id = g.to_stop_id and b.position = p_position
  where g.trip_id = p_trip_id;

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
  update public.route_segments set mode = v_mode
    where trip_id = p_trip_id and (from_stop_id = v_stop or to_stop_id = v_stop);
  perform private.log_route_change(p_trip_id, v_stop, 'route.stop_added',
    jsonb_build_object('name', btrim(p_name), 'position', p_position));
  return v_stop;
end $$;

-- As in 0006, plus: one row per payer and receiver.
create or replace function public.close_trip(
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
  ) or exists (
    select 1 from jsonb_array_elements(p_transfers) t
    group by t ->> 'from_member_id', t ->> 'to_member_id'
    having count(*) > 1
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
      select m.id::text as member_id, private.outstanding_minor(m.id) as outstanding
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

-- As in 0006, plus: a state is recorded once, a payment can never exceed what is
-- still owed, and the log says who paid whom.
create or replace function public.set_settlement_paid(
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
  if (v_settlement.status = 'paid') = p_paid then
    raise exception 'already_recorded' using errcode = 'PT409';
  end if;
  if p_paid and v_settlement.amount_minor > least(
    -private.outstanding_minor(v_settlement.from_member_id),
    private.outstanding_minor(v_settlement.to_member_id)
  ) then
    raise exception 'exceeds_amount_owed' using errcode = 'PT409';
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
          jsonb_build_object('from_member_id', v_settlement.from_member_id,
                             'to_member_id', v_settlement.to_member_id,
                             'amount_minor', v_settlement.amount_minor));
end $$;

commit;

-- Membership dates that can be set ahead of time, and editable trip settings.
--
-- Replaces create_trip and correct_membership_times with the same signatures,
-- adds update_trip and one trigger. No table, column, policy or data changes.
-- Apply it BEFORE deploying the code that calls update_trip. All or nothing.
begin;

-- As before, except that the creator counts from the start of the trip when the
-- trip has already begun, so they can add its earlier costs.
create or replace function public.create_trip(
  p_name text, p_start_date date, p_end_date date,
  p_origin text, p_destination text,
  p_currency_code text default 'INR', p_timezone text default 'Asia/Kolkata'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_trip uuid;
  v_from uuid;
  v_to uuid;
begin
  if private.is_demo_user() then
    raise exception 'demo_not_allowed' using errcode = 'PT403';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'invalid_timezone' using errcode = 'PT400';
  end if;

  insert into public.trips (name, start_date, end_date, currency_code, timezone, created_by)
  values (btrim(p_name), p_start_date, p_end_date, p_currency_code, p_timezone, v_uid)
  returning id into v_trip;

  insert into public.trip_members (trip_id, user_id, display_name, role, joined_at)
  select v_trip, id, display_name, 'admin',
         least(now(), p_start_date::timestamp at time zone p_timezone)
  from public.profiles where id = v_uid;

  insert into public.route_stops (trip_id, position, name)
  values (v_trip, 0, btrim(p_origin)) returning id into v_from;
  insert into public.route_stops (trip_id, position, name)
  values (v_trip, 1, btrim(p_destination)) returning id into v_to;
  insert into public.route_segments (trip_id, from_stop_id, to_stop_id)
  values (v_trip, v_from, v_to);

  return v_trip;
end $$;

-- As before, except that a joining or leaving time may be in the future, up to
-- the end of the trip.
create or replace function public.correct_membership_times(
  p_member_id uuid, p_expected_version integer,
  p_joined_local timestamp, p_reason text, p_left_local timestamp default null
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_member public.trip_members := private.lock_member_as_admin(p_member_id, p_expected_version);
  v_tz text;
  v_latest timestamptz;
  v_joined timestamptz;
  v_left timestamptz;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_outside integer;
begin
  if char_length(v_reason) not between 1 and 500 then
    raise exception 'reason_required' using errcode = 'PT400';
  end if;
  if p_joined_local is null then
    raise exception 'invalid_times' using errcode = 'PT400';
  end if;
  select timezone, greatest(now(), (end_date + 1)::timestamp at time zone timezone)
    into v_tz, v_latest
    from public.trips where id = v_member.trip_id;

  -- Forms work to the minute: an untouched value keeps its exact original.
  v_joined := case
    when date_trunc('minute', v_member.joined_at at time zone v_tz) = p_joined_local
      then v_member.joined_at
    else p_joined_local at time zone v_tz
  end;
  v_left := case
    when date_trunc('minute', v_member.left_at at time zone v_tz) = p_left_local
      then v_member.left_at
    else p_left_local at time zone v_tz
  end;

  if v_joined > v_latest or v_left > v_latest then
    raise exception 'future_time' using errcode = 'PT400';
  end if;
  if v_left <= v_joined then
    raise exception 'invalid_times' using errcode = 'PT400';
  end if;
  if v_joined = v_member.joined_at and v_left is not distinct from v_member.left_at then
    raise exception 'nothing_changed' using errcode = 'PT400';
  end if;
  if v_left is not null and v_member.role = 'admin'
     and not private.has_other_admin(v_member.trip_id, v_member.id) then
    raise exception 'last_admin' using errcode = 'PT409';
  end if;

  perform private.log_member_change(v_member.trip_id, v_member.id, 'member.times_corrected',
    jsonb_build_object(
      'reason', v_reason,
      'before', jsonb_build_object('joined_at', v_member.joined_at, 'left_at', v_member.left_at),
      'after', jsonb_build_object('joined_at', v_joined, 'left_at', v_left)
    ));
  update public.trip_members
    set joined_at = v_joined, left_at = v_left, version = version + 1
    where id = v_member.id;

  select count(*) into v_outside
  from public.expense_participants p
  join public.expenses e on e.id = p.expense_id
  where p.member_id = v_member.id and not p.is_override and e.deleted_at is null
    and not private.was_on_trip(v_joined, v_left, v_tz, e.incurred_at, e.incurred_on);
  return v_outside;
end $$;

-- "Leave now" for someone whose joining time is still ahead: say why it fails.
create function private.check_leaving_after_joining() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.left_at is null and new.joined_at = old.joined_at and new.left_at <= new.joined_at then
    raise exception 'not_joined_yet' using errcode = 'PT409';
  end if;
  return new;
end $$;
revoke all on function private.check_leaving_after_joining() from public, anon, authenticated;

create trigger leaving_after_joining before update on public.trip_members
  for each row execute function private.check_leaving_after_joining();

-- An admin changes the name or dates of an open trip. Currency and time zone stay
-- fixed, because stored amounts and times depend on them.
create function public.update_trip(
  p_trip_id uuid, p_expected_version integer,
  p_name text, p_start_date date, p_end_date date
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_trip public.trips;
begin
  select * into v_trip from public.trips where id = p_trip_id for update;
  if v_trip.id is null or not private.is_trip_admin(p_trip_id) then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_trip.status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;
  if v_trip.version is distinct from p_expected_version then
    raise exception 'version_conflict' using errcode = 'PT409';
  end if;
  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'invalid_dates' using errcode = 'PT400';
  end if;

  update public.trips
    set name = btrim(p_name), start_date = p_start_date, end_date = p_end_date,
        version = version + 1, revision = revision + 1
    where id = p_trip_id;

  insert into public.activity_logs
    (trip_id, actor_member_id, action, entity_type, entity_id, details)
  select p_trip_id, id, 'trip.updated', 'trip', p_trip_id,
    jsonb_build_object(
      'before', jsonb_build_object('name', v_trip.name,
        'start_date', v_trip.start_date, 'end_date', v_trip.end_date),
      'after', jsonb_build_object('name', btrim(p_name),
        'start_date', p_start_date, 'end_date', p_end_date))
  from public.trip_members where trip_id = p_trip_id and user_id = v_uid;
end $$;

revoke all on function public.update_trip(uuid, integer, text, date, date) from public, anon;
grant execute on function public.update_trip(uuid, integer, text, date, date) to authenticated;

commit;

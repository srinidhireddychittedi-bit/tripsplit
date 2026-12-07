-- The only write paths. Each function identifies the caller with auth.uid(),
-- checks permission, and runs in one transaction.
-- Errors use PostgREST "PTxyz" codes so they surface as HTTP xyz.

create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'PT401';
  end if;
  return v_uid;
end $$;

-- Demo visitors are anonymous Auth users.
create function private.is_demo_user() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;

revoke all on function private.require_user() from public, anon, authenticated;
revoke all on function private.is_demo_user() from public, anon, authenticated;

create function public.create_trip(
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

  insert into public.trip_members (trip_id, user_id, display_name, role)
  select v_trip, id, display_name, 'admin' from public.profiles where id = v_uid;

  insert into public.route_stops (trip_id, position, name)
  values (v_trip, 0, btrim(p_origin)) returning id into v_from;
  insert into public.route_stops (trip_id, position, name)
  values (v_trip, 1, btrim(p_destination)) returning id into v_to;
  insert into public.route_segments (trip_id, from_stop_id, to_stop_id)
  values (v_trip, v_from, v_to);

  return v_trip;
end $$;

-- Replaces any live invitation, so the previous link and code stop working.
create function public.create_invitation(
  p_trip_id uuid, p_expires_at timestamptz default null
) returns table (code text, token text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := private.require_user();
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  -- Bytes of a random UUID that carry no fixed version or variant bits.
  v_positions constant integer[] := array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12];
  v_bytes bytea := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
  v_code text := '';
  v_token text := replace(pg_catalog.gen_random_uuid()::text, '-', '');
  i integer;
begin
  if private.is_demo_user() or not private.is_trip_admin(p_trip_id) then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;

  foreach i in array v_positions loop
    -- 32 symbols, so the modulo is unbiased.
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;

  update public.trip_invitations set revoked_at = now()
  where trip_id = p_trip_id and revoked_at is null;

  insert into public.trip_invitations (trip_id, code, token, expires_at, created_by)
  values (p_trip_id, v_code, v_token, p_expires_at, v_uid);

  return query select v_code, v_token;
end $$;

create function private.live_invitation_trip(p_key text) returns uuid
language sql stable set search_path = '' as $$
  select trip_id from public.trip_invitations
  where (token = lower(btrim(p_key)) or code = upper(btrim(p_key)))
    and revoked_at is null
    and (expires_at is null or expires_at > now());
$$;
revoke all on function private.live_invitation_trip(text) from public, anon, authenticated;

-- What a person holding an invitation may see before joining. No rows if invalid.
create function public.get_invitation_preview(p_key text)
returns table (
  trip_name text, start_date date, end_date date,
  member_count bigint, already_member boolean, is_closed boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_trip uuid := private.live_invitation_trip(p_key);
begin
  return query
    select t.name, t.start_date, t.end_date,
      (select count(*) from public.trip_members m
        where m.trip_id = t.id and m.left_at is null),
      exists (select 1 from public.trip_members m
        where m.trip_id = t.id and m.user_id = v_uid),
      t.status = 'closed'
    from public.trips t where t.id = v_trip;
end $$;

create function public.join_trip(p_key text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_trip uuid := private.live_invitation_trip(p_key);
  v_status text;
  v_member uuid;
begin
  if private.is_demo_user() then
    raise exception 'demo_not_allowed' using errcode = 'PT403';
  end if;
  if v_trip is null then
    raise exception 'invalid_invitation' using errcode = 'PT404';
  end if;

  select status into v_status from public.trips where id = v_trip for update;

  if exists (select 1 from public.trip_members where trip_id = v_trip and user_id = v_uid) then
    return v_trip;
  end if;
  if v_status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;

  insert into public.trip_members (trip_id, user_id, display_name)
  select v_trip, id, display_name from public.profiles where id = v_uid
  returning id into v_member;

  insert into public.activity_logs (trip_id, actor_member_id, action, entity_type, entity_id)
  values (v_trip, v_member, 'member.joined', 'trip_member', v_member);
  update public.trips
    set revision = revision + 1, ledger_version = ledger_version + 1
    where id = v_trip;

  return v_trip;
end $$;

-- Creates (p_expected_version null) or updates an expense. The caller supplies
-- the shares; this function enforces who may write and that they are consistent.
create function public.save_expense(
  p_trip_id uuid, p_expense_id uuid, p_expected_version integer,
  p_title text, p_amount_minor bigint, p_category text, p_incurred_at timestamptz,
  p_paid_by uuid, p_split_type text, p_shares jsonb,
  p_is_fixed boolean default false, p_notes text default null
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_me public.trip_members;
  v_status text;
  v_existing public.expenses;
  v_version integer;
  v_count integer;
  v_distinct integer;
  v_total numeric;
  v_min bigint;
  v_max bigint;
  v_item record;
  v_member public.trip_members;
  v_override boolean;
begin
  -- Locking the trip serialises ledger writes and the "still active" check.
  select status into v_status from public.trips where id = p_trip_id for update;
  select * into v_me from public.trip_members
    where trip_id = p_trip_id and user_id = v_uid and left_at is null;
  if v_me.id is null then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;

  if jsonb_typeof(p_shares) is distinct from 'array' then
    raise exception 'invalid_shares' using errcode = 'PT400';
  end if;
  -- Whole minor units only: reject fractions rather than rounding them.
  if exists (
    select 1 from jsonb_array_elements(p_shares) e
    where coalesce(e ->> 'share_minor', '') !~ '^[0-9]{1,13}$'
       or e ->> 'member_id' is null
  ) then
    raise exception 'invalid_shares' using errcode = 'PT400';
  end if;

  select count(*), count(distinct e ->> 'member_id'),
         coalesce(sum((e ->> 'share_minor')::bigint), 0),
         min((e ->> 'share_minor')::bigint), max((e ->> 'share_minor')::bigint)
    into v_count, v_distinct, v_total, v_min, v_max
    from jsonb_array_elements(p_shares) e;

  if v_count = 0 or v_count <> v_distinct then
    raise exception 'invalid_shares' using errcode = 'PT400';
  end if;
  if v_total is distinct from p_amount_minor::numeric then
    raise exception 'allocation_mismatch' using errcode = 'PT400';
  end if;
  if p_split_type = 'equal' and v_max - v_min > 1 then
    raise exception 'not_an_equal_split' using errcode = 'PT400';
  end if;
  if p_split_type = 'exact' and v_min <= 0 then
    raise exception 'invalid_shares' using errcode = 'PT400';
  end if;

  select * into v_existing from public.expenses where id = p_expense_id;

  if p_expected_version is null then
    if v_existing.id is not null then
      -- A retry of our own create succeeds; anything else is a conflict.
      if v_existing.trip_id = p_trip_id and v_existing.created_by = v_me.id
         and v_existing.amount_minor = p_amount_minor
         and v_existing.title = btrim(p_title) then
        return v_existing.version;
      end if;
      raise exception 'version_conflict' using errcode = 'PT409';
    end if;
    insert into public.expenses (
      id, trip_id, title, amount_minor, category, incurred_at, paid_by,
      split_type, is_fixed, notes, created_by
    ) values (
      p_expense_id, p_trip_id, btrim(p_title), p_amount_minor, p_category, p_incurred_at,
      p_paid_by, p_split_type, p_is_fixed, p_notes, v_me.id
    );
    v_version := 1;
  else
    if v_existing.id is null or v_existing.trip_id <> p_trip_id
       or v_existing.deleted_at is not null then
      raise exception 'not_found' using errcode = 'PT404';
    end if;
    if v_me.role <> 'admin' and v_existing.created_by <> v_me.id then
      raise exception 'forbidden' using errcode = 'PT403';
    end if;
    if v_existing.version <> p_expected_version then
      raise exception 'version_conflict' using errcode = 'PT409';
    end if;
    v_version := v_existing.version + 1;
    update public.expenses set
      title = btrim(p_title), amount_minor = p_amount_minor, category = p_category,
      incurred_at = p_incurred_at, paid_by = p_paid_by, split_type = p_split_type,
      is_fixed = p_is_fixed, notes = p_notes, version = v_version
    where id = p_expense_id;
    delete from public.expense_participants where expense_id = p_expense_id;
  end if;

  for v_item in
    select (e ->> 'member_id')::uuid as member_id, (e ->> 'share_minor')::bigint as share_minor
    from jsonb_array_elements(p_shares) e
  loop
    select * into v_member from public.trip_members
      where trip_id = p_trip_id and id = v_item.member_id;
    if v_member.id is null then
      raise exception 'unknown_member' using errcode = 'PT400';
    end if;

    v_override := not (
      p_incurred_at >= v_member.joined_at
      and (v_member.left_at is null or p_incurred_at < v_member.left_at)
    );
    if v_override and v_me.role <> 'admin' then
      raise exception 'ineligible_member' using errcode = 'PT403';
    end if;

    insert into public.expense_participants
      (trip_id, expense_id, member_id, is_override, override_by)
    values (p_trip_id, p_expense_id, v_member.id, v_override,
            case when v_override then v_me.id end);
    insert into public.expense_shares (trip_id, expense_id, member_id, share_minor)
    values (p_trip_id, p_expense_id, v_member.id, v_item.share_minor);

    if v_override then
      insert into public.activity_logs
        (trip_id, actor_member_id, action, entity_type, entity_id, details)
      values (p_trip_id, v_me.id, 'expense.override', 'expense', p_expense_id,
              jsonb_build_object('member_id', v_member.id));
    end if;
  end loop;

  insert into public.activity_logs
    (trip_id, actor_member_id, action, entity_type, entity_id, details)
  values (p_trip_id, v_me.id,
          case when p_expected_version is null then 'expense.created' else 'expense.updated' end,
          'expense', p_expense_id,
          jsonb_build_object('amount_minor', p_amount_minor,
                             'previous_amount_minor', v_existing.amount_minor));
  update public.trips
    set revision = revision + 1, ledger_version = ledger_version + 1
    where id = p_trip_id;

  return v_version;
end $$;

create function public.delete_expense(p_expense_id uuid, p_expected_version integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_expense public.expenses;
  v_me public.trip_members;
  v_status text;
begin
  select * into v_expense from public.expenses where id = p_expense_id;
  select status into v_status from public.trips where id = v_expense.trip_id for update;
  select * into v_me from public.trip_members
    where trip_id = v_expense.trip_id and user_id = v_uid and left_at is null;
  -- Same answer for "does not exist" and "not yours to see".
  if v_me.id is null then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;
  if v_me.role <> 'admin' and v_expense.created_by <> v_me.id then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;

  update public.expenses
    set deleted_at = now(), deleted_by = v_me.id, version = version + 1
    where id = p_expense_id and version = p_expected_version and deleted_at is null;
  if not found then
    raise exception 'version_conflict' using errcode = 'PT409';
  end if;

  insert into public.activity_logs (trip_id, actor_member_id, action, entity_type, entity_id)
  values (v_expense.trip_id, v_me.id, 'expense.deleted', 'expense', p_expense_id);
  update public.trips
    set revision = revision + 1, ledger_version = ledger_version + 1
    where id = v_expense.trip_id;
end $$;

-- A private sample trip for one demo visitor. Fixed figures from the brief's
-- sample scenario; the other travellers have no accounts.
create function public.create_demo_trip() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_tz constant text := 'Asia/Kolkata';
  v_start date := (now() at time zone 'Asia/Kolkata')::date - 4;
  v_before timestamptz;
  v_trip uuid;
  v_aman uuid; v_riya uuid; v_karan uuid; v_neha uuid;
  v_stops uuid[] := array[]::uuid[];
  v_modes constant text[] := array['train', 'car_cab', 'car_cab', 'bus'];
  v_names constant text[] := array['Delhi', 'Jaipur', 'Ajmer', 'Pushkar', 'Udaipur'];
  v_id uuid;
  v_hotel uuid := gen_random_uuid();
  v_dinner uuid := gen_random_uuid();
  v_scooter uuid := gen_random_uuid();
  i integer;
begin
  if not private.is_demo_user() then
    raise exception 'demo_only' using errcode = 'PT403';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  select id into v_trip from public.trips where created_by = v_uid and is_demo limit 1;
  if v_trip is not null then
    return v_trip;
  end if;

  v_before := (v_start - 2 + time '10:00') at time zone v_tz;
  update public.profiles set display_name = 'Aman (you)' where id = v_uid;

  insert into public.trips (name, start_date, end_date, created_by, is_demo)
  values ('Rajasthan Trip', v_start, v_start + 5, v_uid, true)
  returning id into v_trip;

  insert into public.trip_members (trip_id, user_id, display_name, role, joined_at)
  values (v_trip, v_uid, 'Aman (you)', 'admin', v_before) returning id into v_aman;
  insert into public.trip_members (trip_id, display_name, joined_at)
  values (v_trip, 'Riya', v_before) returning id into v_riya;
  insert into public.trip_members (trip_id, display_name, joined_at)
  values (v_trip, 'Karan', v_before) returning id into v_karan;
  insert into public.trip_members (trip_id, display_name, joined_at)
  values (v_trip, 'Neha', (v_start + 3 + time '09:00') at time zone v_tz)
  returning id into v_neha;

  for i in 1..array_length(v_names, 1) loop
    insert into public.route_stops (trip_id, position, name)
    values (v_trip, i - 1, v_names[i]) returning id into v_id;
    v_stops := v_stops || v_id;
  end loop;
  for i in 1..array_length(v_modes, 1) loop
    insert into public.route_segments (trip_id, from_stop_id, to_stop_id, mode)
    values (v_trip, v_stops[i], v_stops[i + 1], v_modes[i]);
  end loop;

  insert into public.expenses
    (id, trip_id, title, amount_minor, category, incurred_at, paid_by, split_type, is_fixed, created_by)
  values
    (v_hotel, v_trip, 'Jaipur hotel booking', 900000, 'stay',
      (v_start + time '14:00') at time zone v_tz, v_aman, 'equal', true, v_aman),
    (v_dinner, v_trip, 'Dinner in Jaipur', 240000, 'food',
      (v_start + 1 + time '20:00') at time zone v_tz, v_riya, 'equal', false, v_aman),
    (v_scooter, v_trip, 'Scooter rental', 120000, 'transport',
      (v_start + 3 + time '11:00') at time zone v_tz, v_karan, 'equal', false, v_aman);

  insert into public.expense_participants (trip_id, expense_id, member_id)
  select v_trip, e.expense_id, m.member_id
  from (values (v_hotel), (v_dinner), (v_scooter)) e (expense_id)
  cross join (values (v_aman), (v_riya), (v_karan)) m (member_id);
  insert into public.expense_participants (trip_id, expense_id, member_id)
  values (v_trip, v_scooter, v_neha);

  insert into public.expense_shares (trip_id, expense_id, member_id, share_minor)
  select v_trip, p.expense_id, p.member_id,
    case p.expense_id when v_hotel then 300000 when v_dinner then 80000 else 30000 end
  from public.expense_participants p where p.trip_id = v_trip;

  return v_trip;
end $$;

revoke all on function
  public.create_trip(text, date, date, text, text, text, text),
  public.create_invitation(uuid, timestamptz),
  public.get_invitation_preview(text),
  public.join_trip(text),
  public.save_expense(uuid, uuid, integer, text, bigint, text, timestamptz, uuid, text, jsonb, boolean, text),
  public.delete_expense(uuid, integer),
  public.create_demo_trip()
from public, anon;

grant execute on function
  public.create_trip(text, date, date, text, text, text, text),
  public.create_invitation(uuid, timestamptz),
  public.get_invitation_preview(text),
  public.join_trip(text),
  public.save_expense(uuid, uuid, integer, text, bigint, text, timestamptz, uuid, text, jsonb, boolean, text),
  public.delete_expense(uuid, integer),
  public.create_demo_trip()
to authenticated;

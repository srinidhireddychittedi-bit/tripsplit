-- Member management: leaving, roles, audited time corrections and invitation
-- revocation. Also teaches save_expense the date-only eligibility rule.

-- A non-null incurred_on means only the date is known; incurred_at then holds
-- local noon of that date, for ordering.
alter table public.expenses add column incurred_on date;
alter table public.expense_participants
  add column override_reason text check (char_length(override_reason) between 1 and 500),
  add column override_at timestamptz;

-- The rules of src/domain/eligibility.ts: [joined, left) for an instant; both the
-- joining and the departure day, in the trip's time zone, for a date.
create function private.was_on_trip(
  p_joined timestamptz, p_left timestamptz, p_timezone text,
  p_at timestamptz, p_on date
) returns boolean
language sql stable set search_path = '' as $$
  select case
    when p_on is null then p_at >= p_joined and (p_left is null or p_at < p_left)
    else p_on >= (p_joined at time zone p_timezone)::date
      and (p_left is null or p_on <= (p_left at time zone p_timezone)::date)
  end;
$$;
revoke all on function private.was_on_trip(timestamptz, timestamptz, text, timestamptz, date)
  from public, anon, authenticated;

-- Locks the member's trip, requires an active admin of it, and returns the
-- member. "No such member" and "not your trip" give the same answer.
create function private.lock_member_as_admin(p_member_id uuid, p_expected_version integer)
returns public.trip_members
language plpgsql set search_path = '' as $$
declare
  v_member public.trip_members;
  v_trip public.trips;
begin
  select * into v_member from public.trip_members where id = p_member_id;
  select * into v_trip from public.trips where id = v_member.trip_id for update;
  if v_trip.id is null or not private.is_trip_admin(v_trip.id) then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_trip.status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;
  -- Read again now that concurrent changes are blocked.
  select * into v_member from public.trip_members where id = p_member_id;
  if v_member.version is distinct from p_expected_version then
    raise exception 'version_conflict' using errcode = 'PT409';
  end if;
  return v_member;
end $$;

create function private.has_other_admin(p_trip_id uuid, p_member_id uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and id <> p_member_id
      and role = 'admin' and left_at is null
  );
$$;

-- Records a membership change and tells readers the trip changed.
create function private.log_member_change(
  p_trip_id uuid, p_member_id uuid, p_action text, p_details jsonb
) returns void
language sql set search_path = '' as $$
  insert into public.activity_logs
    (trip_id, actor_member_id, action, entity_type, entity_id, details)
  select p_trip_id, id, p_action, 'trip_member', p_member_id, p_details
  from public.trip_members
  where trip_id = p_trip_id and user_id = (select auth.uid());

  update public.trips
  set revision = revision + 1, ledger_version = ledger_version + 1
  where id = p_trip_id;
$$;

revoke all on function
  private.lock_member_as_admin(uuid, integer),
  private.has_other_admin(uuid, uuid),
  private.log_member_change(uuid, uuid, text, jsonb)
from public, anon, authenticated;

-- The caller leaves, as of the server's clock.
create function public.leave_trip(p_trip_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_status text;
  v_me public.trip_members;
begin
  select status into v_status from public.trips where id = p_trip_id for update;
  select * into v_me from public.trip_members
    where trip_id = p_trip_id and user_id = v_uid and left_at is null;
  if v_me.id is null then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;
  if v_me.role = 'admin' and not private.has_other_admin(p_trip_id, v_me.id) then
    raise exception 'last_admin' using errcode = 'PT409';
  end if;

  perform private.log_member_change(p_trip_id, v_me.id, 'member.left',
    jsonb_build_object('left_at', now()));
  update public.trip_members set left_at = now(), version = version + 1
    where id = v_me.id;
end $$;

-- An admin records that someone has left, as of the server's clock.
create function public.mark_member_left(p_member_id uuid, p_expected_version integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_member public.trip_members := private.lock_member_as_admin(p_member_id, p_expected_version);
begin
  if v_member.left_at is not null then
    raise exception 'already_left' using errcode = 'PT409';
  end if;
  if v_member.role = 'admin' and not private.has_other_admin(v_member.trip_id, v_member.id) then
    raise exception 'last_admin' using errcode = 'PT409';
  end if;

  -- Logged first: an admin removing themselves is still the actor.
  perform private.log_member_change(v_member.trip_id, v_member.id, 'member.marked_left',
    jsonb_build_object('left_at', now()));
  update public.trip_members set left_at = now(), version = version + 1
    where id = v_member.id;
end $$;

-- Corrects when someone joined or left. Times are wall-clock times in the trip's
-- zone; a null departure puts the person back on the trip. Existing shares are
-- never changed. Returns how many of them now fall outside the new window.
create function public.correct_membership_times(
  p_member_id uuid, p_expected_version integer,
  p_joined_local timestamp, p_reason text, p_left_local timestamp default null
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_member public.trip_members := private.lock_member_as_admin(p_member_id, p_expected_version);
  v_tz text;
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
  select timezone into v_tz from public.trips where id = v_member.trip_id;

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

  if v_joined > now() or v_left > now() then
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

create function public.set_member_role(
  p_member_id uuid, p_expected_version integer, p_role text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_member public.trip_members := private.lock_member_as_admin(p_member_id, p_expected_version);
begin
  if p_role is null or p_role not in ('admin', 'member') then
    raise exception 'invalid_role' using errcode = 'PT400';
  end if;
  if v_member.role = p_role then
    return;
  end if;
  if p_role = 'admin' and (v_member.user_id is null or v_member.left_at is not null) then
    raise exception 'cannot_promote' using errcode = 'PT409';
  end if;
  if p_role = 'member' and v_member.left_at is null
     and not private.has_other_admin(v_member.trip_id, v_member.id) then
    raise exception 'last_admin' using errcode = 'PT409';
  end if;

  perform private.log_member_change(v_member.trip_id, v_member.id, 'member.role_changed',
    jsonb_build_object('before', v_member.role, 'after', p_role));
  update public.trip_members set role = p_role, version = version + 1
    where id = v_member.id;
end $$;

-- Turns off the current link and code without making new ones.
create function public.revoke_invitation(p_trip_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
begin
  if not private.is_trip_admin(p_trip_id) then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  update public.trip_invitations set revoked_at = now()
  where trip_id = p_trip_id and revoked_at is null;
end $$;

-- save_expense gains p_incurred_on and records why and when an override was made.
drop function public.save_expense(
  uuid, uuid, integer, text, bigint, text, timestamptz, uuid, text, jsonb, boolean, text
);

create function public.save_expense(
  p_trip_id uuid, p_expense_id uuid, p_expected_version integer,
  p_title text, p_amount_minor bigint, p_category text, p_incurred_at timestamptz,
  p_paid_by uuid, p_split_type text, p_shares jsonb,
  p_is_fixed boolean default false, p_notes text default null,
  p_incurred_on date default null
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_me public.trip_members;
  v_status text;
  v_tz text;
  v_at timestamptz;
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
  v_reason text;
begin
  -- Locking the trip serialises ledger writes and the "still active" check.
  select status, timezone into v_status, v_tz
    from public.trips where id = p_trip_id for update;
  select * into v_me from public.trip_members
    where trip_id = p_trip_id and user_id = v_uid and left_at is null;
  if v_me.id is null then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  if v_status <> 'active' then
    raise exception 'trip_closed' using errcode = 'PT409';
  end if;
  v_at := case
    when p_incurred_on is null then p_incurred_at
    else (p_incurred_on + time '12:00') at time zone v_tz
  end;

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
      id, trip_id, title, amount_minor, category, incurred_at, incurred_on, paid_by,
      split_type, is_fixed, notes, created_by
    ) values (
      p_expense_id, p_trip_id, btrim(p_title), p_amount_minor, p_category, v_at, p_incurred_on,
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
      incurred_at = v_at, incurred_on = p_incurred_on, paid_by = p_paid_by,
      split_type = p_split_type, is_fixed = p_is_fixed, notes = p_notes, version = v_version
    where id = p_expense_id;
    delete from public.expense_participants where expense_id = p_expense_id;
  end if;

  for v_item in
    select (e ->> 'member_id')::uuid as member_id,
           (e ->> 'share_minor')::bigint as share_minor,
           nullif(btrim(e ->> 'override_reason'), '') as reason
    from jsonb_array_elements(p_shares) e
  loop
    select * into v_member from public.trip_members
      where trip_id = p_trip_id and id = v_item.member_id;
    if v_member.id is null then
      raise exception 'unknown_member' using errcode = 'PT400';
    end if;

    v_override := not private.was_on_trip(
      v_member.joined_at, v_member.left_at, v_tz, v_at, p_incurred_on);
    if v_override and v_me.role <> 'admin' then
      raise exception 'ineligible_member' using errcode = 'PT403';
    end if;
    v_reason := case when v_override then coalesce(v_item.reason, 'Included by a trip admin') end;

    insert into public.expense_participants
      (trip_id, expense_id, member_id, is_override, override_by, override_reason, override_at)
    values (p_trip_id, p_expense_id, v_member.id, v_override,
            case when v_override then v_me.id end, v_reason,
            case when v_override then now() end);
    insert into public.expense_shares (trip_id, expense_id, member_id, share_minor)
    values (p_trip_id, p_expense_id, v_member.id, v_item.share_minor);

    if v_override then
      insert into public.activity_logs
        (trip_id, actor_member_id, action, entity_type, entity_id, details)
      values (p_trip_id, v_me.id, 'expense.override', 'expense', p_expense_id,
              jsonb_build_object('member_id', v_member.id, 'reason', v_reason));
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

revoke all on function
  public.leave_trip(uuid),
  public.mark_member_left(uuid, integer),
  public.correct_membership_times(uuid, integer, timestamp, text, timestamp),
  public.set_member_role(uuid, integer, text),
  public.revoke_invitation(uuid),
  public.save_expense(uuid, uuid, integer, text, bigint, text, timestamptz, uuid, text, jsonb, boolean, text, date)
from public, anon;

grant execute on function
  public.leave_trip(uuid),
  public.mark_member_left(uuid, integer),
  public.correct_membership_times(uuid, integer, timestamp, text, timestamp),
  public.set_member_role(uuid, integer, text),
  public.revoke_invitation(uuid),
  public.save_expense(uuid, uuid, integer, text, bigint, text, timestamptz, uuid, text, jsonb, boolean, text, date)
to authenticated;

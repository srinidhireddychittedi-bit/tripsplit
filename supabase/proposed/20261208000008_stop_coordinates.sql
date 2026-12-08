-- PROPOSED, NOT APPLIED. For review before it moves to supabase/migrations.
--
-- Saves the coordinates of a place the person explicitly chose from the lookup,
-- so maps no longer look names up again on every view. route_stops already has
-- latitude and longitude (0001); only a way to write them is missing.
--
-- Additive only: no existing function, policy or grant changes. It follows the
-- route rules of 0006: same lock, same version check, same audit log, and it
-- bumps route_version through private.log_route_change.

begin;

create function public.set_stop_coordinates(
  p_stop_id uuid, p_expected_route_version integer,
  p_latitude double precision, p_longitude double precision
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_trip_id uuid;
begin
  perform private.require_user();
  select trip_id into v_trip_id from public.route_stops where id = p_stop_id;
  if v_trip_id is null then
    raise exception 'forbidden' using errcode = 'PT403';
  end if;
  perform private.lock_route(v_trip_id, p_expected_route_version);

  -- Both or neither, inside the real range; null clears them.
  if (p_latitude is null) <> (p_longitude is null)
     or p_latitude not between -90 and 90
     or p_longitude not between -180 and 180 then
    raise exception 'invalid_coordinates' using errcode = 'PT400';
  end if;

  update public.route_stops
    set latitude = p_latitude, longitude = p_longitude, updated_at = now()
    where id = p_stop_id;
  perform private.log_route_change(v_trip_id, p_stop_id, 'route.stop_located',
    jsonb_build_object('located', p_latitude is not null));
end $$;

revoke all on function
  public.set_stop_coordinates(uuid, integer, double precision, double precision)
from public, anon;

grant execute on function
  public.set_stop_coordinates(uuid, integer, double precision, double precision)
to authenticated;

commit;

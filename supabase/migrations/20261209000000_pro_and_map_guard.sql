-- 1) Pro membership paid outside the app (bank transfer or cash).
--    The admin switches it on for a venue until a date; null means free.
alter table venues add column if not exists pro_until timestamptz;

-- The view lists venue columns as they were when it was made: rebuild it so
-- it includes the new one.
drop view if exists venues_with_coords;
create view venues_with_coords with (security_invoker = true) as
select v.*, st_y(v.location::geometry) as lat, st_x(v.location::geometry) as lng
from venues v;
grant select on venues_with_coords to anon, authenticated;

create or replace function admin_set_pro(p_venue_id uuid, p_until timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_admin(), false) then
    raise exception 'not_admin';
  end if;
  update venues set pro_until = p_until where id = p_venue_id;
end;
$$;
grant execute on function admin_set_pro(uuid, timestamptz) to authenticated;

-- 2) Google Maps guard: Google is free up to a number of map loads a month.
--    Every map opened is counted here; past the limit the app shows the free
--    OpenStreetMap map until the next month. Change the limit in the SQL editor:
--      update app_config set google_map_monthly_limit = 8000;
alter table app_config add column if not exists google_map_monthly_limit integer not null default 8000;

create table if not exists map_loads (
  month date primary key,
  count integer not null default 0
);
alter table map_loads enable row level security;
drop policy if exists "admins see map loads" on map_loads;
create policy "admins see map loads" on map_loads for select using (is_admin());

create or replace function use_google_map() returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  insert into map_loads (month, count) values (date_trunc('month', now())::date, 1)
  on conflict (month) do update set count = map_loads.count + 1
  returning count into v_count;
  return v_count <= coalesce((select google_map_monthly_limit from app_config), 8000);
end;
$$;
grant execute on function use_google_map() to anon, authenticated;

-- One area's own page (mockup 195).
--
-- Until now an area was a row in a list on its town's page. It needs a
-- page of its own for the question the list cannot answer: how do
-- businesses end up here? Three different things bring them, and they
-- are worth seeing side by side, because only one of them is a choice
-- somebody made:
--
--   the area's name, typed as their area
--   an old name of it, typed as their area, still matching
--   a name sorted as this area, typed as their town
--
-- The third is the one with buttons on it. The first two happen by
-- themselves, which is the point of an alias.

create or replace function public.area_for_admin(in_city_slug text, in_area_slug text)
returns table (
  id uuid,
  city_id uuid,
  city_name text,
  city_slug text,
  name text,
  slug text,
  aliases text[],
  created_by_business boolean,
  reviewed_at timestamptz,
  live_businesses bigint,
  all_businesses bigint,
  leads bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.id, a.city_id, c.name, c.slug, a.name, a.slug, a.aliases,
    a.created_by_business, a.reviewed_at,
    (
      select count(*) from public.business_locations l
      join public.businesses b on b.id = l.business_id
      where l.area_id = a.id and b.approval_status = 'approved'
        and b.closed_at is null and b.demo_at is null
    ),
    (select count(*) from public.business_locations l where l.area_id = a.id),
    (select count(*) from public.leads l where l.area_id = a.id)
  from public.areas a
  join public.cities c on c.id = a.city_id
  where a.slug = in_area_slug
    and (c.slug = in_city_slug or in_city_slug = any (c.slug_history))
    and public.is_platform_admin();
$$;

revoke all on function public.area_for_admin(text, text) from public, anon;
grant execute on function public.area_for_admin(text, text) to authenticated;

comment on function public.area_for_admin(text, text) is
  'One area and its numbers, for its own page (mockup 195). Found by its '
  'town''s slug and its own, so an old town address keeps working.';

-- "How businesses end up here" (mockup 195). One row per thing people
-- typed, with how many it brought and whether it is a sorted name --
-- the only kind that can be moved or unsorted from here.
create or replace function public.area_routes(for_area_id uuid)
returns table (
  typed text,
  variants text[],
  kind text,
  name_key text,
  district_code text,
  district_name text,
  businesses bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with area as (
    select a.id, a.city_id, a.name, a.aliases
    from public.areas a
    where a.id = for_area_id and public.is_platform_admin()
  ),
  -- What businesses wrote in the area field, grouped by what it means
  -- rather than by its spelling: the name itself, or one of its old
  -- names.
  as_area as (
    select
      case
        when public.place_key(l.region) = public.place_key(area.name) then area.name
        else (
          select x from unnest(area.aliases) x
          where public.place_key(x) = public.place_key(l.region)
          limit 1
        )
      end as typed,
      btrim(l.region) as spelling
    from public.business_locations l, area
    where l.area_id = area.id
      and l.region is not null
      and btrim(l.region) <> ''
      and (
        public.place_key(l.region) = public.place_key(area.name)
        or exists (
          select 1 from unnest(area.aliases) x
          where public.place_key(x) = public.place_key(l.region)
        )
      )
  ),
  grouped as (
    select
      typed,
      array_agg(distinct spelling) filter (where spelling <> typed) as variants,
      count(*) as businesses
    from as_area
    where typed is not null
    group by typed
  )
  select
    g.typed,
    coalesce(g.variants, '{}'),
    case when public.place_key(g.typed) = public.place_key((select name from area))
      then 'area' else 'alias' end,
    null::text,
    null::text,
    null::text,
    g.businesses
  from grouped g

  union all

  -- A name somebody sorted as this area: typed as their town, filed
  -- here. This is the row with Move and Unsort on it.
  select
    t.example_name,
    '{}'::text[],
    'sorted_name',
    t.name_key,
    t.district_code,
    coalesce((
      select p.district_name from public.postcode_lookups p
      where p.district_code = t.district_code limit 1
    ), t.district_code),
    (
      select count(*) from public.business_locations l
      where l.area_id = t.area_id
        and public.place_key(l.city) = t.name_key
    )
  from public.town_names t
  where t.area_id = for_area_id and public.is_platform_admin()

  order by 7 desc, 1;
$$;

revoke all on function public.area_routes(uuid) from public, anon;
grant execute on function public.area_routes(uuid) to authenticated;

comment on function public.area_routes(uuid) is
  'The three ways a business ends up in an area (mockup 195): its name '
  'typed as their area, an old name of it typed as their area, or a name '
  'somebody sorted as this area and typed as their town.';

-- The businesses in one area, with what their own page says about
-- where they are -- which is the column that makes the difference
-- between an area and a town visible (mockup 195).
create or replace function public.businesses_in_area(for_area_id uuid)
returns table (
  id uuid,
  name text,
  slug text,
  street text,
  street_private boolean,
  postcode text,
  says_town text,
  says_area text,
  live boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.id, b.name, b.slug,
    l.address_line_1, coalesce(l.street_private, false), l.postal_code,
    l.city, l.region,
    b.approval_status = 'approved' and b.closed_at is null
  from public.business_locations l
  join public.businesses b on b.id = l.business_id
  where l.area_id = for_area_id and public.is_platform_admin()
  order by b.name;
$$;

revoke all on function public.businesses_in_area(uuid) from public, anon;
grant execute on function public.businesses_in_area(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Correcting refile_locations from 20270516090000
-- ---------------------------------------------------------------------------

-- It only wrote a row when the town or the area had changed:
--
--   and (city_id is distinct from loc.city_id
--        or area_id is distinct from loc.area_id)
--
-- file_location also sets region, and after an area merge the area_id
-- has already moved -- merge_area_into does that itself -- so the
-- guard was false and the region was never written. A business that
-- typed "Larkhal" kept reading "Larkhal" on its page after Larkhal and
-- Larkhall became one area.
--
-- That was an accident, not the model: file_location canonicalises the
-- area on purpose when they typed one, because the area field is a
-- choice from a town's areas rather than free text. The town is the
-- other way round and stays exactly as typed, which is the line above
-- it:
--
--   loc.city := typed_town;
--
-- So region joins the comparison.
create or replace function public.refile_locations(unfiled_only boolean default false)
returns table (locations bigint, leads bigint, previews bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  row_id uuid;
  loc public.business_locations;
  moved bigint := 0;
begin
  if not public.is_platform_admin() and auth.uid() is not null then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  perform set_config('promotello.refiling', 'on', true);

  for row_id in
    select l.id from public.business_locations l
    where not unfiled_only or l.city_id is null
  loop
    select * into loc from public.business_locations where id = row_id;
    loc := public.file_location(loc);

    update public.business_locations
    set city_id = loc.city_id, area_id = loc.area_id, region = loc.region
    where id = row_id
      and (city_id is distinct from loc.city_id
        or area_id is distinct from loc.area_id
        or region is distinct from loc.region);

    if found then moved := moved + 1; end if;
  end loop;

  perform set_config('promotello.refiling', 'off', true);

  return query select moved, public.refile_leads(), 0::bigint;
end;
$$;

revoke all on function public.refile_locations(boolean) from public, anon;
grant execute on function public.refile_locations(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Moving an area to another town (mockup 195)
-- ---------------------------------------------------------------------------

-- "I filed Fishponds under Bristol, but it belongs to Keynsham."
--
-- The area moves, and every name sorted as this area moves with it:
-- town_names holds city_id and area_id together, and they have to
-- agree or a business would be filed in one town with an area in
-- another.
--
-- Then everything is re-filed, which settles the rest. A business that
-- typed a town filing it into Bristol and "Fishponds" as its area
-- loses the area, because file_location only takes an area from the
-- town it filed into. That is the honest outcome rather than a
-- half-move, and the count says how many it was.
create or replace function public.move_area_to_city(for_area_id uuid, into_city_id uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  before_city uuid;
  taken text;
  moved bigint;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  select city_id into before_city from public.areas where id = for_area_id;

  if before_city is null then
    raise exception using errcode = 'P0002', message = 'That area has gone.';
  end if;

  if before_city = into_city_id then
    return 0;
  end if;

  -- An area of that name already there would make two, and the unique
  -- (city_id, name) would refuse it anyway -- with a message nobody
  -- can act on.
  select a.name into taken
  from public.areas a
  where a.city_id = into_city_id
    and public.place_key(a.name) = (select public.place_key(name) from public.areas where id = for_area_id);

  if taken is not null then
    raise exception using errcode = 'P0001',
      message = 'That town already has an area called ' || taken || '. Merge them instead.';
  end if;

  update public.areas set city_id = into_city_id where id = for_area_id;

  -- The names sorted as this area follow it, or they would file a
  -- business into one town with an area in another.
  update public.town_names set city_id = into_city_id where area_id = for_area_id;

  select locations into moved from public.refile_locations(false);

  perform public.log_city_change(
    'area_moved', 'area', for_area_id,
    jsonb_build_object('from_city_id', before_city, 'to_city_id', into_city_id,
                       'locations_refiled', moved)
  );

  return moved;
end;
$$;

revoke all on function public.move_area_to_city(uuid, uuid) from public, anon;
grant execute on function public.move_area_to_city(uuid, uuid) to authenticated;

alter table public.audit_logs drop constraint if exists audit_logs_action_check;

alter table public.audit_logs
  add constraint audit_logs_action_check check (action = any (array[
    'business_created', 'business_approved', 'business_rejected',
    'business_suspended', 'business_deleted',
    'offer_created', 'offer_approved', 'offer_rejected', 'offer_suspended',
    'invitation_created', 'invitation_accepted', 'invitation_revoked',
    'member_role_changed', 'member_removed',
    'redemption_created', 'redemption_used',
    'city_created', 'city_renamed', 'city_merged', 'city_hidden',
    'city_shown', 'city_reviewed', 'city_centre_moved', 'city_photos_changed',
    'council_split_out',
    'area_created', 'area_renamed', 'area_merged', 'area_reviewed',
    'town_as_given_kept', 'town_as_given_made_an_area',
    'town_name_sorted', 'town_name_moved', 'town_name_unsorted',
    -- Moving an area to another town (20270517090000).
    'area_moved'
  ]));

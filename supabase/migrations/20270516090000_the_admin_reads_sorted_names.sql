-- The admin's towns-and-cities pages, reading names instead of councils.
--
-- 20270513090000 dropped city_districts, town_as_given and
-- says_its_in_dismissed_at, and left the functions that read them. A
-- missing relation is an error, not an empty result, so both pages
-- were broken: cities_for_admin could not run at all, which is the
-- whole list (mockup 188), and says_its_in powered a panel on a town's
-- page (mockup 189) that the sorted model does not have.
--
-- There is no "says it's in" any more. A business types its town; the
-- name is either sorted, in which case the town's page lists it under
-- "Names that go here", or it is not, in which case it is on To sort.
-- Nothing is filed somewhere while claiming to be somewhere else, so
-- there is nothing to reconcile and no panel for doing it.
--
-- cities_for_admin returns a different shape, so it is dropped and
-- made again rather than replaced: districts (which came from
-- city_districts) becomes names_here, and says_its_in goes.

-- ---------------------------------------------------------------------------
-- 1. The list (mockup 188)
-- ---------------------------------------------------------------------------

drop function if exists public.cities_for_admin();

create or replace function public.cities_for_admin()
returns table (
  id uuid,
  country text,
  name text,
  slug text,
  aliases text[],
  -- The sorted names that file a business here, as the column of that
  -- title shows them.
  names_here text[],
  hidden boolean,
  hidden_reason text,
  reviewed_at timestamptz,
  created_at timestamptz,
  latitude double precision,
  longitude double precision,
  hero_image_url text,
  feature_image_url text,
  live_businesses bigint,
  all_businesses bigint,
  leads bigint,
  areas bigint,
  new_areas bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id, c.country, c.name, c.slug, c.aliases,
    coalesce((
      select array_agg(t.example_name order by t.example_name)
      from public.town_names t where t.city_id = c.id
    ), '{}'),
    c.hidden, c.hidden_reason, c.reviewed_at, c.created_at,
    c.latitude, c.longitude, c.hero_image_url, c.feature_image_url,
    (
      select count(*) from public.business_locations l
      join public.businesses b on b.id = l.business_id
      where l.city_id = c.id and b.approval_status = 'approved'
        and b.closed_at is null and b.demo_at is null
    ),
    (select count(*) from public.business_locations l where l.city_id = c.id),
    (select count(*) from public.leads l where l.city_id = c.id),
    (select count(*) from public.areas a where a.city_id = c.id),
    (select count(*) from public.areas a where a.city_id = c.id and a.reviewed_at is null)
  from public.cities c
  where public.is_platform_admin()
  order by c.name;
$$;

revoke all on function public.cities_for_admin() from public, anon;
grant execute on function public.cities_for_admin() to authenticated;

comment on function public.cities_for_admin() is
  'Every town or city with the numbers the list shows (mockup 188), and '
  'the sorted names that file a business into each.';

-- ---------------------------------------------------------------------------
-- 2. The names on one town's page (mockup 189)
-- ---------------------------------------------------------------------------

-- What "Names that go here" lists, with enough to move or unsort each
-- one: the council is part of a name's identity, because the same name
-- in two councils is two separate choices.
create or replace function public.town_names_for_city(for_city_id uuid)
returns table (
  country text,
  name_key text,
  example_name text,
  -- The other spellings businesses used for the same name, which the
  -- panel shows as 'also "bath", "Bath Spa"'.
  variants text[],
  district_code text,
  district_name text,
  area_id uuid,
  area_name text,
  businesses bigint,
  sorted_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    t.country, t.name_key, t.example_name,
    coalesce((
      select array_agg(distinct btrim(l.city))
      from public.business_locations l
      where l.city_id = for_city_id
        and public.place_key(l.city) = t.name_key
        and btrim(l.city) <> t.example_name
    ), '{}'),
    t.district_code,
    -- The council's name is held on the lookups rather than with the
    -- name, so it comes from any postcode in that council.
    coalesce((
      select p.district_name from public.postcode_lookups p
      where p.district_code = t.district_code limit 1
    ), t.district_code),
    t.area_id,
    (select a.name from public.areas a where a.id = t.area_id),
    (
      select count(*) from public.business_locations l
      where l.city_id = for_city_id
        and public.place_key(l.city) = t.name_key
    ),
    t.sorted_at
  from public.town_names t
  where t.city_id = for_city_id and public.is_platform_admin()
  order by t.example_name;
$$;

revoke all on function public.town_names_for_city(uuid) from public, anon;
grant execute on function public.town_names_for_city(uuid) to authenticated;

comment on function public.town_names_for_city(uuid) is
  'The sorted names that file a business into this town (mockup 189), with '
  'the council each was sorted under: the same name in two councils is two '
  'separate choices.';

-- ---------------------------------------------------------------------------
-- 3. What the sorted model does not have
-- ---------------------------------------------------------------------------

-- Its body reads town_as_given, which has gone, and the panel it drew
-- is not part of sorting names.
drop function if exists public.says_its_in(uuid);

-- ---------------------------------------------------------------------------
-- 4. Checking a postcode (mockup 190)
-- ---------------------------------------------------------------------------

-- The old one joined city_districts to answer "which city owns this
-- council", and said 'would_make_a_city' when nothing did. Neither
-- means anything now: a town is not made from a council and does not
-- make itself, so the question became "which names are already sorted
-- around here, and where do they go".
--
-- 'nothing_sorted' is its own answer rather than an empty 'found',
-- because the page says something different for it: a business here
-- goes on To sort until somebody places the name it types, and its
-- page works meanwhile.
--
-- The shape changes, so it is dropped and made again.

drop function if exists public.postcode_check(text, text);

create or replace function public.postcode_check(in_country text, full_postcode text)
returns table (
  outcome text,
  built_up_area text,
  travel_to_work_area text,
  district_code text,
  district_name text,
  sector text,
  -- One per name sorted in this council: what was typed, where it goes
  -- and how many businesses it carries.
  names jsonb,
  unsupported_place text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  look public.postcode_lookups;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  unsupported_place := public.unsupported_postcode_area(in_country, full_postcode);

  if unsupported_place is not null then
    outcome := 'unsupported';
    return next;
    return;
  end if;

  select * into look
  from public.postcode_lookups
  where country = in_country and postcode = full_postcode;

  if look.postcode is null then
    outcome := 'not_found';
    return next;
    return;
  end if;

  built_up_area := look.built_up_area;
  travel_to_work_area := look.travel_to_work_area;
  district_code := look.district_code;
  district_name := look.district_name;
  sector := look.sector;

  select jsonb_agg(row order by row->>'typed') into names
  from (
    select jsonb_build_object(
      'typed', t.example_name,
      'city_name', c.name,
      'city_slug', c.slug,
      'area_name', (select a.name from public.areas a where a.id = t.area_id),
      'businesses', (
        select count(*) from public.business_locations l
        where l.city_id = t.city_id
          and public.place_key(l.city) = t.name_key
      )
    ) as row
    from public.town_names t
    join public.cities c on c.id = t.city_id
    where t.country = look.country and t.district_code = look.district_code
  ) rows;

  outcome := case when names is null then 'nothing_sorted' else 'found' end;

  return next;
end;
$$;

revoke all on function public.postcode_check(text, text) from public, anon;
grant execute on function public.postcode_check(text, text) to authenticated;

comment on function public.postcode_check(text, text) is
  'What the lookup says about a postcode, and which names are already '
  'sorted in its council (mockup 190). "nothing_sorted" is its own answer: '
  'a business there goes on To sort, and its page works meanwhile.';

-- ---------------------------------------------------------------------------
-- 5. Re-filing, which nothing could do any more
-- ---------------------------------------------------------------------------

-- refile_locations read l.town_as_given and called city_named(), and
-- refile_leads called city_for_district(). 20270513090000 dropped all
-- three, and left both functions in place reading them.
--
-- plpgsql does not check a body until it runs, so nothing complained
-- until something ran them -- and five things do: rename_city,
-- merge_city_into, the two area merges and the daily cron. Renaming a
-- town, the thing this admin is most used for, failed on its last
-- statement and took the rename with it.
--
-- file_location() (20270513090000) already knows how to file one
-- location from the sorted names. These two are the whole-table
-- versions of it, so there is one rule in one place and these only
-- decide which rows to put through it.

-- Both return something different now, so both are dropped first.
drop function if exists public.refile_locations(boolean);
-- The old one took a flag it no longer has any use for: a lead is
-- filed by its council or not at all, and there is nothing to skip.
drop function if exists public.refile_leads(boolean);
drop function if exists public.refile_leads();
drop function if exists public.refile_previews(boolean);
drop function if exists public.refile_previews();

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
  -- A platform admin on the towns page, or the daily cron, which runs
  -- with the service role and so has no auth.uid(). anon is not
  -- granted execute, so a null uid here is the cron and nothing else.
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
      and (city_id is distinct from loc.city_id or area_id is distinct from loc.area_id);

    if found then moved := moved + 1; end if;
  end loop;

  perform set_config('promotello.refiling', 'off', true);

  return query select moved, public.refile_leads(), 0::bigint;
end;
$$;

revoke all on function public.refile_locations(boolean) from public, anon;
grant execute on function public.refile_locations(boolean) to authenticated;

-- A lead has no town of its own: nobody has filled the form in yet, so
-- there is no name to sort. What it has is a postcode, and so a
-- council -- and when every name sorted in that council points at one
-- town, the lead belongs to that town. When two do, it belongs to
-- neither, and stays unfiled until somebody claims it and types.
--
-- This is the same rule 20270513090000's backfill used on the
-- businesses already filed, for the same reason.
create or replace function public.refile_leads()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  moved bigint := 0;
begin
  if not public.is_platform_admin() and auth.uid() is not null then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  with one_town as (
    select t.country, t.district_code, min(t.city_id::text)::uuid as city_id
    from public.town_names t
    group by t.country, t.district_code
    having count(distinct t.city_id) = 1
  ),
  filed as (
    update public.leads l
    set city_id = o.city_id
    from public.postcode_lookups p, one_town o
    where p.country = 'GB'
      and p.postcode = l.postcode
      and o.country = p.country
      and o.district_code = p.district_code
      and l.city_id is distinct from o.city_id
    returning 1
  )
  select count(*) into moved from filed;

  return moved;
end;
$$;

revoke all on function public.refile_leads() from public, anon;
grant execute on function public.refile_leads() to authenticated;

comment on function public.refile_locations(boolean) is
  'Puts every location (or only the unfiled ones) back through '
  'file_location, which is the one place that knows how a sorted name '
  'files a business. Called after a rename or a merge, and nightly.';

comment on function public.refile_leads() is
  'Files a lead by its council, when every name sorted there points at one '
  'town. A lead has no typed town of its own, so there is nothing else to '
  'go on; two towns in one council means it stays unfiled.';

-- "How much would move", for the line on the towns page. Broken the
-- same way as the two above: city_named(), city_districts and
-- town_as_given. It counts rather than moves, so file_location cannot
-- be reused here -- what it compares instead is each location against
-- the sorted name for what it typed, which is the same rule written as
-- a question.
drop function if exists public.refile_preview();

create or replace function public.refile_preview()
returns table (
  locations_moving bigint,
  locations_unfiled bigint,
  leads_moving bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with filed as (
    select
      l.id,
      l.city_id,
      (
        select t.city_id from public.town_names t
        join public.postcode_lookups p
          on p.country = t.country and p.district_code = t.district_code
        where t.country = coalesce(nullif(btrim(l.country_code), ''), 'GB')
          and t.name_key = public.place_key(l.city)
          and p.postcode = l.postal_code
        limit 1
      ) as belongs_to
    from public.business_locations l
    where public.is_platform_admin() or auth.uid() is null
  )
  select
    (select count(*) from filed where city_id is distinct from belongs_to),
    (select count(*) from filed where belongs_to is null),
    (
      select count(*) from public.leads l
      join public.postcode_lookups p on p.country = 'GB' and p.postcode = l.postcode
      join (
        select t.country, t.district_code, min(t.city_id::text)::uuid as city_id
        from public.town_names t
        group by t.country, t.district_code
        having count(distinct t.city_id) = 1
      ) o on o.country = p.country and o.district_code = p.district_code
      where l.city_id is distinct from o.city_id
    );
$$;

revoke all on function public.refile_preview() from public, anon;
grant execute on function public.refile_preview() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Merging two towns
-- ---------------------------------------------------------------------------

-- Both halves counted and moved city_districts, which has gone. What
-- moves now is the names: merging two towns means every name that
-- filed a business into one files it into the other from here on, each
-- still under the council it was sorted in.
--
-- "councils" becomes "names" in the preview, so the page can say what
-- it is really about to move. The shape changes, so it is dropped and
-- made again; only those lines differ from 20270510090000.

drop function if exists public.merge_city_preview(uuid, uuid);

create or replace function public.merge_city_preview(from_city_id uuid, into_city_id uuid)
returns table (
  businesses bigint,
  leads bigint,
  areas_joining bigint,
  areas_merging bigint,
  names bigint,
  from_slug text,
  into_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  select count(*) into businesses from public.business_locations where city_id = from_city_id;
  select count(*) into leads from public.leads where city_id = from_city_id;
  select count(*) into names from public.town_names where city_id = from_city_id;

  select
    count(*) filter (where not taken),
    count(*) filter (where taken)
  into areas_joining, areas_merging
  from (
    select exists (
      select 1 from public.areas t
      where t.city_id = into_city_id
        and (public.place_key(t.name) = public.place_key(a.name)
          or exists (select 1 from unnest(t.aliases) x where public.place_key(x) = public.place_key(a.name)))
    ) as taken
    from public.areas a
    where a.city_id = from_city_id
  ) each_area;

  select slug into from_slug from public.cities where id = from_city_id;
  select name into into_name from public.cities where id = into_city_id;

  return next;
end;
$$;

revoke all on function public.merge_city_preview(uuid, uuid) from public, anon;
grant execute on function public.merge_city_preview(uuid, uuid) to authenticated;

-- One line of merge_city_into: the names follow the businesses.
create or replace function public.move_town_names_to(from_city_id uuid, into_city_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.town_names set city_id = into_city_id
  where city_id = from_city_id and public.is_platform_admin();
$$;

revoke all on function public.move_town_names_to(uuid, uuid) from public, anon;
grant execute on function public.move_town_names_to(uuid, uuid) to authenticated;

-- merge_city_into, with that one line changed and nothing else.
create or replace function public.merge_city_into(from_city_id uuid, into_city_id uuid)
returns public.cities
language plpgsql
security definer
set search_path = public
as $$
declare
  gone public.cities;
  kept public.cities;
  moved_areas integer := 0;
  merged_areas integer := 0;
  area_row public.areas;
  twin uuid;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  if from_city_id = into_city_id then
    raise exception using errcode = 'P0001', message = 'Choose a different city to merge in.';
  end if;

  select * into gone from public.cities where id = from_city_id;
  select * into kept from public.cities where id = into_city_id;

  if gone.id is null or kept.id is null then
    raise exception using errcode = 'P0002', message = 'One of those cities has gone.';
  end if;

  if gone.country <> kept.country then
    raise exception using errcode = 'P0001', message = 'Cities in different countries cannot be merged.';
  end if;

  perform set_config('promotello.refiling', 'on', true);

  -- Areas first, so that nothing points at an area that is about to be
  -- deleted with its city.
  for area_row in select * from public.areas where city_id = from_city_id loop
    select id into twin
    from public.areas t
    where t.city_id = into_city_id
      and (public.place_key(t.name) = public.place_key(area_row.name)
        or exists (select 1 from unnest(t.aliases) x where public.place_key(x) = public.place_key(area_row.name)))
    limit 1;

    if twin is null then
      update public.areas
      set city_id = into_city_id,
          slug = public.area_slug_for(into_city_id, area_row.name, area_row.id)
      where id = area_row.id;

      moved_areas := moved_areas + 1;
    else
      update public.business_locations set area_id = twin where area_id = area_row.id;
      update public.leads set area_id = twin where area_id = area_row.id;
      update public.lead_candidates set area_id = twin where area_id = area_row.id;

      -- The name it was known by keeps working.
      update public.areas
      set aliases = (
        select coalesce(array_agg(distinct a), '{}')
        from unnest(aliases || array[area_row.name] || area_row.aliases) a
        where public.place_key(a) is not null and public.place_key(a) <> public.place_key(name)
      )
      where id = twin;

      delete from public.areas where id = area_row.id;
      merged_areas := merged_areas + 1;
    end if;

    twin := null;
  end loop;

  update public.business_locations set city_id = into_city_id where city_id = from_city_id;
  update public.leads set city_id = into_city_id where city_id = from_city_id;
  -- The names follow: every name that filed a business into the town
  -- being merged away files it into the one that is kept, each still
  -- under the council it was sorted in. This is the line that used to
  -- move city_districts (20270516090000).
  update public.town_names set city_id = into_city_id where city_id = from_city_id;

  update public.cities
  set aliases = (
        select coalesce(array_agg(distinct a), '{}')
        from unnest(kept.aliases || array[gone.name] || gone.aliases) a
        where public.place_key(a) is not null and public.place_key(a) <> public.place_key(kept.name)
      ),
      slug_history = (
        select coalesce(array_agg(distinct s), '{}')
        from unnest(kept.slug_history || array[gone.slug] || gone.slug_history) s
        where s <> kept.slug
      )
  where id = into_city_id
  returning * into kept;

  delete from public.cities where id = from_city_id;

  perform set_config('promotello.refiling', 'off', true);

  perform public.log_city_change('city_merged', 'city', into_city_id, jsonb_build_object(
    'merged_in', gone.name, 'merged_in_slug', gone.slug,
    'areas_moved', moved_areas, 'areas_merged', merged_areas
  ));

  perform public.refile_locations();

  return kept;
end;
$$;


-- Tidying a city
--
-- Cities, councils and areas are made by businesses signing up
-- (20270508090000), so everything here is optional tidying rather than a
-- step anything waits for. **Nothing in this file can stop a business
-- signing up or going live**, and none of it has to happen for a city to
-- work.
--
-- What it is for: the council's name is not always what people say
-- ("Bath and North East Somerset" is Bath), two councils are sometimes one
-- city in everybody's head, and an area typed by a business is sometimes
-- "Larkhal" when there is already a Larkhall.
--
-- Every change that moves anything goes through a preview function first,
-- so the page can say "12 businesses and 40 leads will move to Bath"
-- before anybody presses anything (mockups 189 and 190). Every change is
-- written to the audit log. Platform admins only, checked in here rather
-- than in a policy, so no page and no future route can get round it.
--
-- Moving things is always the same two steps: change which city owns a
-- council, or which area a location points at, and then re-file. The
-- model in file_location() works out the rest, which is why there is no
-- second copy of it in here.

-- ---------------------------------------------------------------------------
-- 1. The audit log learns the words for a city
-- ---------------------------------------------------------------------------

alter table public.audit_logs drop constraint if exists audit_logs_action_check;

alter table public.audit_logs
  add constraint audit_logs_action_check check (action = any (array[
    'business_created', 'business_approved', 'business_rejected',
    'business_suspended', 'business_deleted',
    'offer_created', 'offer_approved', 'offer_rejected', 'offer_suspended',
    'invitation_created', 'invitation_accepted', 'invitation_revoked',
    'member_role_changed', 'member_removed',
    'redemption_created', 'redemption_used',
    -- A city makes itself, so the first of these is written by the
    -- location trigger rather than by a person.
    'city_created', 'city_renamed', 'city_merged', 'city_hidden',
    'city_shown', 'city_reviewed', 'city_centre_moved', 'city_photos_changed',
    'council_split_out',
    'area_created', 'area_renamed', 'area_merged', 'area_reviewed',
    'town_as_given_kept', 'town_as_given_made_an_area'
  ]));

alter table public.audit_logs drop constraint if exists audit_logs_entity_type_check;

alter table public.audit_logs
  add constraint audit_logs_entity_type_check check (entity_type = any (array[
    'business', 'offer', 'invitation', 'member', 'redemption', 'city', 'area'
  ]));

-- Written by every function below, so none of them has to remember the
-- shape. business_id stays null: a city is not a business's row.
create or replace function public.log_city_change(
  what text,
  entity text,
  entity_id uuid,
  details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), what, entity, entity_id, details);
$$;

-- ---------------------------------------------------------------------------
-- 2. Reading the cities page
-- ---------------------------------------------------------------------------

-- Every city with the numbers the list shows (mockup 188). One query,
-- because fourteen cities each asking five questions of their own is how
-- an admin page gets slow before anybody notices.
create or replace function public.cities_for_admin()
returns table (
  id uuid,
  country text,
  name text,
  slug text,
  aliases text[],
  councils text[],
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
  new_areas bigint,
  says_its_in bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id, c.country, c.name, c.slug, c.aliases,
    coalesce((
      select array_agg(d.district_name order by d.district_name)
      from public.city_districts d where d.city_id = c.id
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
    (select count(*) from public.areas a where a.city_id = c.id and a.reviewed_at is null),
    (
      select count(*) from public.business_locations l
      where l.city_id = c.id and l.town_as_given is not null
        and l.says_its_in_dismissed_at is null
    )
  from public.cities c
  where public.is_platform_admin()
  order by c.name;
$$;

revoke all on function public.cities_for_admin() from public, anon;
grant execute on function public.cities_for_admin() to authenticated;

-- The groups under "Says it's in" (mockup 189): the businesses filed here
-- by their postcode that typed a different town, by what they typed.
create or replace function public.says_its_in(for_city_id uuid)
returns table (
  town text,
  businesses bigint,
  is_already_an_area boolean,
  every_business_here boolean,
  examples jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  with said as (
    select l.town_as_given as town, l.id, l.postal_code, l.region,
           b.name as business_name
    from public.business_locations l
    join public.businesses b on b.id = l.business_id
    where l.city_id = for_city_id
      and l.town_as_given is not null
      and l.says_its_in_dismissed_at is null
  ),
  here as (select count(*) as total from public.business_locations where city_id = for_city_id)
  select
    said.town,
    count(*),
    exists (
      select 1 from public.areas a
      where a.city_id = for_city_id
        and (public.place_key(a.name) = public.place_key(said.town)
          or exists (select 1 from unnest(a.aliases) x where public.place_key(x) = public.place_key(said.town)))
    ),
    -- "Rename this city to it" is only offered when everybody here agrees.
    count(*) = (select total from here),
    jsonb_agg(jsonb_build_object(
      'name', said.business_name,
      'postcode', said.postal_code,
      'area', said.region
    ) order by said.business_name)
  from said
  where public.is_platform_admin()
  group by said.town
  order by count(*) desc, said.town;
$$;

revoke all on function public.says_its_in(uuid) from public, anon;
grant execute on function public.says_its_in(uuid) to authenticated;

-- The areas of one city, with their numbers (mockup 189).
create or replace function public.areas_for_admin(for_city_id uuid)
returns table (
  id uuid,
  name text,
  slug text,
  aliases text[],
  created_by_business boolean,
  reviewed_at timestamptz,
  businesses bigint,
  leads bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select a.id, a.name, a.slug, a.aliases, a.created_by_business, a.reviewed_at,
    (select count(*) from public.business_locations l where l.area_id = a.id),
    (select count(*) from public.leads l where l.area_id = a.id)
  from public.areas a
  where a.city_id = for_city_id and public.is_platform_admin()
  order by a.name;
$$;

revoke all on function public.areas_for_admin(uuid) from public, anon;
grant execute on function public.areas_for_admin(uuid) to authenticated;

-- Where a postcode lands, and why (mockups 188 and 190). Reads only: it
-- does not create the city it says would be made.
--
-- The five answers it can give are the five the mockup draws, and they
-- are the caller's to word: 'found', 'would_make_a_city', 'not_found',
-- 'unsupported' and 'unavailable' (the last from the caller, when the
-- lookup itself could not run).
create or replace function public.postcode_check(in_country text, full_postcode text)
returns table (
  outcome text,
  city_id uuid,
  city_slug text,
  city_name text,
  district_code text,
  district_name text,
  area_name text,
  sector text,
  businesses_in_sector bigint,
  unsupported_place text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  look public.postcode_lookups;
  found public.cities;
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

  district_code := look.district_code;
  district_name := look.district_name;
  sector := look.sector;

  select c.* into found
  from public.cities c
  join public.city_districts d on d.city_id = c.id
  where d.country = look.country and d.district_code = look.district_code;

  -- The area setup would offer, and how many businesses said it, because
  -- "why" is half of what this page is for.
  select l.region, count(*) into area_name, businesses_in_sector
  from public.business_locations l
  join public.postcode_lookups p
    on p.country = coalesce(nullif(btrim(l.country_code), ''), 'GB')
   and p.postcode = l.postal_code
  where p.country = look.country and p.sector = look.sector
    and l.region is not null and btrim(l.region) <> ''
  group by l.region
  order by count(*) desc, l.region
  limit 1;

  if found.id is null then
    outcome := 'would_make_a_city';
    city_name := look.district_name;
  else
    outcome := 'found';
    city_id := found.id;
    city_slug := found.slug;
    city_name := found.name;
  end if;

  return next;
end;
$$;

revoke all on function public.postcode_check(text, text) from public, anon;
grant execute on function public.postcode_check(text, text) to authenticated;

-- Locations still waiting on a lookup, for the line under the list: an
-- outage that never recovered has to be visible somewhere.
create or replace function public.locations_not_looked_up()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*) from public.business_locations
  where looked_up_at is null and public.is_platform_admin();
$$;

revoke all on function public.locations_not_looked_up() from public, anon;
grant execute on function public.locations_not_looked_up() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Changing a city
-- ---------------------------------------------------------------------------

-- Every function from here on starts with this. Written out each time
-- rather than wrapped, because a guard you have to go and read is a guard
-- somebody edits around.
--
--   if not public.is_platform_admin() then
--     raise exception using errcode = '42501', message = 'Admin access is required';
--   end if;

-- Renaming, which is the one everybody will use: the council's name is
-- where a city starts and almost never what people say.
--
-- The old name becomes an alias, so a business that types "Bath and North
-- East Somerset" is still filed here, and the old slug goes into
-- slug_history, so a printed poster and a shared link keep working.
create or replace function public.rename_city(
  for_city_id uuid,
  new_name text,
  new_slug text default null
)
returns public.cities
language plpgsql
security definer
set search_path = public
as $$
declare
  before public.cities;
  after public.cities;
  wanted text;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  select * into before from public.cities where id = for_city_id;

  if before.id is null then
    raise exception using errcode = 'P0002', message = 'That city has gone.';
  end if;

  if btrim(coalesce(new_name, '')) = '' then
    raise exception using errcode = 'P0001', message = 'Give the city a name.';
  end if;

  -- An asked-for slug is tidied and made free; no slug asked for follows
  -- the name.
  wanted := public.city_slug_for(coalesce(nullif(btrim(new_slug), ''), new_name), before.country, for_city_id);

  update public.cities
  set name = btrim(new_name),
      slug = wanted,
      aliases = (
        select coalesce(array_agg(distinct a), '{}')
        from unnest(before.aliases || array[before.name]) a
        where public.place_key(a) is not null
          and public.place_key(a) <> public.place_key(btrim(new_name))
      ),
      slug_history = (
        select coalesce(array_agg(distinct s), '{}')
        from unnest(before.slug_history || array[before.slug]) s
        where s <> wanted
      )
  where id = for_city_id
  returning * into after;

  perform public.log_city_change('city_renamed', 'city', for_city_id, jsonb_build_object(
    'from', before.name, 'to', after.name,
    'from_slug', before.slug, 'to_slug', after.slug
  ));

  -- Their locations' city column holds the name, so it has to follow.
  perform public.refile_locations();

  return after;
end;
$$;

-- What merging two cities would move (mockup 190).
create or replace function public.merge_city_preview(from_city_id uuid, into_city_id uuid)
returns table (
  businesses bigint,
  leads bigint,
  areas_joining bigint,
  areas_merging bigint,
  councils bigint,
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
  select count(*) into councils from public.city_districts where city_id = from_city_id;

  -- An area whose name the other city already has becomes one area, not
  -- two. Worth saying out loud, because it is the surprising half.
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
  ) pairs;

  select slug into from_slug from public.cities where id = from_city_id;
  select name into into_name from public.cities where id = into_city_id;

  return next;
end;
$$;

-- Two cities become one. Its councils, areas, businesses and leads move,
-- its slug redirects here, and its name becomes an alias so a business
-- that still types it lands in the right place.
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
  update public.city_districts set city_id = into_city_id where city_id = from_city_id;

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

-- What splitting a council out would move.
create or replace function public.split_council_preview(in_country text, in_district_code text)
returns table (businesses bigint, leads bigint, district_name text, city_name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  select d.district_name, c.name into district_name, city_name
  from public.city_districts d
  join public.cities c on c.id = d.city_id
  where d.country = in_country and d.district_code = in_district_code;

  select count(*) into businesses
  from public.business_locations l
  join public.postcode_lookups p
    on p.country = coalesce(nullif(btrim(l.country_code), ''), 'GB')
   and p.postcode = l.postal_code
  where p.country = in_country and p.district_code = in_district_code;

  select count(*) into leads
  from public.leads l
  join public.postcode_lookups p on p.country = l.country and p.postcode = l.postcode
  where p.country = in_country and p.district_code = in_district_code;

  return next;
end;
$$;

-- A council gets its own city back. Only ever used on a city that owns
-- more than one, because a city with no councils is a city nothing can
-- ever be filed in.
create or replace function public.split_council_out(in_country text, in_district_code text)
returns public.cities
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  district public.city_districts;
  made public.cities;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  select * into district from public.city_districts
  where country = in_country and district_code = in_district_code;

  if district.district_code is null then
    raise exception using errcode = 'P0002', message = 'That council has gone.';
  end if;

  owner_id := district.city_id;

  if (select count(*) from public.city_districts where city_id = owner_id) < 2 then
    raise exception using errcode = 'P0001',
      message = 'That is the only council in this city, so it cannot be split out.';
  end if;

  insert into public.cities (country, name, slug, created_automatically)
  values (
    in_country,
    district.district_name,
    public.city_slug_for(district.district_name, in_country),
    false
  )
  returning * into made;

  update public.city_districts set city_id = made.id
  where country = in_country and district_code = in_district_code;

  perform public.log_city_change('council_split_out', 'city', made.id, jsonb_build_object(
    'council', district.district_name, 'district_code', in_district_code,
    'out_of', (select name from public.cities where id = owner_id)
  ));

  perform public.refile_locations();

  return made;
end;
$$;

create or replace function public.hide_city(for_city_id uuid, reason text)
returns public.cities
language plpgsql
security definer
set search_path = public
as $$
declare
  after public.cities;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  update public.cities
  set hidden = true, hidden_reason = nullif(btrim(reason), '')
  where id = for_city_id
  returning * into after;

  perform public.log_city_change('city_hidden', 'city', for_city_id,
    jsonb_build_object('reason', after.hidden_reason));

  return after;
end;
$$;

create or replace function public.show_city(for_city_id uuid)
returns public.cities
language plpgsql
security definer
set search_path = public
as $$
declare
  after public.cities;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  update public.cities set hidden = false, hidden_reason = null
  where id = for_city_id
  returning * into after;

  perform public.log_city_change('city_shown', 'city', for_city_id);

  return after;
end;
$$;

create or replace function public.mark_city_reviewed(for_city_id uuid)
returns public.cities
language plpgsql
security definer
set search_path = public
as $$
declare
  after public.cities;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  update public.cities set reviewed_at = timezone('utc', now())
  where id = for_city_id
  returning * into after;

  perform public.log_city_change('city_reviewed', 'city', for_city_id);

  return after;
end;
$$;

create or replace function public.set_city_centre(
  for_city_id uuid,
  new_latitude double precision,
  new_longitude double precision
)
returns public.cities
language plpgsql
security definer
set search_path = public
as $$
declare
  after public.cities;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  if new_latitude is null or new_longitude is null
     or new_latitude not between -90 and 90 or new_longitude not between -180 and 180 then
    raise exception using errcode = 'P0001', message = 'Enter a latitude and longitude.';
  end if;

  update public.cities set latitude = new_latitude, longitude = new_longitude
  where id = for_city_id
  returning * into after;

  perform public.log_city_change('city_centre_moved', 'city', for_city_id,
    jsonb_build_object('latitude', new_latitude, 'longitude', new_longitude));

  return after;
end;
$$;

create or replace function public.set_city_photos(
  for_city_id uuid,
  hero text,
  feature text
)
returns public.cities
language plpgsql
security definer
set search_path = public
as $$
declare
  after public.cities;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  update public.cities
  set hero_image_url = nullif(btrim(hero), ''),
      feature_image_url = nullif(btrim(feature), '')
  where id = for_city_id
  returning * into after;

  perform public.log_city_change('city_photos_changed', 'city', for_city_id);

  return after;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Areas, and the words a business used
-- ---------------------------------------------------------------------------

create or replace function public.rename_area(for_area_id uuid, new_name text)
returns public.areas
language plpgsql
security definer
set search_path = public
as $$
declare
  before public.areas;
  after public.areas;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  select * into before from public.areas where id = for_area_id;

  if before.id is null then
    raise exception using errcode = 'P0002', message = 'That area has gone.';
  end if;

  if btrim(coalesce(new_name, '')) = '' then
    raise exception using errcode = 'P0001', message = 'Give the area a name.';
  end if;

  update public.areas
  set name = btrim(new_name),
      slug = public.area_slug_for(before.city_id, new_name, for_area_id),
      -- The name a business typed keeps matching, so their next save does
      -- not make the old area again.
      aliases = (
        select coalesce(array_agg(distinct a), '{}')
        from unnest(before.aliases || array[before.name]) a
        where public.place_key(a) is not null
          and public.place_key(a) <> public.place_key(btrim(new_name))
      ),
      reviewed_at = timezone('utc', now())
  where id = for_area_id
  returning * into after;

  perform public.log_city_change('area_renamed', 'area', for_area_id, jsonb_build_object(
    'from', before.name, 'to', after.name, 'city_id', before.city_id
  ));

  perform public.refile_locations();

  return after;
end;
$$;

create or replace function public.merge_area_preview(from_area_id uuid, into_area_id uuid)
returns table (businesses bigint, leads bigint, from_name text, into_name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  select count(*) into businesses from public.business_locations where area_id = from_area_id;
  select count(*) into leads from public.leads where area_id = from_area_id;
  select name into from_name from public.areas where id = from_area_id;
  select name into into_name from public.areas where id = into_area_id;

  return next;
end;
$$;

-- "Larkhal" becomes part of Larkhall. Everything moves, and the name it
-- came in as stays as an old name: the business that typed it will type
-- it again, and it has to find the right area when they do.
create or replace function public.merge_area_into(from_area_id uuid, into_area_id uuid)
returns public.areas
language plpgsql
security definer
set search_path = public
as $$
declare
  gone public.areas;
  kept public.areas;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  if from_area_id = into_area_id then
    raise exception using errcode = 'P0001', message = 'Choose a different area to merge into.';
  end if;

  select * into gone from public.areas where id = from_area_id;
  select * into kept from public.areas where id = into_area_id;

  if gone.id is null or kept.id is null then
    raise exception using errcode = 'P0002', message = 'One of those areas has gone.';
  end if;

  if gone.city_id <> kept.city_id then
    raise exception using errcode = 'P0001',
      message = 'Areas in different cities cannot be merged. Merge the cities instead.';
  end if;

  perform set_config('promotello.refiling', 'on', true);

  update public.business_locations set area_id = into_area_id where area_id = from_area_id;
  update public.leads set area_id = into_area_id where area_id = from_area_id;
  update public.lead_candidates set area_id = into_area_id where area_id = from_area_id;

  update public.areas
  set aliases = (
        select coalesce(array_agg(distinct a), '{}')
        from unnest(kept.aliases || array[gone.name] || gone.aliases) a
        where public.place_key(a) is not null and public.place_key(a) <> public.place_key(kept.name)
      ),
      reviewed_at = timezone('utc', now())
  where id = into_area_id
  returning * into kept;

  delete from public.areas where id = from_area_id;

  perform set_config('promotello.refiling', 'off', true);

  perform public.log_city_change('area_merged', 'area', into_area_id, jsonb_build_object(
    'merged_in', gone.name, 'into', kept.name, 'city_id', kept.city_id
  ));

  perform public.refile_locations();

  return kept;
end;
$$;

-- "Looks right": the New badge goes and nothing else changes.
create or replace function public.mark_area_reviewed(for_area_id uuid)
returns public.areas
language plpgsql
security definer
set search_path = public
as $$
declare
  after public.areas;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  update public.areas set reviewed_at = timezone('utc', now())
  where id = for_area_id
  returning * into after;

  perform public.log_city_change('area_reviewed', 'area', for_area_id);

  return after;
end;
$$;

-- "Make it their area": the town they typed becomes an area of this city,
-- or matches one that is already here, and their own words are cleared
-- because the city's name is now right for them.
create or replace function public.make_town_an_area(for_city_id uuid, said text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  area uuid;
  moved integer;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  area := public.area_for_city(for_city_id, said);

  if area is null then
    raise exception using errcode = 'P0001', message = 'There is nothing to make an area of.';
  end if;

  perform set_config('promotello.refiling', 'on', true);

  -- Only where they gave no area of their own. A business that said
  -- "Keynsham, High Street" meant High Street, and that is theirs to keep.
  update public.business_locations
  set area_id = area,
      region = (select name from public.areas where id = area),
      town_as_given = null,
      says_its_in_dismissed_at = null
  where city_id = for_city_id
    and public.place_key(town_as_given) = public.place_key(said)
    and area_id is null;

  get diagnostics moved = row_count;

  -- The rest keep their own area and stop being asked about.
  update public.business_locations
  set town_as_given = null, says_its_in_dismissed_at = null
  where city_id = for_city_id
    and public.place_key(town_as_given) = public.place_key(said);

  perform set_config('promotello.refiling', 'off', true);

  perform public.log_city_change('town_as_given_made_an_area', 'city', for_city_id, jsonb_build_object(
    'said', said, 'area_id', area, 'businesses_moved', moved
  ));

  return moved;
end;
$$;

-- "Leave it": they keep showing their own words, and the group goes off
-- the list rather than being asked about every week.
create or replace function public.keep_town_as_given(for_city_id uuid, said text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  kept integer;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  perform set_config('promotello.refiling', 'on', true);

  update public.business_locations
  set says_its_in_dismissed_at = timezone('utc', now())
  where city_id = for_city_id
    and public.place_key(town_as_given) = public.place_key(said)
    and says_its_in_dismissed_at is null;

  get diagnostics kept = row_count;

  perform set_config('promotello.refiling', 'off', true);

  perform public.log_city_change('town_as_given_kept', 'city', for_city_id, jsonb_build_object(
    'said', said, 'businesses', kept
  ));

  return kept;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Who may call any of it
-- ---------------------------------------------------------------------------

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'rename_city(uuid, text, text)',
    'merge_city_preview(uuid, uuid)',
    'merge_city_into(uuid, uuid)',
    'split_council_preview(text, text)',
    'split_council_out(text, text)',
    'hide_city(uuid, text)',
    'show_city(uuid)',
    'mark_city_reviewed(uuid)',
    'set_city_centre(uuid, double precision, double precision)',
    'set_city_photos(uuid, text, text)',
    'rename_area(uuid, text)',
    'merge_area_preview(uuid, uuid)',
    'merge_area_into(uuid, uuid)',
    'mark_area_reviewed(uuid)',
    'make_town_an_area(uuid, text)',
    'keep_town_as_given(uuid, text)',
    'log_city_change(text, text, uuid, jsonb)'
  ]
  loop
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end;
$$;

-- log_city_change is called from inside the others, which are security
-- definer, so nothing needs to call it directly.
revoke execute on function public.log_city_change(text, text, uuid, jsonb) from authenticated;

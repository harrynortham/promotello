-- A town is a name somebody sorted
--
-- Step 3 of docs/UK-WIDE-SORTING.md. Councils stop making towns.
--
-- A business types the town it says it is in. The first time a name
-- appears in a council it is unsorted and goes on To sort; somebody
-- says once where it belongs; every later business that types the same
-- name in the same council files itself.
--
-- Per name AND council, because names repeat: Kingswood near Bristol is
-- not Kingswood in Surrey. The council comes from the postcode lookup
-- and nobody sees it.
--
-- Nothing waits on sorting. An unsorted location keeps its own words,
-- its coordinates and its page; city_id and area_id are simply null
-- until the name is sorted.

-- ---------------------------------------------------------------- --
-- 1. One rule for comparing names
-- ---------------------------------------------------------------- --
--
-- This is the name_key the doc names. It already dropped punctuation,
-- spacing and accents; it now also drops a leading "the" and reads
-- "saint" as "st", so "St. Ives" and "Saint Ives" are one place typed
-- two ways. lib/places/similar.ts must agree, and
-- tests/unit/places.test.ts holds the two together.
--
-- Nothing indexes this function, so changing it rewrites no index.

create or replace function public.place_key(value text)
returns text
language sql
immutable
as $$
  with words as (
    select array_remove(
      string_to_array(
        btrim(regexp_replace(public.slugify(value), '-', ' ', 'g')),
        ' '
      ),
      ''
    ) as w
  ),
  saints as (
    select array(select case when x = 'saint' then 'st' else x end from unnest(w) as x) as w
    from words
  ),
  leading_the as (
    select case
      when array_length(w, 1) > 1 and w[1] = 'the' then w[2:array_length(w, 1)]
      else w
    end as w
    from saints
  )
  select nullif(array_to_string(w, ''), '') from leading_the;
$$;

comment on function public.place_key(text) is
  'name_key (docs/UK-WIDE-SORTING.md): a name reduced to what cannot vary, for matching a typed town or area. Lower case, no spacing or punctuation, "&" as "and", accents folded, a leading "the" dropped, "saint" read as "st". lib/places/similar.ts has the same rule.';

-- ---------------------------------------------------------------- --
-- 1b. Cleaning a typed town before it is matched
-- ---------------------------------------------------------------- --
--
-- The field is freehand and people fill it the way they write an
-- envelope. None of it is refused, and none of it changes what their
-- page shows: the town column keeps their words exactly, and this only
-- decides where the location is filed.
--
-- The same lists and the same rule are in lib/places/town-name.ts, and
-- tests/unit/places.test.ts holds the two together.

create or replace function public.country_words()
returns text[] language sql immutable as $$
  select array['uk', 'united kingdom', 'gb', 'great britain', 'england', 'scotland', 'wales'];
$$;

-- Counties people still write on envelopes that nothing is filed by.
-- Avon is the one that matters around Bristol: gone since 1996 and
-- typed every day.
create or replace function public.county_words()
returns text[] language sql immutable as $$
  select array['avon', 'middlesex', 'humberside', 'cleveland'];
$$;

-- "BS7 8NZ" or "BS7" on its own says where, not which town.
create or replace function public.postcode_shaped(value text)
returns boolean language sql immutable as $$
  select btrim(coalesce(value, '')) ~* '^[a-z]{1,2}[0-9][a-z0-9]?(\s*[0-9][a-z]{2})?$';
$$;

-- Their words in, the parts worth matching out, last first: the last
-- part of an envelope is the wider place, so "Clifton, Bristol" is
-- tried as Bristol and then as Clifton.
create or replace function public.town_name_parts(value text)
returns text[]
language sql
immutable
as $$
  select coalesce(
    array(
      select btrim(u.raw)
      from unnest(string_to_array(coalesce(value, ''), ',')) with ordinality as u(raw, n)
      where btrim(u.raw) <> ''
        and not public.postcode_shaped(btrim(u.raw))
        and lower(replace(btrim(u.raw), '.', '')) <> all (public.country_words())
        and lower(replace(btrim(u.raw), '.', '')) <> all (public.county_words())
      order by u.n desc
    ),
    array[]::text[]
  );
$$;

comment on function public.town_name_parts(text) is
  'A typed town split on commas, cleaned of country and county words and of anything postcode-shaped, last part first. Filing only; the town column keeps what they typed.';

-- ---------------------------------------------------------------- --
-- 2. Where a typed name goes
-- ---------------------------------------------------------------- --

create table if not exists public.town_names (
  country text not null default 'GB',

  -- What the business typed, reduced by place_key.
  name_key text not null,

  -- Which council it was typed in. Never shown to anybody; it is here
  -- because names repeat.
  district_code text not null,

  -- Where it goes. A town or city of its own, or an area of one for
  -- somebody who types their neighbourhood as their town: Clifton
  -- lands in Bristol, area Clifton.
  city_id uuid not null references public.cities (id) on delete cascade,
  area_id uuid references public.areas (id) on delete set null,

  -- As first typed, so To sort and the city page can show a name
  -- somebody would recognise rather than its key.
  example_name text not null,

  sorted_by uuid references auth.users (id) on delete set null,
  sorted_at timestamptz not null default timezone('utc', now()),

  primary key (country, name_key, district_code)
);

comment on table public.town_names is
  'Where a typed town name goes, decided once per name and council. A location whose (name_key, district_code) has no row here is unsorted and appears on To sort.';

create index if not exists town_names_city_idx on public.town_names (city_id);
create index if not exists town_names_area_idx on public.town_names (area_id) where area_id is not null;

alter table public.town_names enable row level security;

-- Everybody reads it: filing a location is a read, and it happens for
-- anybody who saves an address.
drop policy if exists "town names are readable" on public.town_names;
create policy "town names are readable" on public.town_names
  for select using (true);

-- Only platform admins write, and only through the functions below,
-- which is where the audit log entry is written.
drop policy if exists "platform admins sort names" on public.town_names;
create policy "platform admins sort names" on public.town_names
  for all using (public.is_platform_admin()) with check (public.is_platform_admin());

-- ---------------------------------------------------------------- --
-- 3. Keep every business where it is filed today
-- ---------------------------------------------------------------- --
--
-- This runs BEFORE anything is dropped, on purpose. The ordering is the
-- whole point: once town_as_given is gone there is no way to know what
-- a business typed, and once city_districts is gone there is no way to
-- know why it was filed where it was.
--
-- One row per (name_key of what they typed, council), pointing at the
-- city they are in now. Where one key in one council points at two
-- different cities, there is no single right answer, so no row is
-- written and those locations go to To sort for somebody to decide.

insert into public.town_names (country, name_key, district_code, city_id, example_name)
select
  t.country,
  t.name_key,
  t.district_code,
  min(t.city_id::text)::uuid as city_id,
  min(t.typed) as example_name
from (
  select
    coalesce(nullif(btrim(l.country_code), ''), 'GB') as country,
    public.place_key(coalesce(nullif(btrim(l.town_as_given), ''), btrim(coalesce(l.city, '')))) as name_key,
    p.district_code,
    l.city_id,
    coalesce(nullif(btrim(l.town_as_given), ''), btrim(coalesce(l.city, ''))) as typed
  from public.business_locations l
  join public.postcode_lookups p
    on p.country = coalesce(nullif(btrim(l.country_code), ''), 'GB')
   and p.postcode = l.postal_code
  where l.city_id is not null
) t
where t.name_key is not null
group by t.country, t.name_key, t.district_code
having count(distinct t.city_id) = 1
on conflict (country, name_key, district_code) do nothing;

-- Leads are not backfilled, because there is nothing to read: the
-- table has a postcode and a city_id and no typed town (it was filed
-- from the council). Their city_id is left exactly as it is, so no
-- lead moves. docs/UK-WIDE-SORTING.md says leads are filed by the same
-- names, which needs a town on the lead first -- raised rather than
-- guessed at.

-- Their own words back into the town column, which is where the new
-- model keeps them. Today the column holds the city's name and
-- town_as_given holds what they said; from here the column is what they
-- said and city_id is where it was filed.
update public.business_locations
set city = btrim(town_as_given)
where nullif(btrim(town_as_given), '') is not null;

-- ---------------------------------------------------------------- --
-- 4. Filing, by the name they typed
-- ---------------------------------------------------------------- --

create or replace function public.file_location(loc public.business_locations)
returns public.business_locations
language plpgsql
security definer
set search_path = public
as $$
declare
  in_country text := coalesce(nullif(btrim(loc.country_code), ''), 'GB');
  full_postcode text;
  look public.postcode_lookups;
  typed_town text := btrim(coalesce(loc.city, ''));
  typed_area text := btrim(coalesce(loc.region, ''));
  sorted public.town_names;
  parts text[];
  at int;
  matched_at int;
  from_name text;
  area uuid;
begin
  loc.country_code := in_country;

  full_postcode := public.normalise_postcode(loc.postal_code, in_country);

  if full_postcode is null then
    raise exception using
      errcode = 'P0001',
      message = 'Enter a full postcode, like BS7 8AA.';
  end if;

  if public.unsupported_postcode_area(in_country, full_postcode) is not null then
    raise exception using
      errcode = 'P0001',
      message = 'Promotello isn''t in '
        || public.unsupported_postcode_area(in_country, full_postcode) || ' yet.';
  end if;

  loc.postal_code := full_postcode;

  -- Their words are kept exactly as typed, whatever happens below.
  loc.city := typed_town;
  loc.region := nullif(typed_area, '');

  select * into look
  from public.postcode_lookups
  where country = in_country and postcode = full_postcode;

  -- Not looked up yet: saved as typed, with a working page. The nightly
  -- catch-up looks it up and files it.
  if look.postcode is null then
    loc.city_id := null;
    loc.area_id := null;
    loc.looked_up_at := null;
    return loc;
  end if;

  loc.latitude := look.latitude;
  loc.longitude := look.longitude;
  loc.time_zone := look.time_zone;
  loc.looked_up_at := timezone('utc', now());

  -- Tried a part at a time, last first: "Clifton, Bristol" asks about
  -- Bristol before Clifton, because the last part of an envelope is
  -- the wider place. Country and county words and anything
  -- postcode-shaped are already out.
  parts := public.town_name_parts(typed_town);

  -- matched_at, not the loop variable: an integer FOR loop in plpgsql
  -- makes its own copy, so "at" is null again the moment the loop ends
  -- and the area would never be taken from the town.
  for at in 1 .. coalesce(array_length(parts, 1), 0) loop
    select * into sorted
    from public.town_names
    where country = in_country
      and name_key = public.place_key(parts[at])
      and district_code = look.district_code;

    if sorted.city_id is not null then
      matched_at := at;
      exit;
    end if;
  end loop;

  -- Nobody has sorted this name here yet. Unsorted is not an error and
  -- not a hold-up: the page works, the listing waits.
  if sorted.city_id is null then
    loc.city_id := null;
    loc.area_id := null;
    return loc;
  end if;

  loc.city_id := sorted.city_id;

  -- The name itself can say which area: somebody who types "Clifton" as
  -- their town is in Bristol, area Clifton, and what they typed in the
  -- area field is not asked for twice.
  if sorted.area_id is not null then
    loc.area_id := sorted.area_id;
    return loc;
  end if;

  -- The part before the one that matched is the area, when they left
  -- the area field empty: "Clifton, Bristol" is Bristol, area Clifton.
  -- In parts, which is last-first, that is the next one along.
  from_name := case
    when typed_area = '' and matched_at is not null
         and array_length(parts, 1) > matched_at then parts[matched_at + 1]
    else typed_area
  end;

  area := public.area_for_city(sorted.city_id, coalesce(from_name, ''));

  loc.area_id := area;

  -- Their own words stay in the region column only if they typed
  -- them; an area taken from the town is filing, not what they said.
  if typed_area <> '' then
    loc.region := (select name from public.areas where id = area);
  end if;

  return loc;
end;
$$;

comment on function public.file_location(public.business_locations) is
  'Files a location by the name its business typed, through town_names. An unsorted name leaves city_id and area_id null and the location showing its own words.';

-- ---------------------------------------------------------------- --
-- 5. What sorting a name does
-- ---------------------------------------------------------------- --
--
-- Each one previews first: what would move, before anything moves. The
-- preview is a plain select so the page can show it and the function
-- can be called twice without doing anything the first time.

create or replace function public.town_name_preview(
  in_country text,
  in_name_key text,
  in_district_code text
)
returns table (businesses bigint)
language sql
stable
security definer
set search_path = public
as $$
  -- Businesses only. A lead has a postcode and no typed town, so there
  -- is nothing here that would move one.
  select count(*)
  from public.business_locations l
  join public.postcode_lookups p
    on p.country = coalesce(nullif(btrim(l.country_code), ''), 'GB')
   and p.postcode = l.postal_code
  where coalesce(nullif(btrim(l.country_code), ''), 'GB') = in_country
    and public.place_key(l.city) = in_name_key
    and p.district_code = in_district_code;
$$;

comment on function public.town_name_preview(text, text, text) is
  'How many businesses sorting this name would move. Read before sorting, moving or unsorting, so nothing moves unannounced.';

create or replace function public.sort_town_name(
  in_country text,
  in_name_key text,
  in_district_code text,
  in_city_id uuid,
  in_area_id uuid default null,
  in_example_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Only a platform admin can sort a town name';
  end if;

  insert into public.town_names (
    country, name_key, district_code, city_id, area_id, example_name, sorted_by, sorted_at
  )
  values (
    in_country, in_name_key, in_district_code, in_city_id, in_area_id,
    coalesce(nullif(btrim(in_example_name), ''), in_name_key), auth.uid(), timezone('utc', now())
  )
  on conflict (country, name_key, district_code) do update
  set city_id = excluded.city_id,
      area_id = excluded.area_id,
      example_name = excluded.example_name,
      sorted_by = excluded.sorted_by,
      sorted_at = excluded.sorted_at;

  perform public.refile_for_town_name(in_country, in_name_key, in_district_code);

  insert into public.audit_logs (actor_id, action, entity, entity_id, detail)
  values (
    auth.uid(), 'town_name.sorted', 'town_name', in_name_key,
    jsonb_build_object('country', in_country, 'district_code', in_district_code,
                       'city_id', in_city_id, 'area_id', in_area_id)
  );
end;
$$;

-- Moving a name is sorting it somewhere else; the audit line says so
-- separately because "moved" and "sorted" are different questions when
-- you are reading back what happened.
create or replace function public.move_town_name(
  in_country text,
  in_name_key text,
  in_district_code text,
  in_city_id uuid,
  in_area_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Only a platform admin can move a town name';
  end if;

  update public.town_names
  set city_id = in_city_id,
      area_id = in_area_id,
      sorted_by = auth.uid(),
      sorted_at = timezone('utc', now())
  where country = in_country and name_key = in_name_key and district_code = in_district_code;

  perform public.refile_for_town_name(in_country, in_name_key, in_district_code);

  insert into public.audit_logs (actor_id, action, entity, entity_id, detail)
  values (
    auth.uid(), 'town_name.moved', 'town_name', in_name_key,
    jsonb_build_object('country', in_country, 'district_code', in_district_code,
                       'city_id', in_city_id, 'area_id', in_area_id)
  );
end;
$$;

create or replace function public.unsort_town_name(
  in_country text,
  in_name_key text,
  in_district_code text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Only a platform admin can unsort a town name';
  end if;

  delete from public.town_names
  where country = in_country and name_key = in_name_key and district_code = in_district_code;

  perform public.refile_for_town_name(in_country, in_name_key, in_district_code);

  insert into public.audit_logs (actor_id, action, entity, entity_id, detail)
  values (
    auth.uid(), 'town_name.unsorted', 'town_name', in_name_key,
    jsonb_build_object('country', in_country, 'district_code', in_district_code)
  );
end;
$$;

-- Re-file everything that typed this name here. The refiling flag is
-- what tells the trigger that the city columns are being set on purpose
-- rather than retyped by a business (20270508090000).
create or replace function public.refile_for_town_name(
  in_country text,
  in_name_key text,
  in_district_code text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  row_id uuid;
  loc public.business_locations;
begin
  perform set_config('promotello.refiling', 'on', true);

  for row_id in
    select l.id
    from public.business_locations l
    join public.postcode_lookups p
      on p.country = coalesce(nullif(btrim(l.country_code), ''), 'GB')
     and p.postcode = l.postal_code
    where coalesce(nullif(btrim(l.country_code), ''), 'GB') = in_country
      and public.place_key(l.city) = in_name_key
      and p.district_code = in_district_code
  loop
    select * into loc from public.business_locations where id = row_id;
    loc := public.file_location(loc);

    update public.business_locations
    set city_id = loc.city_id, area_id = loc.area_id, region = loc.region
    where id = row_id;
  end loop;

  perform set_config('promotello.refiling', 'off', true);
end;
$$;

-- ---------------------------------------------------------------- --
-- 6. What councils used to do
-- ---------------------------------------------------------------- --
--
-- Last, after the backfill above has read them.

drop function if exists public.city_for_district(text, text, text);
drop function if exists public.city_named(text, text, double precision, double precision);

drop table if exists public.city_districts cascade;

alter table public.business_locations
  drop column if exists town_as_given,
  drop column if exists says_its_in_dismissed_at;

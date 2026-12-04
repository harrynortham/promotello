-- A city is a council, and it makes itself
--
-- Promotello is open to every town in Great Britain. There is no list of
-- places we are in, because a list is a thing somebody has to add to, and
-- the business is already standing at the form.
--
-- So: a city is a council district. The postcode says which council
-- (20270507090000, postcodes.io), and the first business in a council we
-- have never seen makes the city, named after the council. Nothing anybody
-- does or doesn't do in admin can stop a business signing up or going live.
--
-- What goes, and why:
--
--   postcode_districts  BS15 1AD is South Gloucestershire and BS15 1AF is
--                       Bristol. No list of outward codes was ever going to
--                       be right about Kingswood, and ours said both were
--                       Bristol.
--   is_live             A switch that had to be flipped by hand is the
--                       opposite of a city that makes itself. A city is
--                       shown once it has a live business and isn't hidden.
--   radius_km           Tuned per city by hand. With a city per council
--                       there are 360 of them, so one radius serves them
--                       all (NEAREST_CITY_KM in lib/geo.ts).
--   areas.is_active     Areas come from businesses typing their own
--                       neighbourhood now. An area with nothing in it is
--                       merged or left alone on the cities page, not hidden.
--
-- Both tables are dropped and made again rather than altered. Everything in
-- them was demo data or hand-made: Bristol's twenty-nine areas, Bath's
-- eleven, and two rows of postcode districts. The areas come back from the
-- businesses' own typed area names when they are re-filed, which is the
-- point -- they are the businesses' words, not ours.
--
-- Nothing here can be filled in by a migration, because filing a location
-- needs a postcode looked up over the network. So the migration leaves
-- every location unfiled, and `npm run places:lookup-all` followed by
-- `select public.refile_locations()` fills it. A location with no city is a
-- state the product understands -- it shows what the business typed -- so
-- this is not a broken middle, it is the same state an outage produces.

-- ---------------------------------------------------------------------------
-- 1. Let go of the old filing
-- ---------------------------------------------------------------------------

-- The old trigger goes first, before a single row is touched.
--
-- It has to. Its postcode check runs whenever city_id changes, and the
-- next statement changes city_id on every location there is -- so a
-- location whose postal_code is null, or was typed before the rule
-- existed, would refuse to let go of its city and take the whole
-- migration down with it: "Enter a full postcode, like BS7 8AA." on an
-- update that is not about postcodes at all.
--
-- It cost a failed ship to find, because every postcode in the sample
-- data happens to be a good one. The order is the fix, and this comment
-- is here so nobody tidies the drop back down to where it reads more
-- naturally.
drop trigger if exists business_locations_validate on public.business_locations;
drop function if exists public.validate_business_location();

-- The typed city and region text stays. It becomes what the business
-- "typed" when the row is re-filed, which is how the areas come back.
update public.business_locations set city_id = null, area_id = null
where city_id is not null or area_id is not null;

update public.leads set city_id = null, area_id = null
where city_id is not null or area_id is not null;

update public.lead_candidates set area_id = null where area_id is not null;

-- Cascade takes the foreign keys on business_locations, leads and
-- lead_candidates with it. They are put back below.
drop table if exists public.areas cascade;
drop table if exists public.cities cascade;

-- ---------------------------------------------------------------------------
-- 2. The new tables
-- ---------------------------------------------------------------------------

create table public.cities (
  id uuid primary key default gen_random_uuid(),

  -- Every place carries a country, so that adding one is an addition and
  -- not a rewrite (docs/COUNTRIES.md).
  country text not null default 'GB' check (country ~ '^[A-Z]{2}$'),

  -- What people call it. "Bath and North East Somerset" is the council's
  -- name and the city's until somebody renames it to Bath.
  name text not null check (char_length(btrim(name)) between 1 and 120),

  -- Names it used to have, still matched when a business types one. A
  -- rename pushes the old name in here, so "Bath and North East Somerset"
  -- keeps working for ever.
  aliases text[] not null default '{}',

  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

  -- Old slugs, which redirect. The same argument as
  -- business_slug_history: a printed link outlives a tidy-up.
  slug_history text[] not null default '{}',

  -- From the first business filed here, and movable on the cities page.
  -- Only used to work out which city a visitor is nearest.
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),

  time_zone text not null default 'Europe/London',

  hero_image_url text,
  feature_image_url text,

  -- Off the listings, the sitemap and llms.txt. Businesses here keep their
  -- pages and can still sign up: hiding a city is about what we advertise,
  -- never about who may join.
  hidden boolean not null default false,
  hidden_reason text,

  created_automatically boolean not null default true,

  -- Null means no admin has looked at it yet, which is the New badge.
  reviewed_at timestamptz,

  created_at timestamptz not null default timezone('utc', now()),

  -- Unique per country, so two countries can both have a Cambridge.
  unique (country, slug)
);

comment on table public.cities is
  'A city is a council district, created automatically by the first business filed there (20270508090000). Names and slugs are tidied by hand on /admin/cities; nothing there can stop a business signing up.';

-- Old slugs and old names are looked up by every renamed link that arrives.
create index cities_slug_history_idx on public.cities using gin (slug_history);
create index cities_aliases_idx on public.cities using gin (aliases);
create index cities_country_idx on public.cities (country);

-- Which councils a city owns. A council belongs to exactly one city, which
-- is what makes merging and splitting whole cities the only way to move
-- one.
create table public.city_districts (
  country text not null default 'GB' check (country ~ '^[A-Z]{2}$'),
  district_code text not null,
  district_name text not null,
  city_id uuid not null references public.cities (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (country, district_code)
);

comment on table public.city_districts is
  'Council districts, one row each, owned by one city. postcode_lookups.district_code is the key: this table is the whole of how a postcode becomes a city.';

create index city_districts_city_idx on public.city_districts (city_id);

create table public.areas (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities (id) on delete cascade,

  -- The business's own words for its neighbourhood. Area names are only
  -- unique inside a city: Bristol has a City Centre and so does Bath
  -- (docs/MULTI-CITY.md).
  name text not null check (char_length(btrim(name)) between 1 and 100),

  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

  aliases text[] not null default '{}',

  -- True when a business typed it rather than an admin making it. Which is
  -- almost all of them, and the reason the cities page looks for
  -- near-duplicates.
  created_by_business boolean not null default false,

  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),

  unique (city_id, slug)
);

create index areas_city_idx on public.areas (city_id);
create index areas_aliases_idx on public.areas using gin (aliases);

-- ---------------------------------------------------------------------------
-- 3. Who may read and write them
-- ---------------------------------------------------------------------------

alter table public.cities enable row level security;
alter table public.city_districts enable row level security;
alter table public.areas enable row level security;

create policy cities_select_all on public.cities for select to anon, authenticated using (true);
create policy city_districts_select_all on public.city_districts for select to anon, authenticated using (true);
create policy areas_select_all on public.areas for select to anon, authenticated using (true);

-- Tidying is a platform admin's job. Making a city is not: that happens
-- inside file_location(), which is security definer, so a business signing
-- up creates its own city and council and area without being able to touch
-- anybody else's.
create policy cities_admin_write on public.cities for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy city_districts_admin_write on public.city_districts for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy areas_admin_write on public.areas for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 4. What a location now carries
-- ---------------------------------------------------------------------------

alter table public.business_locations
  drop constraint if exists business_locations_city_id_fkey,
  drop constraint if exists business_locations_area_id_fkey;

-- Null until the postcode has been looked up, and null for a location with
-- no area. Both are ordinary states rather than mistakes, so neither is
-- "not null" and nothing waits for them.
alter table public.business_locations
  add constraint business_locations_city_id_fkey
    foreign key (city_id) references public.cities (id) on delete set null,
  add constraint business_locations_area_id_fkey
    foreign key (area_id) references public.areas (id) on delete set null;

alter table public.business_locations
  -- country_code has been here since the table was made, so there is no
  -- second country column: it is the country.
  add column if not exists time_zone text not null default 'Europe/London',

  -- What the business called their town, when it wasn't one of our cities.
  -- Shown on their page in place of the city's name, and listed on the
  -- city's admin page under "Says it's in".
  add column if not exists town_as_given text check (town_as_given is null or char_length(btrim(town_as_given)) between 1 and 100),

  -- Mobile trades and home businesses. Address line 1 is still required --
  -- Promotello needs it, and a poster's small print uses it -- but the
  -- page, the title, the description and the structured data all leave it
  -- out.
  add column if not exists street_private boolean not null default false,

  -- Null means the postcode has not been looked up. The daily cron tries
  -- again.
  add column if not exists looked_up_at timestamptz,

  -- The admin chose "Leave it": this group keeps showing their own words
  -- and stops appearing on the list.
  add column if not exists says_its_in_dismissed_at timestamptz;

comment on column public.business_locations.looked_up_at is
  'When the postcode was looked up. Null means not yet -- the service was down, or the postcode is too new -- and the location shows what the business typed until the daily cron files it.';

comment on column public.business_locations.street_private is
  'The business asked for its street not to be shown. address_line_1 stays required and is never published, not in the page and not in the structured data.';

create index if not exists business_locations_unfiled_idx
  on public.business_locations (looked_up_at) where looked_up_at is null;

create index if not exists business_locations_says_its_in_idx
  on public.business_locations (city_id) where town_as_given is not null;

alter table public.leads
  drop constraint if exists leads_city_id_fkey,
  drop constraint if exists leads_area_id_fkey;

alter table public.leads
  add column if not exists country text not null default 'GB' check (country ~ '^[A-Z]{2}$'),
  add constraint leads_city_id_fkey
    foreign key (city_id) references public.cities (id) on delete set null,
  add constraint leads_area_id_fkey
    foreign key (area_id) references public.areas (id) on delete set null;

alter table public.lead_candidates
  drop constraint if exists lead_candidates_area_id_fkey;

alter table public.lead_candidates
  add constraint lead_candidates_area_id_fkey
    foreign key (area_id) references public.areas (id) on delete set null;

-- ---------------------------------------------------------------------------
-- 5. Matching what somebody typed
-- ---------------------------------------------------------------------------

-- A name with everything that varies taken out of it, so that "Headingley",
-- "headingley " and "Headingly" -- no, not that last one, which is why the
-- cities page looks for near-duplicates as well. This matches only the
-- differences that are certainly not differences: case, spacing and
-- punctuation.
--
-- slugify() already folds accents and turns "&" into "and", so it does the
-- work; the dashes come out because "St Pauls" and "St. Paul's" should be
-- the same key.
create or replace function public.place_key(value text)
returns text
language sql
immutable
as $$
  select nullif(replace(public.slugify(value), '-', ''), '');
$$;

comment on function public.place_key(text) is
  'A place name reduced to what cannot vary, for matching a typed town or area against a name or an alias.';

-- Straight-line kilometres between two points. Used for one thing: whether
-- the city a business names is near enough to be the city they mean.
create or replace function public.distance_km(
  a_lat double precision, a_lng double precision,
  b_lat double precision, b_lng double precision
)
returns double precision
language sql
immutable
as $$
  select 2 * 6371 * asin(sqrt(
    sin(radians(b_lat - a_lat) / 2) ^ 2
    + cos(radians(a_lat)) * cos(radians(b_lat)) * sin(radians(b_lng - a_lng) / 2) ^ 2
  ));
$$;

-- How far a business can be from the city it names and still be filed
-- there. A Kingswood café that types "Bristol" is 8km out and means it; a
-- Leeds café that types "Bristol" is 270km out and has made a mistake or is
-- naming the wrong thing. Neither is refused -- the far one is filed by its
-- own council and keeps its words (docs/UK-WIDE-PLAN.md, decision F).
create or replace function public.typed_city_max_km()
returns double precision
language sql
immutable
as $$ select 30::double precision; $$;

-- Parts of a country we don't cover. Northern Ireland's postcodes are
-- licensed by Land and Property Services rather than open like the rest of
-- the UK's (20270204090000), so there is nothing we may look a BT postcode
-- up in. Refusing it is kinder than keeping it: an unfiled location waits
-- for a cron that will never have an answer.
--
-- The words match lookupProblem() in lib/places/index.ts, which is what
-- the address form shows, and tests/unit/postcodes.test.ts reads this file
-- to prove they still do.
create or replace function public.unsupported_postcode_area(in_country text, full_postcode text)
returns text
language sql
immutable
as $$
  select case
    when in_country = 'GB' and split_part(full_postcode, ' ', 1) like 'BT%' then 'Northern Ireland'
    else null
  end;
$$;

-- Whether a city slug is free. A city lives at /offers/<slug> and
-- /businesses/<slug>, which are also a single offer's and a single
-- business's addresses, so a new city must not take a slug either of them
-- already has. canonical_target() in 20270327090000 checks this the other
-- way round, and has since before a city could appear by itself.
--
-- Handles (/@name) are a different namespace and are left alone.
create or replace function public.city_slug_taken(candidate text, in_country text, own_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
      select 1 from public.cities
      where country = in_country
        and (slug = candidate or candidate = any (slug_history))
        and (own_id is null or id <> own_id)
    )
    or exists (select 1 from public.businesses where slug = candidate)
    or exists (select 1 from public.offers where slug = candidate)
    or exists (select 1 from public.offer_slug_history where slug = candidate)
    or candidate in ('new', 'search', 'map');
$$;

-- A free slug for a city, from its name. Two councils that clean to the
-- same name -- and a council whose name is already some business's slug --
-- get bristol-2 rather than a failed insert, because the business that
-- triggered it is in the middle of signing up.
create or replace function public.city_slug_for(base_name text, in_country text, own_id uuid default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  base text := coalesce(nullif(public.slugify(base_name), ''), 'city');
  candidate text := base;
  n integer := 1;
begin
  while public.city_slug_taken(candidate, in_country, own_id) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;

  return candidate;
end;
$$;

create or replace function public.area_slug_for(in_city_id uuid, base_name text, own_id uuid default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  base text := coalesce(nullif(public.slugify(base_name), ''), 'area');
  candidate text := base;
  n integer := 1;
begin
  while exists (
    select 1 from public.areas
    where city_id = in_city_id and slug = candidate and (own_id is null or id <> own_id)
  ) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;

  return candidate;
end;
$$;

-- The city a business means when it types a town: one of ours, by its name
-- or one of its old names, whose centre is near enough to be believed.
--
-- A city with no centre yet -- its first business is still being filed --
-- cannot be checked for distance, so it is accepted on the name alone.
-- There is one business in it and it is this one.
create or replace function public.city_named(
  in_country text,
  typed text,
  near_lat double precision,
  near_lng double precision
)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from public.cities c
  where c.country = in_country
    and public.place_key(typed) is not null
    and (
      public.place_key(c.name) = public.place_key(typed)
      or exists (select 1 from unnest(c.aliases) a where public.place_key(a) = public.place_key(typed))
    )
    and (
      c.latitude is null
      or c.longitude is null
      or public.distance_km(near_lat, near_lng, c.latitude, c.longitude) <= public.typed_city_max_km()
    )
  order by
    -- The nearest of them, if a name somehow matches two.
    case
      when c.latitude is null or c.longitude is null then 0
      else public.distance_km(near_lat, near_lng, c.latitude, c.longitude)
    end
  limit 1;
$$;

-- The city that owns a council, making it if no city owns it yet.
--
-- Two businesses in a brand-new council signing up at the same moment both
-- try to make the city. The district's primary key settles it: whoever
-- loses the insert deletes the city they made and uses the winner's.
create or replace function public.city_for_district(
  in_country text,
  in_district_code text,
  in_district_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  made_id uuid;
begin
  select city_id into owner_id
  from public.city_districts
  where country = in_country and district_code = in_district_code;

  if owner_id is not null then
    return owner_id;
  end if;

  insert into public.cities (country, name, slug, created_automatically)
  values (
    in_country,
    btrim(in_district_name),
    public.city_slug_for(in_district_name, in_country),
    true
  )
  returning id into made_id;

  insert into public.city_districts (country, district_code, district_name, city_id)
  values (in_country, in_district_code, btrim(in_district_name), made_id)
  on conflict (country, district_code) do nothing;

  select city_id into owner_id
  from public.city_districts
  where country = in_country and district_code = in_district_code;

  if owner_id is distinct from made_id then
    delete from public.cities where id = made_id;
  end if;

  return owner_id;
end;
$$;

-- The area a business means, making it if it is new. An area a business
-- typed is live straight away: holding it back would mean their page said
-- the wrong thing until somebody looked, and what they typed is the best
-- answer anybody has.
create or replace function public.area_for_city(in_city_id uuid, typed text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  key text := public.place_key(typed);
  found uuid;
begin
  if in_city_id is null or key is null then
    return null;
  end if;

  select id into found
  from public.areas
  where city_id = in_city_id
    and (
      public.place_key(name) = key
      or exists (select 1 from unnest(aliases) a where public.place_key(a) = key)
    )
  limit 1;

  if found is not null then
    return found;
  end if;

  insert into public.areas (city_id, name, slug, created_by_business)
  values (in_city_id, btrim(typed), public.area_slug_for(in_city_id, typed), true)
  returning id into found;

  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Filing a location
-- ---------------------------------------------------------------------------

-- Where a location belongs, worked out in one place so that the trigger and
-- refile_locations() can never disagree. Takes a location row and returns
-- it with the filing filled in; writes nothing itself except a city, a
-- council or an area that did not exist yet.
--
-- The order is the whole model (docs/MULTI-CITY.md):
--
--   1. The postcode has to be a postcode. The only refusal in here.
--   2. No lookup row means the service was down when they saved. Keep what
--      they typed, leave looked_up_at null, and stop. Nobody is held up.
--   3. What they typed, if it is one of our cities and near enough.
--   4. Otherwise the city that owns the postcode's council, made if new.
--   5. Their own words kept as town_as_given when they named somewhere else.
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
  typed_town text;
  typed_area text := btrim(coalesce(loc.region, ''));
  city_id uuid;
  city_row public.cities;
  area uuid;
begin
  loc.country_code := in_country;

  -- What they typed is their own words where we kept them, and the city
  -- column otherwise. Kept this way round so that re-filing a location
  -- whose town we never recognised does not quietly adopt the council's
  -- name as what they said.
  typed_town := coalesce(nullif(btrim(loc.town_as_given), ''), btrim(coalesce(loc.city, '')));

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

  select * into look
  from public.postcode_lookups
  where country = in_country and postcode = full_postcode;

  if look.postcode is null then
    loc.city_id := null;
    loc.area_id := null;
    loc.looked_up_at := null;
    loc.town_as_given := null;
    loc.city := typed_town;
    loc.region := nullif(typed_area, '');
    return loc;
  end if;

  loc.latitude := look.latitude;
  loc.longitude := look.longitude;
  loc.time_zone := look.time_zone;
  loc.looked_up_at := timezone('utc', now());

  city_id := public.city_named(in_country, typed_town, look.latitude, look.longitude);

  if city_id is not null then
    loc.town_as_given := null;
  else
    city_id := public.city_for_district(in_country, look.district_code, look.district_name);
  end if;

  select * into city_row from public.cities where id = city_id;

  -- Somewhere else, in their words. Not when they typed nothing, and not
  -- when they typed the city's own name -- which is what happens the
  -- moment a council becomes a city named after what they already said.
  if loc.town_as_given is not null
     or typed_town = ''
     or public.place_key(typed_town) = public.place_key(city_row.name)
     or exists (select 1 from unnest(city_row.aliases) a where public.place_key(a) = public.place_key(typed_town))
  then
    loc.town_as_given := null;
  else
    loc.town_as_given := typed_town;
  end if;

  if loc.town_as_given is null then
    loc.says_its_in_dismissed_at := null;
  end if;

  -- The city's centre, from the first business filed there. An admin can
  -- move it; nothing moves it again by itself.
  if city_row.latitude is null then
    update public.cities
    set latitude = look.latitude, longitude = look.longitude
    where id = city_row.id and latitude is null;
  end if;

  area := public.area_for_city(city_row.id, typed_area);

  loc.city_id := city_row.id;
  loc.area_id := area;
  loc.city := city_row.name;
  loc.region := (select name from public.areas where id = area);

  return loc;
end;
$$;

comment on function public.file_location(public.business_locations) is
  'Works out a location''s city and area from its postcode and what the business typed, making the city, council or area if they are new. The one place the model lives; the trigger and refile_locations() both call it.';

-- Re-filing sets the city and area columns on purpose, which would look to
-- the trigger like a business retyping its town. So it says so.
create or replace function public.refiling()
returns boolean
language sql
stable
as $$ select coalesce(current_setting('promotello.refiling', true), '') = 'on'; $$;

create or replace function public.validate_business_location()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  changed boolean;
begin
  if public.refiling() then
    return new;
  end if;

  -- Retyping the town replaces their old words. Without this, a business
  -- whose "Kingswood" we kept could never change it to "Bristol": the
  -- kept words would win over the form every time.
  if tg_op = 'UPDATE' and new.city is distinct from old.city then
    new.town_as_given := null;
  end if;

  changed := tg_op = 'INSERT'
    or new.postal_code is distinct from old.postal_code
    or new.city is distinct from old.city
    or new.region is distinct from old.region
    or new.country_code is distinct from old.country_code
    or (old.city_id is not null and new.city_id is null);

  if not changed then
    return new;
  end if;

  new := public.file_location(new);

  return new;
end;
$$;

create trigger business_locations_validate
before insert or update on public.business_locations
for each row
execute function public.validate_business_location();

-- ---------------------------------------------------------------------------
-- 7. Re-filing, and seeing what it would do first
-- ---------------------------------------------------------------------------

-- Every location filed again, and every lead. Used three ways: to fill the
-- tables after this migration, by the daily cron for locations whose
-- postcode could not be looked up at the time, and by the cities page after
-- a merge, a rename or a split.
--
-- unfiled_only is the cron's case: the ones still waiting on a lookup.
create or replace function public.refile_locations(unfiled_only boolean default false)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  row_in public.business_locations;
  filed public.business_locations;
  moved integer := 0;
  touched integer;
begin
  -- A platform admin on the cities page, or the daily cron, which runs
  -- with the service role and so has no auth.uid(). anon is not granted
  -- execute, so a null uid here is the cron and nothing else -- the same
  -- reasoning the old location trigger used.
  if not public.is_platform_admin() and auth.uid() is not null then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  perform set_config('promotello.refiling', 'on', true);

  for row_in in
    select * from public.business_locations
    where not unfiled_only or city_id is null
    order by created_at
  loop
    begin
      filed := public.file_location(row_in);
    exception when others then
      -- A postcode that isn't a postcode. It was typed before the rule
      -- existed, or it is somewhere we don't cover; either way it keeps
      -- what it has and the cities page counts it as not looked up.
      continue;
    end;

    update public.business_locations
    set city_id = filed.city_id,
        area_id = filed.area_id,
        city = filed.city,
        region = filed.region,
        postal_code = filed.postal_code,
        country_code = filed.country_code,
        town_as_given = filed.town_as_given,
        says_its_in_dismissed_at = filed.says_its_in_dismissed_at,
        latitude = filed.latitude,
        longitude = filed.longitude,
        time_zone = filed.time_zone,
        looked_up_at = filed.looked_up_at
    where id = row_in.id
      and (city_id is distinct from filed.city_id
        or area_id is distinct from filed.area_id
        or town_as_given is distinct from filed.town_as_given
        or looked_up_at is distinct from filed.looked_up_at);

    get diagnostics touched = row_count;
    moved := moved + touched;
  end loop;

  perform set_config('promotello.refiling', 'off', true);

  return moved;
end;
$$;

-- A lead is filed the same way, minus the business's own words: nobody
-- typed a town, the importer took one off a website.
create or replace function public.refile_leads(unfiled_only boolean default false)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  moved integer;
begin
  -- A platform admin on the cities page, or the daily cron, which runs
  -- with the service role and so has no auth.uid(). anon is not granted
  -- execute, so a null uid here is the cron and nothing else -- the same
  -- reasoning the old location trigger used.
  if not public.is_platform_admin() and auth.uid() is not null then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  with filed as (
    select l.id,
           public.city_for_district(l.country, p.district_code, p.district_name) as city_id
    from public.leads l
    join public.postcode_lookups p
      on p.country = l.country
     and p.postcode = public.normalise_postcode(l.postcode, l.country)
    where not unfiled_only or l.city_id is null
  )
  update public.leads l
  set city_id = filed.city_id,
      -- A lead's area follows its city's wards only once somebody files it
      -- by hand; the importer has no neighbourhood to go on.
      area_id = null
  from filed
  where filed.id = l.id
    and l.city_id is distinct from filed.city_id;

  get diagnostics moved = row_count;

  return moved;
end;
$$;

-- What re-filing would do, without doing it. Shown before every change on
-- the cities page that moves things: "12 businesses and 40 leads will move".
create or replace function public.refile_preview()
returns table (
  locations_moving bigint,
  locations_unfiled bigint,
  leads_moving bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- A platform admin on the cities page, or the daily cron, which runs
  -- with the service role and so has no auth.uid(). anon is not granted
  -- execute, so a null uid here is the cron and nothing else -- the same
  -- reasoning the old location trigger used.
  if not public.is_platform_admin() and auth.uid() is not null then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  return query
  select
    (
      select count(*)
      from public.business_locations l
      join public.postcode_lookups p
        on p.country = coalesce(nullif(btrim(l.country_code), ''), 'GB')
       and p.postcode = public.normalise_postcode(l.postal_code, coalesce(nullif(btrim(l.country_code), ''), 'GB'))
      where l.city_id is null
         or l.city_id is distinct from coalesce(
              public.city_named(
                coalesce(nullif(btrim(l.country_code), ''), 'GB'),
                coalesce(nullif(btrim(l.town_as_given), ''), btrim(coalesce(l.city, ''))),
                p.latitude,
                p.longitude
              ),
              (select d.city_id from public.city_districts d
               where d.country = p.country and d.district_code = p.district_code)
            )
    ),
    (select count(*) from public.business_locations where looked_up_at is null),
    (
      select count(*)
      from public.leads l
      join public.postcode_lookups p
        on p.country = l.country
       and p.postcode = public.normalise_postcode(l.postcode, l.country)
      where l.city_id is distinct from (
        select d.city_id from public.city_districts d
        where d.country = p.country and d.district_code = p.district_code
      )
    );
end;
$$;

revoke all on function public.refile_locations(boolean) from public, anon;
revoke all on function public.refile_leads(boolean) from public, anon;
revoke all on function public.refile_preview() from public, anon;
grant execute on function public.refile_locations(boolean) to authenticated, service_role;
grant execute on function public.refile_leads(boolean) to authenticated, service_role;
grant execute on function public.refile_preview() to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Which cities are shown
-- ---------------------------------------------------------------------------

-- A city is shown once it has a live business and isn't hidden. No switch,
-- no moment at which somebody has to remember: the first approved business
-- in a new council puts its city in the location search, the sitemap and
-- llms.txt.
--
-- security_invoker, so a logged-out visitor reading this sees exactly the
-- businesses they could see directly. A city whose only business is a
-- pending preview is not shown, because the view asks the same question the
-- listings do.
create view public.shown_cities with (security_invoker = true) as
  select c.*
  from public.cities c
  where c.hidden = false
    and exists (
      select 1
      from public.business_locations l
      join public.businesses b on b.id = l.business_id
      where l.city_id = c.id
        and b.approval_status = 'approved'
        and b.closed_at is null
        and b.demo_at is null
    );

comment on view public.shown_cities is
  'Cities with at least one live business that are not hidden. Replaces cities.is_live, which had to be switched on by hand (20270508090000).';

grant select on public.shown_cities to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 9. The demo business files itself too
-- ---------------------------------------------------------------------------

-- refresh_demo_business() looked Bristol up by slug and refused to run
-- without it, then pointed the location at a city_id and an area_id by
-- hand. None of that survives a city that makes itself: there is no
-- Bristol until a business in BS1 is filed, and the demo business is a
-- business in BS1.
--
-- So it types its address like everybody else -- 'Bristol', 'Harbourside',
-- 'BS1 4QA' -- and the trigger does the rest. Unchanged otherwise: this is
-- 20270423090000's function with the three statements about cities taken
-- out.
--
-- It does need the postcode looked up first. An admin pressing the button
-- on a database where BS1 4QA has never been looked up gets a demo
-- business with no city, which is the same state an outage produces and
-- the daily cron fixes.

CREATE OR REPLACE FUNCTION public.refresh_demo_business()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  admin_id uuid := auth.uid();
  demo_id uuid;
  cafe uuid;
  borrowed_logo text;
  program_id uuid;
  poster_id uuid;
  card_id uuid;
  -- Twelve holders, each a little further along, each joined before
  -- they ever came in — which is what makes them ours to claim.
  holders text[] := array['Ava','Ben','Cleo','Dara','Esme','Femi','Grace','Hugo','Iris','Jonah','Kemi','Leo'];
  stamps_each integer[] := array[6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0];
  joined_days integer[] := array[88, 84, 80, 74, 70, 64, 58, 50, 44, 36, 24, 9];
  person integer;
  stamp integer;
  joined timestamptz;
  stamped timestamptz;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  if admin_id is null then
    raise exception using errcode = '42501', message = 'Sign in to build the demo business';
  end if;

  -- No city is looked up and none has to exist. The location below is
  -- filed by its postcode like any other, which makes Bristol if nothing
  -- has yet (20270508090000).
  select id into cafe from public.categories where slug = 'cafes-coffee';

  -- A logo without a Node script to make one: the sample café already
  -- has one in storage, and a picture that loads beats initials when
  -- the point of the thing is how it looks.
  select logo_url into borrowed_logo
  from public.businesses
  where is_sample and logo_url is not null and category_id = cafe
  limit 1;

  select id into demo_id from public.businesses where demo_at is not null order by created_at limit 1;

  if demo_id is null then
    insert into public.businesses (
      name, category_id, category, description, website_url, contact_email,
      approval_status, review_requested_at, demo_at, created_by, logo_url
    )
    values (
      'Quayside Coffee',
      cafe,
      'Cafés & coffee',
      'A small harbourside coffee bar, roasting on site and pulling shots from six in the morning. Flat whites, filter by the cup, and pastries from the bakery two doors up.',
      'https://example.com/quayside-coffee',
      'hello@example.com',
      'approved',
      timezone('utc', now()) - interval '95 days',
      timezone('utc', now()),
      admin_id,
      borrowed_logo
    )
    returning id into demo_id;
  else
    update public.businesses
    set name = 'Quayside Coffee',
        category_id = cafe,
        description = 'A small harbourside coffee bar, roasting on site and pulling shots from six in the morning. Flat whites, filter by the cup, and pastries from the bakery two doors up.',
        approval_status = 'approved',
        demo_at = coalesce(demo_at, timezone('utc', now())),
        closed_at = null,
        -- A logo or cover added through the dashboard is kept.
        logo_url = coalesce(logo_url, borrowed_logo)
    where id = demo_id;
  end if;

  insert into public.business_members (business_id, user_id, role)
  values (demo_id, admin_id, 'owner')
  on conflict (business_id, user_id) do update set role = 'owner';

  -- Growth, so the card, the automations and the report are all on.
  -- price_id stays null: it is not one of the fifty founding places,
  -- and platform_metrics() leaves demo businesses out of the revenue
  -- anyway. Nothing reconciles this row against Stripe.
  insert into public.subscriptions (
    business_id, stripe_subscription_id, stripe_customer_id, status, tier, current_period_end
  )
  values (
    demo_id,
    'sub_demo_' || demo_id::text,
    'cus_demo_' || demo_id::text,
    'active',
    'growth',
    timezone('utc', now()) + interval '30 days'
  )
  on conflict (stripe_subscription_id) do update
  set status = 'active',
      tier = 'growth',
      current_period_end = timezone('utc', now()) + interval '30 days',
      canceled_at = null,
      cancel_at_period_end = false;

  delete from public.business_locations where business_id = demo_id;

  insert into public.business_locations (
    business_id, name, address_line_1, city, region, postal_code
  )
  values (demo_id, 'Quayside Coffee', '14 Narrow Quay', 'Bristol', 'Harbourside', 'BS1 4QA');

  delete from public.business_hours where business_id = demo_id;

  insert into public.business_hours (business_id, day_of_week, is_closed, opens_at, closes_at)
  select demo_id, dow, dow = 0, case when dow = 0 then null else '07:00'::time end,
         case when dow = 0 then null when dow = 6 then '17:00'::time else '16:00'::time end
  from generate_series(0, 6) as dow;

  -- The offers. Three shapes, so the pack can show more than one.
  delete from public.offers where business_id = demo_id;

  insert into public.offers (
    business_id, category_id, title, description, discount, availability, terms,
    expires_at, approval_status, created_by, kind, kind_value, kind_item,
    available_days, available_from, available_until, max_redemptions, audience
  )
  values
    (
      demo_id, cafe,
      'Free pastry with any hot drink before 10am',
      'Start the day properly: order any coffee or tea before ten and take a pastry from the counter on us.',
      'Free pastry', 'Weekdays until 10:00',
      'One per customer per visit. While the counter lasts.',
      current_date + interval '90 days', 'approved', admin_id,
      'freebie', null, 'pastry',
      array[1, 2, 3, 4, 5]::smallint[], '07:00', '10:00', 150, 'everyone'
    ),
    (
      demo_id, cafe,
      'Half-price bags of house beans',
      'Take a 250g bag of the house espresso or this month''s filter roast home for half what it usually costs.',
      '50% off', 'Any time',
      'One bag per customer. Not with other offers.',
      current_date + interval '90 days', 'approved', admin_id,
      'percent_off', 50, 'house beans',
      null, null, null, 40, 'everyone'
    ),
    (
      demo_id, cafe,
      'Two filter coffees for the price of one',
      'Bring somebody with you on a Monday or Tuesday afternoon and the second filter coffee is on the house.',
      '2 for 1 on filter coffee', 'Mondays and Tuesdays, 14:00 to 17:00',
      'Cheapest cup free. Dine in only.',
      current_date + interval '60 days', 'approved', admin_id,
      'two_for_one', null, 'filter coffee',
      array[1, 2]::smallint[], '14:00', '17:00', null, 'everyone'
    );

  -- The card, its holders and their visits, rebuilt from scratch.
  delete from public.stamp_card_programs where business_id = demo_id;

  insert into public.stamp_card_programs (
    business_id, name, stamps_required, reward, terms, card_colour, stamp_icon, is_active
  )
  values (
    demo_id, 'Coffee card', 6, 'A free coffee of your choice',
    'One stamp per visit. The card is on your phone, so there is nothing to lose.',
    'lime', 'coffee', true
  )
  returning id into program_id;

  for person in 1 .. array_length(holders, 1) loop
    joined := timezone('utc', now()) - make_interval(days => joined_days[person]);

    insert into public.stamp_cards (
      program_id, guest_name, guest_email, guest_token, stamps, created_at
    )
    values (
      program_id,
      holders[person],
      lower(holders[person]) || '@quayside.example',
      gen_random_uuid(),
      stamps_each[person],
      joined
    )
    returning id into card_id;

    -- Every stamp is a visit, the first of them a clear day after they
    -- joined: joined first, came in afterwards, which is the whole
    -- claim the report makes.
    for stamp in 1 .. stamps_each[person] loop
      stamped := joined + make_interval(days => stamp * 9 - 8);

      if stamped < timezone('utc', now()) then
        insert into public.stamp_card_events (card_id, kind, created_by, created_at)
        values (card_id, 'stamp', admin_id, stamped);

        update public.stamp_cards set last_stamped_at = stamped where id = card_id;
      end if;
    end loop;
  end loop;

  -- A poster on the counter, and the scans it has had.
  delete from public.qr_codes where business_id = demo_id;

  insert into public.qr_codes (business_id, stamp_card_program_id, label, created_by, poster_colour, poster_headline)
  values (demo_id, program_id, 'On the counter', admin_id, 'lime', 'Six coffees, the seventh on us')
  returning id into poster_id;

  insert into public.qr_scans (qr_code_id, scanned_at, device)
  select poster_id,
         timezone('utc', now()) - make_interval(days => (n % 30), hours => (n * 7) % 11),
         -- qr_scans.device is the shape of the thing, not its make.
         case when n % 9 = 0 then 'desktop' when n % 7 = 0 then 'tablet' else 'mobile' end
  from generate_series(1, 64) as n;

  -- And the page it all points at, being looked at.
  delete from public.page_views where business_id = demo_id;

  insert into public.page_views (business_id, source, viewed_at)
  select demo_id,
         case when n % 5 = 0 then 'qr' when n % 17 = 0 then 'share' else 'web' end,
         timezone('utc', now()) - make_interval(days => (n % 58), hours => (n * 5) % 13)
  from generate_series(1, 420) as n;

  return demo_id;
end;
$function$;

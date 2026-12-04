-- Where a postcode is, asked once and kept
--
-- A postcode's coordinates and council do not change, and looking one up
-- costs a network call to a service that is free but not ours. So the
-- answer is kept in one table, keyed by the postcode, and nothing asks
-- twice.
--
-- This is the shape 20270206090000 argued for. That migration dropped
-- latitude, longitude and ward from leads, because keeping the answer
-- next to every row that shares a postcode is storing the same fact over
-- and over, for columns nothing read. The argument was right and it is
-- honoured here rather than reversed: the answer is stored once, where
-- everything that needs it can read it, and leads keep only the postcode
-- that goes on the envelope.
--
-- Looked up from the postcode and never the other way round
-- (20270204090000). Northern Ireland is refused in the adapter, before
-- the network, so no BT row is ever written.
--
-- Written only with the service role. A business saving an address does
-- not write this table -- a server action looks the postcode up first and
-- writes it, and the trigger that files the location reads what is here.
-- That is what makes an outage harmless: no row means "not looked up
-- yet", which is a state the product has an answer for, rather than a
-- save that fails.

create table if not exists public.postcode_lookups (
  -- Two countries may use the same postcode, so the key is both.
  country text not null default 'GB',
  postcode text not null,

  -- The two halves people quote: BS7, and BS7 8 for a few streets.
  outcode text not null,
  sector text not null,

  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),

  -- The council (GB), or whatever the country calls the thing a city is
  -- made from. The code is the key a city owns; the name is what a new
  -- city is named after, already shortened ("Bristol, City of" → Bristol).
  district_code text not null,
  district_name text not null,

  ward text,

  time_zone text not null default 'Europe/London',

  looked_up_at timestamptz not null default timezone('utc', now()),

  primary key (country, postcode)
);

comment on table public.postcode_lookups is
  'One row per postcode we have looked up: coordinates, council and ward from the country''s adapter (postcodes.io for GB). Readable by everyone, written only with the service role. A missing row means not looked up yet, not invalid.';

comment on column public.postcode_lookups.district_code is
  'The council district. A city owns districts through city_districts, and a district no city owns yet makes a new city.';

-- Everything that files a location by district reads this way round.
create index if not exists postcode_lookups_district_idx
  on public.postcode_lookups (country, district_code);

-- The address form guesses an area from the other businesses a few
-- streets away.
create index if not exists postcode_lookups_sector_idx
  on public.postcode_lookups (country, sector);

alter table public.postcode_lookups enable row level security;

drop policy if exists postcode_lookups_select_all on public.postcode_lookups;

-- Open data, and the postcode is the key rather than anything about a
-- person, so there is nothing here to keep from anyone.
create policy postcode_lookups_select_all on public.postcode_lookups
  for select to anon, authenticated using (true);

-- No insert, update or delete policy, deliberately. The service role
-- bypasses RLS and is the only thing that writes.

-- Normalising a postcode becomes one rule per country, like every other
-- part of an address. GB is the default so that the calls already written
-- -- validate_business_location() among them -- keep working unchanged.
--
-- lib/places/postcodes.ts holds the same rule for the browser, and
-- tests/unit/postcodes.test.ts reads the pattern out of this file to
-- prove the two still agree.
drop function if exists public.normalise_postcode(text);

create or replace function public.normalise_postcode(raw text, country text default 'GB')
returns text
language sql
immutable
as $$
  select case
    when country <> 'GB' then null
    when compact ~ '^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$'
      then left(compact, length(compact) - 3) || ' ' || right(compact, 3)
    else null
  end
  from (select upper(regexp_replace(coalesce(raw, ''), '\s', '', 'g')) as compact) p;
$$;

comment on function public.normalise_postcode(text, text) is
  'A full postcode in the country''s own written form, or null. Must match normalisePostcode() in lib/places/postcodes.ts.';

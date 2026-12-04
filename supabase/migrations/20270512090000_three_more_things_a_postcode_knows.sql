-- Three more things a postcode knows
--
-- Step 2 of docs/UK-WIDE-SORTING.md. postcode_lookups has held the
-- council and the ward since 20270507090000; it now also holds the
-- built-up area, the travel-to-work area and the parish.
--
-- None of them files anything. A location is filed by the name its
-- business typed, sorted once per name and council -- these three only
-- feed the suggestions on To sort, where somebody is deciding where a
-- name belongs and wants to know what else is around it.
--
-- The built-up area is the useful one: it is the town itself rather
-- than the council, so it tells a suburb from a town inside one
-- council. BS7's is Bristol, BS37's is Yate, and BS15's is "Kingswood
-- and Fishponds" -- which is the distinction no council boundary makes.
--
-- All three are nullable, and null is ordinary: postcodes.io answers
-- "Westminster, unparished area" where there is no parish, and the
-- adapter reads that as none rather than as a place called that.
-- Rows written before this migration have null until the nightly
-- catch-up reaches them, which is what the backfill below starts.

alter table public.postcode_lookups
  add column if not exists built_up_area text,
  add column if not exists travel_to_work_area text,
  add column if not exists parish text;

comment on column public.postcode_lookups.built_up_area is
  'ONS built-up area, the town itself rather than the council. Suggestions on To sort only; files nothing.';

comment on column public.postcode_lookups.travel_to_work_area is
  'ONS travel-to-work area. Suggestions on To sort only; files nothing.';

comment on column public.postcode_lookups.parish is
  'Civil parish, or null where there is none. Suggestions on To sort only; files nothing.';

-- The nightly catch-up looks a postcode up again when any of these is
-- missing, so every row already here is filled without anybody asking.
-- It is the same job that fills in a location saved while the lookup
-- service was down, and it already runs a page at a time.
create index if not exists postcode_lookups_needs_areas_idx
  on public.postcode_lookups (country, looked_up_at)
  where built_up_area is null;

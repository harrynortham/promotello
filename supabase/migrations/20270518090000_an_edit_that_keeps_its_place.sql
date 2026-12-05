-- An edit that keeps its place, and a business that could not move at all.
--
-- Two things, from docs/UK-WIDE-SORTING.md "Added after step 6".
--
-- First, the one that was simply broken. validate_business_location()
-- is the trigger on every write to business_locations, and
-- 20270513090000 never rewrote it, so its body still says:
--
--   if tg_op = 'UPDATE' and new.city is distinct from old.city then
--     new.town_as_given := null;
--   end if;
--
-- That column has gone, and a record field that does not exist is a
-- runtime error rather than a no-op -- but only on the branch that
-- runs it. Inserts were fine, street edits were fine, and changing the
-- town failed with:
--
--   record "new" has no field "town_as_given"
--
-- So a business could not change the town it was in. There is nothing
-- to replace the branch with: the town is now simply what they typed,
-- and retyping it replaces it like any other column.
--
-- Second, the addition. A postcode edit whose new postcode has not been
-- looked up yet used to unfile the business: file_location() sets
-- city_id and area_id to null when there is no lookup row, which is
-- right for a brand new location and wrong for one that was already
-- somewhere. A business that corrects its postcode while postcodes.io
-- is down should not fall out of its town's listing for a night.
--
-- Only the trigger can tell the difference, because only the trigger
-- has the old row. The signal is looked_up_at: file_location sets it to
-- null in that one branch and to now() whenever it did find a lookup,
-- so "no lookup" is distinguishable from "looked up, name not sorted"
-- -- and the second really should unfile, because nobody has sorted
-- the name they typed.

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

  -- A street edit is not a move: nothing here looks a postcode up or
  -- re-files unless the postcode, the town, the area or the country
  -- changed. The last clause is somebody clearing the filing by hand.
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

  -- The new postcode has not been looked up yet -- new, or the service
  -- was unreachable when they saved. Keep where they were and what we
  -- knew about it; the nightly catch-up looks the postcode up and files
  -- them properly (lib/places/catch-up.ts).
  --
  -- Their page shows the postcode they typed either way. This is only
  -- about which listing they are on in the meantime, and the answer is
  -- the one they were already on.
  if tg_op = 'UPDATE' and new.looked_up_at is null and old.city_id is not null then
    new.city_id := old.city_id;
    new.area_id := old.area_id;
    new.latitude := old.latitude;
    new.longitude := old.longitude;
    new.time_zone := old.time_zone;
    new.looked_up_at := old.looked_up_at;
  end if;

  return new;
end;
$$;

comment on function public.validate_business_location() is
  'Files a location when its postcode, town, area or country changes, and '
  'never for a street edit. A postcode with no lookup yet keeps the filing '
  'it had, so a business does not fall out of its listing while the '
  'postcode service is unreachable.';

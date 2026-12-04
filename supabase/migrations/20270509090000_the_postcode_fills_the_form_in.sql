-- What the postcode can fill in for them
--
-- The address form asks for the postcode first and fills the town and the
-- area in from it (mockups 174 and 182). This is the one query behind that:
-- given a postcode already in postcode_lookups, what should the two fields
-- below it say?
--
--   town   The city that owns the postcode's council, by the name it is
--          known by. No city yet means nobody in that council has signed
--          up, so the council's own name is what the city will be called
--          when this business makes it.
--   area   The area most used by the businesses a few streets away -- the
--          same postcode sector, which is a handful of streets rather than
--          a whole district. A guess, offered because it is usually right
--          and always editable.
--   areas  The city's areas, for suggestions as they type, so that
--          "Headingly" shows "Headingley" before anybody adds a duplicate.
--
-- Nothing here creates anything, and nothing here is a decision: the
-- filing happens on save, in file_location(). This only fills a form in.

create or replace function public.suggest_address(in_country text, full_postcode text)
returns table (town text, area text, areas text[])
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  look public.postcode_lookups;
  city public.cities;
begin
  select * into look
  from public.postcode_lookups
  where country = in_country and postcode = full_postcode;

  -- Not looked up, so there is nothing to offer. The caller looks it up
  -- before asking, so this is the service being down.
  if look.postcode is null then
    return;
  end if;

  select c.* into city
  from public.cities c
  join public.city_districts d on d.city_id = c.id
  where d.country = look.country and d.district_code = look.district_code;

  town := coalesce(city.name, look.district_name);

  select l.region into area
  from public.business_locations l
  join public.postcode_lookups p
    on p.country = coalesce(nullif(btrim(l.country_code), ''), 'GB')
   and p.postcode = l.postal_code
  where p.country = look.country
    and p.sector = look.sector
    and l.region is not null
    and btrim(l.region) <> ''
  group by l.region
  order by count(*) desc, l.region
  limit 1;

  select coalesce(array_agg(a.name order by a.name), '{}') into areas
  from public.areas a
  where a.city_id = city.id;

  return next;
end;
$$;

comment on function public.suggest_address(text, text) is
  'What a postcode can fill into the address form: the town, a likely area from the same postcode sector, and the city''s areas for suggestions. Fills a form in; decides nothing.';

grant execute on function public.suggest_address(text, text) to anon, authenticated;

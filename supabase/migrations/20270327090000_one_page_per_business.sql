-- One page per business, at its handle.
--
-- /businesses/<slug> is retired. Every address a business has ever had
-- -- the current slug, an old uuid, the public_id suffix -- now
-- resolves to /@handle, and the proxy sends it there permanently.
--
-- canonical_path() used to answer "null" for a slug that was still
-- current, meaning "you are in the right place". There is no right
-- place at that address any more, so the business branch always
-- answers with the handle. The offer branch is untouched: offers keep
-- their own addresses, and a shop's page links to them.
--
-- /businesses/<city> is still the city directory and still answers
-- null. Phase 4 decides whether the directory stays visible; this
-- migration must not take it away by accident.

create or replace function public.canonical_path(kind text, segment text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  found_business uuid;
  current_slug text;
  current_handle text;
  suffix text := substring(lower(segment) from '-([a-z0-9]{6})$');
begin
  -- A city, not a business. The directory keeps this address.
  if exists (select 1 from public.cities where slug = segment) then
    return null;
  end if;

  if kind = 'business' then
    -- Whichever of the three forms it is.
    select id into found_business from public.businesses where slug = segment;

    if found_business is null
       and segment ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select id into found_business from public.businesses
      where id = segment::uuid and approval_status = 'approved';
    end if;

    if found_business is null and suffix is not null then
      select id into found_business from public.businesses
      where public_id = suffix and approval_status = 'approved';
    end if;

    if found_business is null then
      return null;
    end if;

    select handle into current_handle
    from public.business_handles
    where business_id = found_business and is_current;

    -- Every business has one from a trigger. If one somehow does not,
    -- saying nothing is better than sending them to /@ -- the old
    -- address still renders until the page itself is removed.
    return case when current_handle is null then null else '/@' || current_handle end;
  end if;

  if kind = 'offer' then
    if exists (select 1 from public.offers where slug = segment) then
      return null;
    end if;

    select o.slug into current_slug
    from public.offer_slug_history h
    join public.offers o on o.id = h.offer_id
    where h.slug = segment and o.approval_status = 'approved';

    if current_slug is null and suffix is not null then
      select slug into current_slug from public.offers
      where public_id = suffix and approval_status = 'approved';
    end if;

    if current_slug is null then
      return null;
    end if;

    return '/offers/' || current_slug;
  end if;

  return null;
end;
$$;

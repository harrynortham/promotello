-- Posters point at the handle.
--
-- record_qr_scan() built /businesses/<uuid>, which now redirects, and
-- a poster is scanned for years: every scan would pay for the hop. It
-- returns the handle directly, falling back to the old address for a
-- business with no current handle, which the trigger makes impossible
-- but costs one line to survive.
--
-- The card poster changes where it lands. It used to be an anchor,
-- #loyalty-<id>, on a page that no longer has one; it is now
-- /join/<id>, the card on its own with the button that gets it --
-- which is what somebody scanning a card poster was promised.

CREATE OR REPLACE FUNCTION public.record_qr_scan(requested_code text, requested_device text DEFAULT 'other'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  qr public.qr_codes;
  business_path text;
  offer_slug text;
  offer_paused timestamptz;
  offer_status text;
  loyalty_id uuid;
  business_handle text;
begin
  -- An archived code is no longer listed, but it is still printed on
  -- whatever it was printed on, so it still resolves and still counts.
  select q.*
  into qr
  from public.qr_codes q
  join public.businesses b
    on b.id = q.business_id
  where q.code = lower(requested_code)
    and b.approval_status = 'approved';

  if qr.id is null then
    return null;
  end if;

  insert into public.qr_scans (qr_code_id, device)
  values (
    qr.id,
    case
      when requested_device in ('mobile', 'tablet', 'desktop') then requested_device
      else 'other'
    end
  );

  -- The handle, not the uuid. /businesses/<id> still arrives here by
  -- redirect, but a poster on a wall is scanned for years and every
  -- scan would pay for the hop.
  select handle into business_handle
  from public.business_handles
  where business_id = qr.business_id and is_current;

  business_path := case
    when business_handle is null then '/businesses/' || qr.business_id
    else '/@' || business_handle
  end;

  if qr.archived_at is not null then
    return business_path || '?ended=poster';
  end if;

  -- Before the rest: a follow poster carries neither of the others, and
  -- the scan is meant to do the thing rather than describe it.
  if qr.follows then
    return '/follow/' || qr.business_id;
  end if;

  -- The same, for a review. source=qr is what tells the two apart in
  -- the analytics: a scan from a poster, rather than a click from the
  -- business's own page.
  if qr.reviews then
    return '/review/' || qr.business_id || '?source=qr';
  end if;

  if qr.offer_id is not null then
    -- The row rather than a filtered slug, so the reason can be told
    -- apart. All three used to come back as "?ended=offer", and the
    -- page says "That offer has ended" — which is false of an offer
    -- that is merely paused, and of one that is still being checked.
    -- Both can come back; "ended" tells somebody not to bother again.
    select o.slug, o.plan_paused_at, o.approval_status
    into offer_slug, offer_paused, offer_status
    from public.offers o
    where o.id = qr.offer_id
      and o.expires_at >= current_date;

    if offer_slug is not null
       and offer_status = 'approved'
       and offer_paused is null then
      return '/offers/' || offer_slug;
    end if;

    return business_path || '?ended=offer';
  end if;

  if qr.loyalty_program_id is not null then
    select p.id
    into loyalty_id
    from public.loyalty_programs p
    where p.id = qr.loyalty_program_id
      and p.is_active
      and p.closed_at is null;

    if loyalty_id is not null then
      -- The card itself rather than an anchor on the page it used to
      -- sit on. Somebody scanning a card poster was promised stamps,
      -- and /join/<id> is that, full size, with the one button.
      return '/join/' || loyalty_id;
    end if;

    return business_path || '?ended=card';
  end if;

  return business_path;
end;
$function$



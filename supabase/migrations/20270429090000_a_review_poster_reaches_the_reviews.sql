-- A review poster reaches the reviews.
--
-- record_qr_scan had a branch for every target but this one, so a
-- scan fell through to the business page: the picker offered "Leave a
-- review", the sheet printed "Leave us a review", and the customer
-- landed on the menu.
--
-- It goes to /review/<business_id>, which already exists and already
-- does the right things -- records the click against a source, sends
-- them to Google, and falls back to the business page when there is
-- no link. The Google address stays out of here: this function
-- returns a path on our own site, and a review click is worth
-- counting wherever it comes from.
--
-- Restated whole from the live definition rather than patched, so
-- what is in the file is what runs.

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
  stamp_card_id uuid;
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

  business_path := '/businesses/' || qr.business_id;

  if qr.archived_at is not null then
    return business_path || '?ended=poster';
  end if;

  -- Before the rest: a follow poster carries neither of the others, and
  -- the scan is meant to do the thing rather than describe it.
  if qr.follows then
    return '/follow/' || qr.business_id;
  end if;

  -- The same shape: a review poster carries no other target, and the
  -- scan is meant to do the thing rather than describe it.
  if qr.reviews then
    return '/review/' || qr.business_id || '?source=poster';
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
      and (o.expires_at is null or o.expires_at >= current_date);

    if offer_slug is not null
       and offer_status = 'approved'
       and offer_paused is null then
      return '/offers/' || offer_slug;
    end if;

    -- The business's plan lapsed and this offer is over the Free limit.
    -- Says nothing about why: that is between them and us.
    if offer_paused is not null then
      return business_path || '?ended=paused';
    end if;

    -- Pulled back into review, or never through it. Not ended either.
    if offer_status = 'pending' then
      return business_path || '?ended=checking';
    end if;

    -- Expired, rejected or suspended: gone, and not coming back.
    return business_path || '?ended=offer';
  end if;

  -- Deleted: the id went with the offer, the title stayed behind.
  if qr.former_target is not null then
    return business_path || '?ended=offer';
  end if;

  if qr.stamp_card_program_id is not null then
    select p.id
    into stamp_card_id
    from public.stamp_card_programs p
    where p.id = qr.stamp_card_program_id
      and p.is_active
      and p.closed_at is null;

    if stamp_card_id is not null then
      return business_path || '#stamp-card-' || stamp_card_id;
    end if;

    return business_path || '?ended=card';
  end if;

  return business_path;
end;
$function$


;

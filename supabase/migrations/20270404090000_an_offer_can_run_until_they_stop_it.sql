-- An offer need not end on a day.
--
-- expires_at has been not null since the first migration, so every
-- offer had to name a last day even when the shop meant "until I say
-- otherwise" -- a standing discount, a loyalty perk, the thing that is
-- just how the place works. They were picking a date a year out and
-- forgetting it.
--
-- Null now means it runs until they stop it. Everything that asked
-- "has it ended?" has to ask "is there an end, and has it passed?",
-- because `expires_at >= current_date` is null -- not true -- when
-- there is no date, and a null predicate filters the row out.

alter table public.offers
  alter column expires_at drop not null;

comment on column public.offers.expires_at is
  'The last day it can be grabbed. Null runs until the shop stops it; every check must allow for that.';

-- The Free plan counts live offers, and one with no end date is live
-- for as long as it is not paused or drafted.
create or replace function public.enforce_offer_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  other_live_offers integer;
begin
  if new.business_id is null
     or new.approval_status not in ('pending', 'approved')
     or (new.expires_at is not null and new.expires_at < current_date)
     or new.plan_paused_at is not null
     or new.draft_at is not null
     or new.paused_at is not null then
    return new;
  end if;

  -- Already counted before this update, so edits to a live offer are fine.
  if tg_op = 'UPDATE'
     and old.business_id = new.business_id
     and old.approval_status in ('pending', 'approved')
     and (old.expires_at is null or old.expires_at >= current_date)
     and old.plan_paused_at is null
     and old.draft_at is null
     and old.paused_at is null then
    return new;
  end if;

  if public.business_has_pro(new.business_id) then
    return new;
  end if;

  perform 1
  from public.businesses
  where id = new.business_id
  for update;

  select count(*)
  into other_live_offers
  from public.offers
  where business_id = new.business_id
    and id <> new.id
    and approval_status in ('pending', 'approved')
    and (expires_at is null or expires_at >= current_date)
    and plan_paused_at is null
    and draft_at is null
    and paused_at is null;

  if other_live_offers >= 1 then
    raise exception using
      errcode = 'P0004',
      message = 'The Free plan includes 1 live offer. Upgrade to Pro for unlimited offers.';
  end if;

  return new;
end;
$$;

-- And the grab itself: no end date is not an ended offer.
create or replace function public.redeem_offer(requested_offer_id uuid)
returns public.offer_redemptions
language plpgsql
security definer
set search_path = public
as $$
declare
  selected_offer public.offers;
  created public.offer_redemptions;
begin
  if auth.uid() is null then
    raise exception using
      errcode = '42501',
      message = 'Please sign in to claim this offer';
  end if;

  select o.*
  into selected_offer
  from public.offers o
  join public.businesses b on b.id = o.business_id
  where o.id = requested_offer_id
    and o.approval_status = 'approved'
    and (o.expires_at is null or o.expires_at >= current_date)
    and o.plan_paused_at is null
    and o.draft_at is null
    and o.paused_at is null
    and (o.starts_at is null or o.starts_at <= current_date)
    and b.approval_status = 'approved'
  for update;

  if selected_offer.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'This offer is not available';
  end if;

  if selected_offer.max_redemptions is not null
     and selected_offer.redemption_count >= selected_offer.max_redemptions then
    raise exception using
      errcode = 'P0003',
      message = 'This offer has been fully claimed';
  end if;

  -- The days and hours the offer says it runs.
  if not public.offer_available_now(
       selected_offer.available_days,
       selected_offer.available_from,
       selected_offer.available_until
     ) then
    raise exception using
      errcode = 'P0005',
      message = 'This offer is not running right now';
  end if;

  insert into public.offer_redemptions (offer_id, user_id, redeemed_at)
  values (requested_offer_id, auth.uid(), timezone('utc', now()))
  returning * into created;

  update public.offers
  set redemption_count = redemption_count + 1
  where id = requested_offer_id;

  return created;
end;
$$;

revoke all on function public.offer_available_now(smallint[], time, time) from public, anon;
grant execute on function public.offer_available_now(smallint[], time, time) to anon, authenticated;

-- A poster scan points at the offer; the same applies.
create or replace function public.record_qr_scan(
    requested_code text,
    requested_device text default 'other'
)
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  qr public.qr_codes;
  business_path text;
  offer_slug text;
  offer_paused timestamptz;
  offer_status text;
  loyalty_id uuid;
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

  if qr.loyalty_program_id is not null then
    select p.id
    into loyalty_id
    from public.loyalty_programs p
    where p.id = qr.loyalty_program_id
      and p.is_active
      and p.closed_at is null;

    if loyalty_id is not null then
      return business_path || '#loyalty-' || loyalty_id;
    end if;

    return business_path || '?ended=card';
  end if;

  return business_path;
end;
$function$;

-- Your own shop's offer is not yours to claim (M7).
--
-- Signed in as the owner, claiming your own offer and marking it used at
-- /redeem/<code> counted in "people grabbed an offer" and in Billing's
-- "Promotello sent 1 person through your door". That is the figure the
-- "if we sent you nobody, tell me" promise rests on, and one person
-- testing their own page moved it.
--
-- The brief offered two ways: refuse the claim, or exclude members'
-- claims from every count. Refusing, because the other half of the
-- product already does -- add_stamp_to_card() raises "You can't stamp
-- your own card" -- and because a refusal is one rule in one place,
-- where an exclusion is a thing every count, report and export has to
-- remember separately.
--
-- Nothing else in the function changes.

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
       selected_offer.available_until,
       public.location_time_zone(selected_offer.business_id)
     ) then
    raise exception using
      errcode = 'P0005',
      message = 'This offer is not running right now';
  end if;

  -- Not your own shop's offer (M7).
  --
  -- Signed in as the owner, claiming your own offer and marking it used
  -- counted in "people grabbed an offer" and in Billing's "Promotello
  -- sent 1 person through your door" -- which is the number the "if we
  -- sent you nobody, tell me" promise rests on. One person testing
  -- their own page moved it.
  --
  -- Refused rather than filtered out of the counts, because that is
  -- already the rule for the other side of the product:
  -- add_stamp_to_card() says "You can't stamp your own card". Two
  -- halves of one app should not disagree about whether your own
  -- business is a customer, and a refusal is one rule in one place
  -- instead of an exclusion that every count has to remember.
  --
  -- 'member' is the lowest role, so this covers owner, admin and member
  -- alike.
  if public.is_business_member(selected_offer.business_id, 'member') then
    raise exception using
      errcode = '42501',
      message = 'You can''t claim your own business''s offer';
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

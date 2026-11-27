-- An offer can only be grabbed when it is actually running.
--
-- available_days, available_from and available_until said when an
-- offer could be used and were never checked: a "weekdays before
-- 11am" offer could be claimed at midnight on a Sunday, and the
-- customer found out at the counter.
--
-- This checks them at the grab, which is the moment the promise is
-- made. It is deliberately not the moment it is spent: enforcing the
-- window when staff scan is Growth's quiet hours, done by
-- mark_redemption_used() and business_has_growth(), and that stays
-- where it is. Grabbing is about not making a promise we cannot keep;
-- quiet hours are about the till refusing one that was.
--
-- starts_at too (20270331090000): an offer that begins next Monday
-- cannot be claimed today.

create or replace function public.offer_available_now(
  days smallint[],
  starts time without time zone,
  ends time without time zone
)
returns boolean
language sql
stable
set search_path = public
as $$
  -- Null days means every day, and null times mean all day. The
  -- timezone is the shop's: a place in Bristol means Bristol's
  -- Tuesday, not UTC's.
  --
  -- A window whose end is before its start runs through midnight --
  -- a bar's nine till one -- and is open on either side of it.
  -- offer_schedule_open() does not handle that and should; left
  -- alone here because it is Growth's and changing it changes what a
  -- till refuses.
  with at as (select timezone('Europe/London', now()) as london)
  select (days is null or array_length(days, 1) is null
          or extract(dow from london)::smallint = any (days))
     and case
           when starts is null and ends is null then true
           when starts is null then london::time < ends
           when ends is null then london::time >= starts
           when ends > starts then london::time >= starts and london::time < ends
           else london::time >= starts or london::time < ends
         end
  from at;
$$;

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
    and o.expires_at >= current_date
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

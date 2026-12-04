-- A shop's hours are its own hours
--
-- "Europe/London" was typed about a hundred times across the app and the
-- migrations. Every one of them was a place somebody would have to find
-- and understand before Promotello could be anywhere else, and most of
-- them were right by accident rather than on purpose: an admin page and a
-- shop's opening hours are different questions that happened to have the
-- same answer.
--
-- Nothing here changes a single time anybody sees. Every location in
-- Great Britain has Europe/London as its time zone, which is also the
-- default a location gets before its postcode is looked up. This is about
-- which question is being asked:
--
--   the location's time zone   when an offer runs, and when staff are
--                              held to it. A shop in Bristol means
--                              Bristol's Tuesday.
--   Europe/London              us: a cron run, a platform number, an
--                              admin page. Promotello is run from the UK
--                              and its day starts when ours does.
--
-- lib/time-zone.ts is the same split on the other side, and a unit test
-- fails the build if the string appears anywhere under app, lib or
-- components again.

-- A business's own time zone, from its location. Null-safe both ways: a
-- business with no location, or a location saved before its postcode was
-- looked up, is in ours.
create or replace function public.location_time_zone(requested_business_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select nullif(btrim(l.time_zone), '')
      from public.business_locations l
      where l.business_id = requested_business_id
      order by l.created_at
      limit 1
    ),
    'Europe/London'
  );
$$;

grant execute on function public.location_time_zone(uuid) to anon, authenticated;

comment on function public.location_time_zone(uuid) is
  'The time zone a business''s own times are in, from its first location. Europe/London where there is no location or no lookup yet (20270511090000).';

-- The two functions that decide whether an offer is running right now
-- take the time zone to decide it in. The three-argument forms are
-- dropped rather than kept alongside: two functions of the same name, one
-- with a default, is ambiguous at every call site.
drop function if exists public.offer_schedule_open(smallint[], time, time);
drop function if exists public.offer_available_now(smallint[], time, time);

-- Whether a counter schedule is open right now, where the shop is. No
-- schedule = always.
create or replace function public.offer_schedule_open(
  days smallint[],
  starts time,
  ends time,
  in_time_zone text default 'Europe/London'
)
returns boolean
language sql
stable
set search_path = public
as $$
  with at as (select timezone(coalesce(nullif(btrim(in_time_zone), ''), 'Europe/London'), now()) as local)
  select days is null
    or (
      extract(dow from local)::smallint = any (days)
      and local::time >= starts
      and local::time < ends
    )
  from at;
$$;

grant execute on function public.offer_schedule_open(smallint[], time, time, text) to anon, authenticated;

-- Whether an offer's own availability is open right now, where the shop
-- is. Unchanged but for the time zone: null days means every day, null
-- times mean all day, and a window whose end is before its start runs
-- through midnight.
create or replace function public.offer_available_now(
  days smallint[],
  starts time,
  ends time,
  in_time_zone text default 'Europe/London'
)
returns boolean
language sql
stable
set search_path = public
as $$
  with at as (select timezone(coalesce(nullif(btrim(in_time_zone), ''), 'Europe/London'), now()) as local)
  select (days is null or array_length(days, 1) is null
          or extract(dow from local)::smallint = any (days))
     and case
           when starts is null and ends is null then true
           when starts is null then local::time < ends
           when ends is null then local::time >= starts
           when ends > starts then local::time >= starts and local::time < ends
           else local::time >= starts or local::time < ends
         end
  from at;
$$;

revoke all on function public.offer_available_now(smallint[], time, time, text) from public, anon;
grant execute on function public.offer_available_now(smallint[], time, time, text) to anon, authenticated;

-- And the three functions that call them, each passing the shop's own
-- time zone. Otherwise unchanged: these are their latest definitions
-- (20270421090000, 20270303090000 and 20270404090000) with one argument
-- added to one call.

create or replace function public.mark_redemption_used(requested_redemption_id uuid)
returns offer_redemptions
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_redemption public.offer_redemptions;
  redemption_offer public.offers;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication is required';
  end if;

  select o.* into redemption_offer
  from public.offer_redemptions r
  join public.offers o on o.id = r.offer_id
  where r.id = requested_redemption_id;

  -- Only while they are on the plan that sells it.
  if redemption_offer.id is not null
     and public.business_has_growth(redemption_offer.business_id)
     and not public.offer_schedule_open(
       redemption_offer.schedule_days,
       redemption_offer.schedule_start,
       redemption_offer.schedule_end,
       public.location_time_zone(redemption_offer.business_id)
     ) then
    raise exception using
      errcode = 'P0001',
      message = 'This voucher can only be used during the offer''s set days and times';
  end if;

  update public.offer_redemptions as redemption
  set used_at = coalesce(redemption.used_at, now()),
      used_by = coalesce(redemption.used_by, auth.uid())
  from public.offers as offer
  where redemption.id = requested_redemption_id
    and redemption.offer_id = offer.id
    and exists (
      select 1 from public.business_members as member
      where member.business_id = offer.business_id
        and member.user_id = auth.uid()
        and member.role in ('owner', 'admin', 'member')
    )
  returning redemption.* into updated_redemption;

  if updated_redemption.id is null then
    raise exception using errcode = '42501', message = 'Redemption not found or access denied';
  end if;

  return updated_redemption;
end;
$$;

create or replace function public.staff_get_redemption(requested_code text)
returns table(
    redemption_id uuid,
    redemption_code text,
    business_id uuid,
    business_name text,
    offer_title text,
    offer_discount text,
    offer_expires_at date,
    redeemed_at timestamp with time zone,
    used_at timestamp with time zone,
    customer_name text,
    schedule_days smallint[],
    schedule_start time without time zone,
    schedule_end time without time zone,
    schedule_open boolean,
    offer_description text,
    offer_terms text
)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select
    r.id,
    r.redemption_code,
    o.business_id,
    b.name,
    o.title,
    o.discount,
    o.expires_at,
    r.redeemed_at,
    r.used_at,
    nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
    case when public.business_has_growth(o.business_id) then o.schedule_days end,
    case when public.business_has_growth(o.business_id) then o.schedule_start end,
    case when public.business_has_growth(o.business_id) then o.schedule_end end,
    -- Open, when nothing is being enforced.
    not public.business_has_growth(o.business_id)
      or public.offer_schedule_open(
        o.schedule_days,
        o.schedule_start,
        o.schedule_end,
        public.location_time_zone(o.business_id)
      ),
    o.description,
    o.terms
  from public.offer_redemptions r
  join public.offers o on o.id = r.offer_id
  join public.businesses b on b.id = o.business_id
  join auth.users u on u.id = r.user_id
  where r.redemption_code = upper(trim(requested_code))
    and public.is_business_member(o.business_id, 'member');
$function$;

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

  insert into public.offer_redemptions (offer_id, user_id, redeemed_at)
  values (requested_offer_id, auth.uid(), timezone('utc', now()))
  returning * into created;

  update public.offers
  set redemption_count = redemption_count + 1
  where id = requested_offer_id;

  return created;
end;
$$;

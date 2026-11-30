-- "How it's going" (docs/restyle/mockups/69-dashboard-analytics.html).
--
-- Three things the page needs that the database could not answer.

-- 1. The bio source was being thrown away.
--
-- components/page-view-tracker.tsx has read ?ref=bio and sent "bio"
-- since the link-in-bio page was built. record_page_view whitelisted
-- 'qr' and 'share' and turned everything else into 'web', so every
-- Instagram visit has been filed as "Everywhere else" and there is no
-- backfill -- those rows say 'web' and nothing else about them
-- survives. From today they are their own group.
create or replace function public.record_page_view(
  requested_business_id uuid,
  requested_offer_id uuid default null,
  requested_source text default 'web'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only count views of public, approved listings.
  if not exists (
    select 1 from public.businesses
    where id = requested_business_id and approval_status = 'approved'
  ) then
    return;
  end if;

  if requested_offer_id is not null and not exists (
    select 1 from public.offers
    where id = requested_offer_id and business_id = requested_business_id
  ) then
    return;
  end if;

  insert into public.page_views (business_id, offer_id, source)
  values (
    requested_business_id,
    requested_offer_id,
    case
      when requested_source in ('qr', 'share', 'bio') then requested_source
      else 'web'
    end
  );
end;
$$;

-- 2. Taps on the page were not recorded at all.
--
-- "From a look to a visit" has four steps and the second one -- did
-- they press anything -- had nowhere to come from. One row per tap,
-- no person attached: this answers "did anybody press this", not
-- "who pressed it", and nothing here is personal data.
create table if not exists public.page_taps (
    id bigint generated always as identity primary key,
    business_id uuid not null references public.businesses(id) on delete cascade,
    -- What was pressed, in the page's own words: an offer, the
    -- directions, the phone number, a social link.
    what text not null,
    tapped_at timestamptz not null default now()
);

create index if not exists page_taps_business_time on public.page_taps (business_id, tapped_at desc);

alter table public.page_taps enable row level security;

-- Written only through the function below, read only by the business.
create policy page_taps_select_members on public.page_taps
    for select using (public.is_business_member(business_id, 'member'));

create or replace function public.record_page_tap(
  requested_business_id uuid,
  requested_what text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.businesses
    where id = requested_business_id and approval_status = 'approved'
  ) then
    return;
  end if;

  -- A closed list, so a page cannot write whatever it likes into the
  -- business's own numbers.
  if requested_what not in ('offer', 'directions', 'phone', 'social', 'website', 'card') then
    return;
  end if;

  insert into public.page_taps (business_id, what) values (requested_business_id, requested_what);
end;
$$;

grant execute on function public.record_page_tap(uuid, text) to anon, authenticated;

-- 3. The page asks for a period, not a number of days.
--
-- business_analytics(id, days) is kept for Today, which asks for 30.
-- This one takes the range the picker chose and answers for the same
-- length of time before it, so "12 more than last month" is a real
-- comparison rather than a guess.
create or replace function public.business_analytics_range(
  requested_business_id uuid,
  from_day date,
  to_day date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  span interval;
  current_start timestamptz;
  current_end timestamptz;
  previous_start timestamptz;
  result jsonb;
begin
  if not public.is_business_member(requested_business_id, 'member') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  if from_day is null or to_day is null or to_day < from_day then
    raise exception using errcode = '22023', message = 'A from day and a to day are required';
  end if;

  -- The days are the business's own, not UTC's: a Monday that starts
  -- at midnight in London.
  current_start := (from_day::timestamp at time zone 'Europe/London');
  current_end := ((to_day + 1)::timestamp at time zone 'Europe/London');
  span := current_end - current_start;
  previous_start := current_start - span;

  with events as (
    select 'profile_views' as metric, viewed_at as at, source
    from public.page_views
    where business_id = requested_business_id and offer_id is null and viewed_at >= previous_start and viewed_at < current_end

    union all
    select 'offer_views', viewed_at, source
    from public.page_views
    where business_id = requested_business_id and offer_id is not null and viewed_at >= previous_start and viewed_at < current_end

    union all
    select 'taps', tapped_at, null
    from public.page_taps
    where business_id = requested_business_id and tapped_at >= previous_start and tapped_at < current_end

    union all
    select 'claims', r.redeemed_at, null
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id and r.redeemed_at >= previous_start and r.redeemed_at < current_end

    union all
    select 'used', r.used_at, null
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id and r.used_at >= previous_start and r.used_at < current_end

    union all
    select 'loyalty_stamps', e.created_at, null
    from public.loyalty_events e
    join public.loyalty_cards c on c.id = e.card_id
    join public.loyalty_programs p on p.id = c.program_id
    where p.business_id = requested_business_id and e.kind = 'stamp' and e.created_at >= previous_start and e.created_at < current_end

    union all
    select 'rewards', e.created_at, null
    from public.loyalty_events e
    join public.loyalty_cards c on c.id = e.card_id
    join public.loyalty_programs p on p.id = c.program_id
    where p.business_id = requested_business_id and e.kind = 'reward' and e.created_at >= previous_start and e.created_at < current_end

    union all
    select 'review_clicks', created_at, null
    from public.review_link_clicks
    where business_id = requested_business_id and created_at >= previous_start and created_at < current_end
  ),
  totals as (
    select
      metric,
      count(*) filter (where at >= current_start) as current,
      count(*) filter (where at < current_start) as previous
    from events
    group by metric
  ),
  -- Where the visit started. Only views of the business's own page
  -- count here: an offer view arrives the same way and would double
  -- the same visitor.
  sources as (
    select
      case
        when source = 'bio' then 'bio'
        when source = 'qr' then 'posters'
        when source = 'share' then 'share'
        else 'elsewhere'
      end as grouped,
      count(*) as views
    from events
    where metric = 'profile_views' and at >= current_start
    group by 1
  ),
  -- People through the door, by the day of the week they came, in
  -- London. 0 is Sunday, as extract(dow) gives it.
  busiest as (
    select
      extract(dow from (at at time zone 'Europe/London'))::int as dow,
      count(*) as people
    from events
    where metric in ('used', 'loyalty_stamps') and at >= current_start
    group by 1
  )
  select jsonb_build_object(
    'from', from_day,
    'to', to_day,
    'days', (to_day - from_day) + 1,
    'totals', coalesce((select jsonb_object_agg(metric, jsonb_build_object('current', current, 'previous', previous)) from totals), '{}'::jsonb),
    'sources', coalesce((select jsonb_object_agg(grouped, views) from sources), '{}'::jsonb),
    'busiest', coalesce((select jsonb_object_agg(dow, people) from busiest), '{}'::jsonb)
  )
  into result;

  return result;
end;
$$;

grant execute on function public.business_analytics_range(uuid, date, date) to authenticated;

-- The log behind Used and stamped
-- (docs/restyle/mockups/67-dashboard-redemptions.html).
--
-- Three kinds of thing in one list, newest first: an offer used, a
-- stamp given, a reward handed over. Paged on the server, because a
-- busy place does hundreds a week.
--
-- Names are first names, as everywhere else a business sees a
-- customer, and the privacy policy says so. A guest card with no
-- account shows the last four of its code.

create or replace function public.business_scan_log(
  requested_business_id uuid,
  from_day date,
  to_day date,
  what text default 'everything',
  page_size integer default 50,
  page_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  from_at timestamptz;
  to_at timestamptz;
  result jsonb;
begin
  -- The log is the whole team's to read: a member needs to see what
  -- they just scanned. Only what you can do with it is narrower.
  if not public.is_business_member(requested_business_id, 'member') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  page_size := least(greatest(coalesce(page_size, 50), 1), 200);
  page_offset := greatest(coalesce(page_offset, 0), 0);

  from_at := (from_day::timestamp at time zone 'Europe/London');
  to_at := ((to_day + 1)::timestamp at time zone 'Europe/London');

  with everything as (
    -- An offer used.
    select
      'offer'::text as kind,
      r.id::text as row_id,
      r.used_at as at,
      coalesce(
        nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
        'A customer'
      ) as who,
      o.title as what_happened,
      r.taken_back_at,
      nullif(split_part(coalesce(tb.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '') as taken_back_by,
      nullif(split_part(coalesce(sb.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '') as scanned_by
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    left join auth.users u on u.id = r.user_id
    left join auth.users sb on sb.id = r.used_by
    left join auth.users tb on tb.id = r.taken_back_by
    where o.business_id = requested_business_id
      and (r.used_at is not null or r.taken_back_at is not null)
      and coalesce(r.used_at, r.taken_back_at) >= from_at
      and coalesce(r.used_at, r.taken_back_at) < to_at

    union all

    -- A stamp given, or a reward handed over.
    select
      e.kind::text,
      e.id::text,
      e.created_at,
      coalesce(
        nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
        nullif(split_part(coalesce(c.guest_name, ''), ' ', 1), ''),
        'Card ending ' || right(c.card_code, 4)
      ),
      case
        when e.kind = 'reward' then p.reward
        when c.stamps >= p.stamps_required
          then 'Stamp ' || c.stamps || ' of ' || p.stamps_required || '. Reward ready.'
        else 'Stamp ' || c.stamps || ' of ' || p.stamps_required
      end,
      e.taken_back_at,
      nullif(split_part(coalesce(tb.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
      nullif(split_part(coalesce(sb.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '')
    from public.loyalty_events e
    join public.loyalty_cards c on c.id = e.card_id
    join public.loyalty_programs p on p.id = c.program_id
    left join auth.users u on u.id = c.user_id
    left join auth.users sb on sb.id = e.created_by
    left join auth.users tb on tb.id = e.taken_back_by
    where p.business_id = requested_business_id
      and e.kind in ('stamp', 'reward')
      and e.created_at >= from_at
      and e.created_at < to_at
  ),
  shown as (
    select * from everything
    where what = 'everything'
       or (what = 'offers' and kind = 'offer')
       or (what = 'stamps' and kind = 'stamp')
       or (what = 'rewards' and kind = 'reward')
  )
  select jsonb_build_object(
    'total', (select count(*) from shown),
    'counts', jsonb_build_object(
      'offers', (select count(*) from everything where kind = 'offer' and taken_back_at is null),
      'stamps', (select count(*) from everything where kind = 'stamp' and taken_back_at is null),
      'rewards', (select count(*) from everything where kind = 'reward' and taken_back_at is null)
    ),
    'rows', coalesce((
      select jsonb_agg(row)
      from (
        select jsonb_build_object(
          'kind', kind,
          'id', row_id,
          'at', at,
          'who', who,
          'what', what_happened,
          'scanned_by', scanned_by,
          'taken_back_at', taken_back_at,
          'taken_back_by', taken_back_by
        ) as row
        from shown
        order by at desc
        limit page_size offset page_offset
      ) rows
    ), '[]'::jsonb)
  )
  into result;

  return result;
end;
$$;

grant execute on function public.business_scan_log(uuid, date, date, text, integer, integer) to authenticated;

-- Who's scanning, this week. Owners and admins only: it is a note on
-- how the team is working, not something the team reads about itself.
create or replace function public.business_scanners_this_week(
  requested_business_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  since timestamptz;
  result jsonb;
begin
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  -- The week so far, starting Monday in London.
  since := (date_trunc('week', now() at time zone 'Europe/London')) at time zone 'Europe/London';

  with scans as (
    select r.used_by as who
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id
      and r.used_at >= since and r.used_by is not null and r.taken_back_at is null

    union all

    select e.created_by
    from public.loyalty_events e
    join public.loyalty_cards c on c.id = e.card_id
    join public.loyalty_programs p on p.id = c.program_id
    where p.business_id = requested_business_id
      and e.created_at >= since and e.created_by is not null and e.taken_back_at is null
  ),
  counted as (
    select
      nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '') as name,
      count(*) as scans
    from scans s
    join auth.users u on u.id = s.who
    group by 1
    having nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '') is not null
    order by 2 desc
  )
  select coalesce((select jsonb_agg(jsonb_build_object('name', name, 'scans', scans)) from counted), '[]'::jsonb)
  into result;

  return result;
end;
$$;

grant execute on function public.business_scanners_this_week(uuid) to authenticated;

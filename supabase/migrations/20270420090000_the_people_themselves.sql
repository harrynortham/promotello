-- Customers (docs/restyle/mockups/68-dashboard-customers.html).
--
-- The people a business has, by name, with where they have got to on
-- the card and when they were last in.
--
-- What is deliberately not here: followers. The privacy policy says
-- in two places that a business sees "statistics about their
-- followers, such as how many there are, but not who they are", and
-- business_followers has one select policy -- the follower's own. The
-- count tile is a statistic and stays; a list of names would be a
-- promise broken, so the mockup's Followers section is not built.
--
-- And no contact details. A business can already read a guest card's
-- email under RLS, which is consistent with the policy -- the guest
-- gave it to them -- but nothing on this page needs it, so the
-- function has no column for it to leak through.

create or replace function public.business_customers(
  requested_business_id uuid,
  filter text default 'everyone',
  search text default null,
  page_size integer default 25,
  page_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  quiet_before timestamptz;
  result jsonb;
begin
  -- The same bar as the rest of the Customers tab: owners and admins.
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  page_size := least(greatest(coalesce(page_size, 25), 1), 100);
  page_offset := greatest(coalesce(page_offset, 0), 0);

  -- A month without a stamp or a used voucher, counted in London.
  quiet_before := (date_trunc('day', now() at time zone 'Europe/London') - interval '30 days')
                    at time zone 'Europe/London';

  with
  -- Everybody who holds a card with this business, account or guest.
  cards as (
    select
      c.id as card_id,
      c.user_id,
      c.card_code,
      c.stamps,
      p.stamps_required,
      c.created_at as joined_at,
      -- The policy says a business sees a first name. Not a surname,
      -- and not an initial: staff_redemption_customers has taken the
      -- first word since vouchers were built and this matches it.
      coalesce(
        nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
        nullif(split_part(coalesce(c.guest_name, ''), ' ', 1), ''),
        'Card ending ' || right(c.card_code, 4)
      ) as display_name
    from public.loyalty_cards c
    join public.loyalty_programs p on p.id = c.program_id
    left join auth.users u on u.id = c.user_id
    where p.business_id = requested_business_id
      and c.finished_at is null
  ),
  -- The last time each card was stamped.
  stamped as (
    select e.card_id, max(e.created_at) as at
    from public.loyalty_events e
    where e.kind = 'stamp'
    group by e.card_id
  ),
  -- And the last voucher each account holder actually used here.
  used as (
    select r.user_id, max(r.used_at) as at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id and r.used_at is not null
    group by r.user_id
  ),
  people as (
    select
      c.display_name,
      'card'::text as connection,
      c.joined_at,
      c.stamps,
      c.stamps_required,
      greatest(s.at, u.at) as last_visit,
      -- Full, and the reward not yet handed over: taking it resets
      -- the stamps and counts a reward, so a full card is one that
      -- is still waiting.
      (c.stamps >= c.stamps_required) as reward_ready,
      (c.stamps = c.stamps_required - 1) as nearly_there,
      (coalesce(greatest(s.at, u.at), c.joined_at) < quiet_before) as gone_quiet
    from cards c
    left join stamped s on s.card_id = c.card_id
    left join used u on u.user_id = c.user_id
  ),
  shown as (
    select * from people
    where
      case filter
        when 'nearly' then nearly_there
        when 'quiet' then gone_quiet
        when 'card' then true
        else true
      end
      and (
        search is null
        or search = ''
        or display_name ilike '%' || search || '%'
      )
  ),
  counted as (select count(*)::int as total from shown)
  select jsonb_build_object(
    'total', (select total from counted),
    'people', coalesce((
      select jsonb_agg(row)
      from (
        select jsonb_build_object(
          'name', display_name,
          'connection', connection,
          'joined', joined_at,
          'stamps', stamps,
          'stamps_required', stamps_required,
          'last_visit', last_visit,
          'reward_ready', reward_ready,
          'nearly_there', nearly_there,
          'gone_quiet', gone_quiet
        ) as row
        from shown
        -- Reward ready first, then nearly there, then most recently in.
        order by reward_ready desc, nearly_there desc, last_visit desc nulls last, display_name
        limit page_size offset page_offset
      ) rows
    ), '[]'::jsonb)
  )
  into result;

  return result;
end;
$$;

grant execute on function public.business_customers(uuid, text, text, integer, integer) to authenticated;

-- The three tiles. Counts only, which is what a business is allowed
-- to know about its followers.
create or replace function public.business_customer_counts(
  requested_business_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  select jsonb_build_object(
    'on_card', (
      select count(*)
      from public.loyalty_cards c
      join public.loyalty_programs p on p.id = c.program_id
      where p.business_id = requested_business_id and c.finished_at is null
    ),
    'followers', (
      select count(*) from public.business_followers
      where business_id = requested_business_id
    ),
    'nearly_there', (
      select count(*)
      from public.loyalty_cards c
      join public.loyalty_programs p on p.id = c.program_id
      where p.business_id = requested_business_id
        and c.finished_at is null
        and c.stamps = p.stamps_required - 1
    ),
    'gone_quiet', (
      select count(*)
      from public.loyalty_cards c
      join public.loyalty_programs p on p.id = c.program_id
      left join (
        select e.card_id, max(e.created_at) as at
        from public.loyalty_events e where e.kind = 'stamp' group by e.card_id
      ) s on s.card_id = c.id
      where p.business_id = requested_business_id
        and c.finished_at is null
        and coalesce(s.at, c.created_at)
            < (date_trunc('day', now() at time zone 'Europe/London') - interval '30 days')
                at time zone 'Europe/London'
    )
  )
  into result;

  return result;
end;
$$;

grant execute on function public.business_customer_counts(uuid) to authenticated;

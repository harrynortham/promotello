-- The numbers on the stamp card page
-- (docs/restyle/mockups/94-dashboard-stamp-card-home.html).
--
-- One card on offer with its three numbers, and the older cards
-- underneath with how many people are still finishing them. All of
-- it in one call: a business that has run six cards should not cost
-- six round trips.

create or replace function public.business_stamp_cards(
  requested_business_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  week_from timestamptz;
  result jsonb;
begin
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  -- The week so far, starting Monday in London.
  week_from := (date_trunc('week', now() at time zone 'Europe/London')) at time zone 'Europe/London';

  with cards as (
    select
      p.id,
      p.name,
      p.reward,
      p.terms,
      p.stamps_required,
      p.card_colour,
      p.card_header,
      p.card_accent,
      p.stamp_icon,
      p.is_active,
      p.closed_at,
      p.created_at
    from public.stamp_card_programs p
    where p.business_id = requested_business_id
  ),
  numbers as (
    select
      c.id,
      -- Holding it: a card they have not finished. A finished one
      -- is a reward taken, not somebody still collecting.
      (select count(*) from public.stamp_cards s
        where s.program_id = c.id and s.finished_at is null) as holding,
      (select count(*) from public.stamp_card_events e
        join public.stamp_cards s on s.id = e.card_id
        where s.program_id = c.id and e.kind = 'stamp'
          and e.taken_back_at is null and e.created_at >= week_from) as stamps_this_week,
      (select count(*) from public.stamp_card_events e
        join public.stamp_cards s on s.id = e.card_id
        where s.program_id = c.id and e.kind = 'reward'
          and e.taken_back_at is null) as rewards_given
    from cards c
  )
  select jsonb_build_object(
    'cards', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'name', c.name,
          'reward', c.reward,
          'terms', c.terms,
          'stamps_required', c.stamps_required,
          'card_colour', c.card_colour,
          'card_header', c.card_header,
          'card_accent', c.card_accent,
          'stamp_icon', c.stamp_icon,
          'is_active', c.is_active,
          'closed_at', c.closed_at,
          'holding', n.holding,
          'stamps_this_week', n.stamps_this_week,
          'rewards_given', n.rewards_given
        )
        -- The card on offer first, then the ones most recently
        -- stopped: that is the order they are read in.
        order by (c.is_active and c.closed_at is null) desc, c.closed_at desc nulls last, c.created_at desc
      )
      from cards c join numbers n on n.id = c.id
    ), '[]'::jsonb)
  )
  into result;

  return result;
end;
$$;

grant execute on function public.business_stamp_cards(uuid) to authenticated;

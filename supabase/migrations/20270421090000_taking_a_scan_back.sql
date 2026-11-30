-- Used and stamped (docs/restyle/mockups/67-dashboard-redemptions.html).
--
-- The page becomes a record of what happened, so it needs two things
-- the database could not answer: who scanned a voucher, and how to
-- undo a scan that was a mistake.

-- 1. Who scanned it.
--
-- A stamp has carried created_by since loyalty_events was built. A
-- voucher has only ever carried used_at, so "who scanned" was blank
-- for every voucher row and there was no way to fill it. Old rows
-- stay null: nothing about them says who it was, and a guess on a
-- staff member's record is worse than a gap.
alter table public.offer_redemptions
    add column if not exists used_by uuid references auth.users(id) on delete set null;

-- 2. Taking it back.
--
-- Who undid it and when, kept on the row rather than in a separate
-- table: the page shows it struck through in place, and a join for
-- one rare column is a join on every page load.
alter table public.offer_redemptions
    add column if not exists taken_back_at timestamptz,
    add column if not exists taken_back_by uuid references auth.users(id) on delete set null;

alter table public.loyalty_events
    add column if not exists taken_back_at timestamptz,
    add column if not exists taken_back_by uuid references auth.users(id) on delete set null;

-- mark_redemption_used now records the hand that did it.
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
       redemption_offer.schedule_end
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

-- 3. Taking a voucher back.
--
-- Owners and admins only, within seven days, and never once the
-- offer has ended -- putting a voucher back as unused on an offer
-- nobody can use any more leaves the customer holding something
-- that will not work.
create or replace function public.take_back_redemption(requested_redemption_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  the_offer public.offers;
  the_row public.offer_redemptions;
begin
  select r.* into the_row
  from public.offer_redemptions r
  where r.id = requested_redemption_id
  for update;

  if the_row.id is null then
    raise exception using errcode = '42501', message = 'Not found';
  end if;

  select o.* into the_offer from public.offers o where o.id = the_row.offer_id;

  if not public.is_business_member(the_offer.business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Only an owner or an admin can take a scan back';
  end if;

  -- Taken back first: a take-back clears used_at, so asking about
  -- that first tells somebody the voucher "has not been used" when
  -- what happened is that they already took it back.
  if the_row.taken_back_at is not null then
    raise exception using errcode = 'P0001', message = 'That one has already been taken back';
  end if;

  if the_row.used_at is null then
    raise exception using errcode = 'P0001', message = 'That voucher has not been used';
  end if;

  if the_row.used_at < now() - interval '7 days' then
    raise exception using errcode = 'P0001', message = 'A scan can only be taken back within seven days';
  end if;

  -- expires_at is a date, and an offer is good all through the day
  -- it expires on.
  if the_offer.expires_at is not null
     and the_offer.expires_at < (now() at time zone 'Europe/London')::date then
    raise exception using
      errcode = 'P0001',
      message = 'That offer has ended, so the voucher cannot go back to unused';
  end if;

  -- Unused again, and the offer's count corrected with it so the
  -- limit means what it says.
  update public.offer_redemptions
  set used_at = null,
      used_by = null,
      taken_back_at = now(),
      taken_back_by = auth.uid()
  where id = requested_redemption_id;
end;
$$;

grant execute on function public.take_back_redemption(uuid) to authenticated;

-- 4. Taking a stamp back.
--
-- Refused where it would cross a reward: a card whose reward has
-- been handed over cannot lose the stamp that earned it, and
-- automation_sends has a row per card per cycle, so winding a card
-- back over that line would let "reward ready" go out twice.
create or replace function public.take_back_stamp(requested_event_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  the_event public.loyalty_events;
  the_card public.loyalty_cards;
  the_program public.loyalty_programs;
begin
  select e.* into the_event from public.loyalty_events e where e.id = requested_event_id;

  if the_event.id is null then
    raise exception using errcode = '42501', message = 'Not found';
  end if;

  select c.* into the_card from public.loyalty_cards c where c.id = the_event.card_id for update;
  select p.* into the_program from public.loyalty_programs p where p.id = the_card.program_id;

  if not public.is_business_member(the_program.business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Only an owner or an admin can take a scan back';
  end if;

  if the_event.kind <> 'stamp' then
    raise exception using
      errcode = 'P0001',
      message = 'A reward that has been handed over cannot be taken back';
  end if;

  if the_event.taken_back_at is not null then
    raise exception using errcode = 'P0001', message = 'That one has already been taken back';
  end if;

  if the_event.created_at < now() - interval '7 days' then
    raise exception using errcode = 'P0001', message = 'A scan can only be taken back within seven days';
  end if;

  if the_card.stamps <= 0 then
    raise exception using errcode = 'P0001', message = 'There is no stamp on that card to take back';
  end if;

  -- The reward for this round has already gone out, so the stamps
  -- that earned it are spent.
  if exists (
    select 1 from public.loyalty_events r
    where r.card_id = the_card.id
      and r.kind = 'reward'
      and r.created_at > the_event.created_at
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'The reward on that card has already been handed over';
  end if;

  update public.loyalty_events
  set taken_back_at = now(), taken_back_by = auth.uid()
  where id = requested_event_id;

  update public.loyalty_cards
  set stamps = greatest(stamps - 1, 0)
  where id = the_card.id;
end;
$$;

grant execute on function public.take_back_stamp(bigint) to authenticated;

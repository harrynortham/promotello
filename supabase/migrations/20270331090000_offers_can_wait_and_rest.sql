-- An offer can be waiting to start, resting, or not finished yet.
--
-- The offers list is three states short of what a shop needs
-- (docs/restyle/mockups/66-dashboard-offers-list.html): one to put up
-- next Monday, one taken down for a fortnight, and one half-written.
--
-- Three columns rather than three more approval_status values.
-- approval_status is guarded by offers_prevent_unauthorized_approval,
-- which lets only review_offer() change it; a draft the owner can
-- finish themselves has nothing to do with whether we have read it.
--
-- paused_at is the owner's and plan_paused_at is ours. They are
-- separate so that un-pausing cannot quietly undo a downgrade: a Free
-- business that pauses and resumes an offer should still be subject
-- to its plan.

alter table public.offers
  add column if not exists starts_at date,
  add column if not exists draft_at timestamptz,
  add column if not exists paused_at timestamptz;

comment on column public.offers.starts_at is
  'The day it goes live. Null means as soon as it is approved.';
comment on column public.offers.draft_at is
  'When it was saved unfinished. Null means it is finished and in the queue.';
comment on column public.offers.paused_at is
  'When the owner paused it. Ours is plan_paused_at, and the two are independent.';

-- A draft or a paused offer is not live, so it does not use up the
-- Free plan's one. Without this, saving a draft would lock a Free
-- business out of publishing anything.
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
     or new.expires_at < current_date
     or new.plan_paused_at is not null
     or new.draft_at is not null
     or new.paused_at is not null then
    return new;
  end if;

  -- Already counted before this update, so edits to a live offer are fine.
  if tg_op = 'UPDATE'
     and old.business_id = new.business_id
     and old.approval_status in ('pending', 'approved')
     and old.expires_at >= current_date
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
    and expires_at >= current_date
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

-- The same three states, where it matters most: a draft nobody has
-- finished, an offer the owner has paused and one that starts next
-- week must not be claimable today.
drop policy if exists offers_public_select_approved on public.offers;

create policy offers_public_select_approved on public.offers
for select
using (
  approval_status = 'approved'
  and expires_at >= current_date
  and plan_paused_at is null
  and draft_at is null
  and paused_at is null
  and (starts_at is null or starts_at <= current_date)
  and exists (
    select 1
    from public.businesses business
    where business.id = offers.business_id
      and business.approval_status = 'approved'
  )
);

-- An offer cannot start after it ends.
alter table public.offers
  drop constraint if exists offers_starts_before_expiry;

alter table public.offers
  add constraint offers_starts_before_expiry
  check (starts_at is null or starts_at <= expires_at);

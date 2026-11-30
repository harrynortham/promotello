-- A finished page goes live, whoever built it.
--
-- 20270113090000 and 20270123090000 both freed a page from the queue
-- the moment it was finished, and both asked the same question first:
-- is this one of ours? A page we wrote and they claimed published
-- itself. A shop that signed itself up at /business/setup/new typed
-- the same description, the same address and the same hours, reached
-- the same bar -- and waited for a human.
--
-- Backwards, and measurably so: at the time of writing, one shop had
-- been finished and waiting 4.8 days. Twenty more had gone through by
-- hand. Self-serve is the model, and a queue in front of it is the
-- dead day docs/LAUNCH-FUNNEL.md exists to remove, left in place for
-- exactly the people who did the most work themselves.
--
-- So the condition goes. The bar does not: description, address and
-- hours, the same three everywhere, and still nothing published from
-- a closed shop.
--
-- We still look -- afterwards. review_requested_at keeps meaning "this
-- page asked to be seen", which is now the moment it went live, and
-- checked_at below says whether anybody has been over it since.
-- Nothing is blocked while it is null. review_business() is untouched,
-- so anything we do not agree with can still be suspended or pulled.

alter table public.businesses
  add column if not exists checked_at timestamptz;

alter table public.businesses
  add column if not exists checked_by uuid references auth.users (id) on delete set null;

comment on column public.businesses.checked_at is
  'When a platform admin last read this page. Null means it went live without anybody looking yet, which is the admin queue. It never blocks publication.';

create index if not exists businesses_unchecked_idx
  on public.businesses (review_requested_at)
  where checked_at is null;

create or replace function public.queue_business_if_ready(requested_business_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Reaching the bar is the asking. Set once and never unset: a shop
  -- that deletes its only address afterwards has still asked, and
  -- clearing the stamp would lose how long it has been there.
  update public.businesses b
  set review_requested_at = timezone('utc', now())
  where b.id = requested_business_id
    and b.approval_status = 'pending'
    and b.review_requested_at is null
    and b.closed_at is null
    and coalesce(btrim(b.description), '') <> ''
    and exists (select 1 from public.business_locations l where l.business_id = b.id)
    and exists (select 1 from public.business_hours h where h.business_id = b.id);

  -- And reaching it is also the publishing. No "is this one of ours"
  -- any more -- that is the whole change.
  --
  -- One exception stays, and it is not the old one turned around: a
  -- preview nobody has claimed. That is a page we wrote about a shop
  -- that has not signed up, and the old "ours" condition was keeping
  -- it private as a side effect. Publishing one would put a business
  -- on the street that never asked to be there. A claimed preview, or
  -- no preview at all, goes live.
  update public.businesses b
  set approval_status = 'approved',
      updated_at = timezone('utc', now())
  where b.id = requested_business_id
    and b.approval_status = 'pending'
    and b.review_requested_at is not null
    and b.closed_at is null
    and coalesce(btrim(b.description), '') <> ''
    and exists (select 1 from public.business_locations l where l.business_id = b.id)
    and exists (select 1 from public.business_hours h where h.business_id = b.id)
    and not exists (
      select 1
      from public.business_previews p
      where p.business_id = b.id
        and p.claimed_at is null
    );
end;
$$;

revoke all on function public.queue_business_if_ready(uuid) from public, anon, authenticated;

-- The ones already finished and waiting, which is what the rule above
-- would have done for them. Jinzu, and anybody behind it.
--
-- 'rejected' and 'suspended' are left alone: those are decisions
-- somebody made, not a queue.
update public.businesses b
set approval_status = 'approved',
    updated_at = timezone('utc', now())
where b.approval_status = 'pending'
  and b.review_requested_at is not null
  and b.closed_at is null
  and coalesce(btrim(b.description), '') <> ''
  and exists (select 1 from public.business_locations l where l.business_id = b.id)
  and exists (select 1 from public.business_hours h where h.business_id = b.id)
  and not exists (
    select 1
    from public.business_previews p
    where p.business_id = b.id
      and p.claimed_at is null
  );

-- ---------------------------------------------------------------------------
-- The guard asks the same question, so it has to stop asking too
-- ---------------------------------------------------------------------------
--
-- prevent_unauthorized_business_approval() carries its own copy of
-- "is this one of ours": its pending -> approved exception requires a
-- claimed preview. Dropping the condition from the function above and
-- not from here publishes nothing -- the update is refused, and the
-- write that triggered it goes down with it, so saving opening hours
-- fails with "Only platform administrators can change business
-- approval status". That is what happens without this half, and it is
-- the reason this migration was rehearsed rather than reasoned about.
--
-- Everything else stands. Only an admin may set any other status, the
-- way back from a claim is unchanged, and the exception still demands
-- that the page asked (review_requested_at) and that the actor is
-- either our own server, an admin of the business, or a platform
-- admin. What goes is the requirement that we wrote it.

create or replace function public.prevent_unauthorized_business_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.approval_status is distinct from new.approval_status
     and not public.is_platform_admin()
     and not (
       old.approval_status = 'pending'
       and new.approval_status = 'approved'
       and new.review_requested_at is not null
       and (auth.uid() is null or public.is_business_member(new.id, 'admin'))
       -- The same two the guard has always checked here. The function
       -- that does the publishing checks all three; this is a floor
       -- under it, not a second opinion.
       and coalesce(btrim(new.description), '') <> ''
       and exists (select 1 from public.business_locations l where l.business_id = new.id)
       -- A page we wrote that nobody has claimed stays private, the
       -- same exception the function above keeps.
       and not exists (
         select 1
         from public.business_previews p
         where p.business_id = new.id
           and p.claimed_at is null
       )
     )
     -- A claim being undone, which is the same journey backwards.
     -- Untouched.
     and not (
       old.approval_status = 'approved'
       and new.approval_status = 'pending'
       and (auth.uid() is null or public.is_platform_admin())
       and exists (
         select 1
         from public.business_previews p
         where p.business_id = new.id
           and p.claimed_at is null
       )
     ) then
    raise exception using
      errcode = '42501',
      message = 'Only platform administrators can change business approval status';
  end if;

  return new;
end;
$$;

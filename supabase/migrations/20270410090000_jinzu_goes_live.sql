-- Jinzu goes live.
--
-- One shop, named here because it is the only one the rule in
-- 20270409090000 cannot reach. It asked on 25 November and was still
-- waiting 4.8 days later, which is what started that change -- but it
-- has no opening hours, so it does not meet the bar the new rule
-- publishes against, and the backfill in that migration steps over
-- it.
--
-- Approved on the owner's instruction, as the admin screen would do
-- it. Its page goes up without opening times until the shop adds
-- them; nothing here invents any.
--
-- Scoped by name and by state: already approved, closed, rejected or
-- suspended, and this does nothing. It is written to be safe to run
-- twice and safe to run on a database that has never heard of Jinzu,
-- which is every local copy.

update public.businesses b
set approval_status = 'approved',
    updated_at = timezone('utc', now())
where b.name = 'Jinzu'
  and b.approval_status = 'pending'
  and b.closed_at is null
  and b.review_requested_at is not null;

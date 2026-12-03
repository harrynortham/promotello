-- A page we wrote that nobody has claimed stays private.
--
-- 20270503090000 made finishing a page publish it, whoever built it,
-- and took out the test for whose page it was. That went one step too
-- far: a preview we wrote and sent to a business, which they have not
-- claimed, has a description, a location and hours the moment we
-- write it -- so it would publish itself before anybody had agreed to
-- it being there.
--
-- prevent_unauthorized_business_approval() already refuses that, and
-- has all along, which is how this was found: seeding hours on an
-- unclaimed preview raised "Only platform administrators..." rather
-- than quietly leaving it pending. An update that cannot succeed
-- should not be attempted.
--
-- So the one exception comes back, and only that one. Everything
-- else is as 20270503090000 left it: a business that signs up on its
-- own publishes when it finishes, with no wait for us.
create or replace function public.queue_business_if_ready(requested_business_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.businesses b
  set review_requested_at = coalesce(b.review_requested_at, timezone('utc', now())),
      approval_status = 'approved',
      updated_at = timezone('utc', now())
  where b.id = requested_business_id
    and b.approval_status = 'pending'
    and b.closed_at is null
    and coalesce(btrim(b.description), '') <> ''
    and exists (select 1 from public.business_locations l where l.business_id = b.id)
    and exists (select 1 from public.business_hours h where h.business_id = b.id)
    -- Ours, and nobody has claimed it. It is not theirs to be live
    -- yet, and the guard below would refuse this anyway.
    and not exists (
      select 1
      from public.business_previews p
      where p.business_id = b.id
        and p.claimed_at is null
    );

  -- One of ours that was not finished when they claimed it still
  -- needs its review_requested_at stamped, so the queue knows how
  -- long it has been waiting even where the row above did nothing.
  update public.businesses b
  set review_requested_at = timezone('utc', now())
  where b.id = requested_business_id
    and b.approval_status = 'pending'
    and b.review_requested_at is null
    and b.closed_at is null
    and coalesce(btrim(b.description), '') <> ''
    and exists (select 1 from public.business_locations l where l.business_id = b.id)
    and exists (select 1 from public.business_hours h where h.business_id = b.id);
end;
$$;

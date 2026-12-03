-- A page goes up when it is finished, not when we have read it.
--
-- queue_business_if_ready() stamped review_requested_at on any page
-- that had the three -- a description, a location and hours -- and
-- then approved only the ones we had written ourselves. A business
-- that signed up on its own sat pending until somebody here looked,
-- which on a quiet day is a day. The whole argument of the setup flow
-- is "your page is live", and for most of the people walking through
-- it that was not true.
--
-- So the two halves become one: finishing the page publishes it,
-- whoever built it. review_requested_at still records the moment it
-- asked, because checked_at is what says anybody has read it, and the
-- admin queue already works that way -- it lists approved and pending
-- together where checked_at is null, under "nobody here has read it
-- yet". Reading moves from a gate in front of the page to a look
-- after it, which is what that tab was already for.
--
-- Nothing else changes. The three are still the bar, a closed page
-- still cannot go up, and a page that has been rejected or suspended
-- is not reopened by filling a field in: the update still only takes
-- rows that are pending.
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
    and exists (select 1 from public.business_hours h where h.business_id = b.id);
end;
$$;

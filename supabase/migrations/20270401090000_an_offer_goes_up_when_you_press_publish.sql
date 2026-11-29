-- An offer goes up when the shop presses publish.
--
-- It used to wait for us. That is the wrong way round for the thing
-- the whole product is pitched on -- an offer for a quiet Tuesday
-- does not wait for a review -- and the risk it was guarding is not
-- really here: the business has already been approved, which is where
-- the restricted trades and the impersonation are caught.
--
-- Business approval is untouched. So is suspension: review_offer()
-- still exists, so an offer can still be pulled, and 'rejected' and
-- 'suspended' remain as states even though nothing new enters the
-- first of them.
--
-- What replaces the queue is a notice. An edit to a live offer used
-- to knock it back to 'pending', which took it off the page while it
-- waited. Now it stays up and we are told, which keeps the eyes on it
-- without ever closing the shop's offer.

-- The trigger that sent an edited offer back for review. The same
-- fields still matter -- a mild offer rewritten into something else
-- is the thing worth seeing -- so the check stays and only its
-- consequence changes: it records that the offer changed rather than
-- un-publishing it.
create or replace function public.require_review_of_edited_offer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.approval_status = 'approved'
     and new.approval_status = 'approved'
     and (
       new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.discount is distinct from old.discount
       or new.terms is distinct from old.terms
       or new.kind is distinct from old.kind
       or new.kind_value is distinct from old.kind_value
       or new.kind_quantity is distinct from old.kind_quantity
       or new.kind_item is distinct from old.kind_item
     )
     and not public.is_platform_admin() then
    -- Live throughout. The row says when it last changed materially,
    -- and lib/business-review-emails.ts sends the notice.
    new.materially_edited_at := timezone('utc', now());
  end if;

  return new;
end;
$$;

alter table public.offers
  add column if not exists materially_edited_at timestamptz;

comment on column public.offers.materially_edited_at is
  'When the shop last changed an offer''s wording, discount or terms while it was live. A notice, not a block: the offer stays up (20270401090000).';

-- Anything still sitting in the queue goes up. Nothing was ever
-- rejected by this path that is not already marked rejected.
update public.offers
set approval_status = 'approved'
where approval_status = 'pending';

-- The insert policy required approval_status = 'pending', so the
-- database itself refused an offer that was already live. That was
-- the real gate; the form only agreed with it.
--
-- It still pins the status rather than leaving it open: a business
-- may create a live offer or a draft, and nothing else. Suspending
-- and rejecting stay with review_offer().
drop policy if exists offers_insert_admins on public.offers;

create policy offers_insert_admins on public.offers
for insert
with check (
  business_id is not null
  and public.is_business_member(business_id, 'admin')
  and created_by = auth.uid()
  and approval_status = 'approved'
);

-- "Free pastry" and "Free pastry with any hot drink" are different
-- deals, and only one of them asks the customer to buy something.
--
-- require_review_of_edited_offer() lists the columns that change what
-- an offer promises, so that a live offer rewritten into something
-- else is flagged for a person (20270401090000). kind_condition
-- arrived two days later (20270403090000) and was never added to that
-- list, so a shop could turn a free pastry into a free pastry with a
-- purchase and nothing would say so.
--
-- Same shape as before: a notice, not a block. The offer stays up.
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
       or new.kind_condition is distinct from old.kind_condition
     )
     and not public.is_platform_admin() then
    new.materially_edited_at := timezone('utc', now());
  end if;

  return new;
end;
$$;

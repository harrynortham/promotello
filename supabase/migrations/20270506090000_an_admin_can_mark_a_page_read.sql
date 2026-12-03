-- Marking a page as read, for the admin who read it.
--
-- markBusinessChecked() wrote straight to public.businesses, where
-- businesses_update_admins is
--
--   using (public.is_business_member(business_id, 'admin'))
--
-- A platform admin is not a member of a place they do not own, so the
-- update matched no rows. Postgres does not call that an error and
-- nor does PostgREST, so the action returned { error: null } having
-- done nothing: "Mark as read" on /admin/review reported success and
-- the page stayed on the list.
--
-- Every other admin write that crosses a business they do not own
-- goes through a function like this one -- review_business(),
-- review_offer(), mark_business_edits_seen(). This is the one that
-- was missing, and it is written the same way: the check is inside
-- the function rather than the policy being widened, so an admin
-- gains exactly this one write and nothing else.

create or replace function public.mark_business_checked(requested_business_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  marked integer;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  update public.businesses
  set checked_at = timezone('utc', now()),
      checked_by = auth.uid()
  where id = requested_business_id
    and checked_at is null;

  get diagnostics marked = row_count;

  -- False where there was nothing to mark, so a caller can tell "done"
  -- from "somebody else got there first" rather than guessing.
  return marked > 0;
end;
$$;

revoke all on function public.mark_business_checked(uuid) from public, anon;
grant execute on function public.mark_business_checked(uuid) to authenticated;

comment on function public.mark_business_checked(uuid) is
  'Marks a business as read by the platform admin calling it. Needed because businesses_update_admins is membership-only, so a direct update matched no rows and failed silently (20270506090000).';

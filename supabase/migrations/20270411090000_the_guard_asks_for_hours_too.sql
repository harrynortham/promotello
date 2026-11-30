-- The guard asks for hours too.
--
-- 20270409090000 dropped "is this a page we wrote?" from both the
-- function that publishes and the trigger that guards the column.
-- The guard's exception was always two things where the function
-- wants three -- description and an address, no hours -- and the
-- comment explaining why said so plainly: hours are the one a preview
-- form never collects, and not what decides whether a page we wrote
-- is fit to be seen.
--
-- That reasoning was about pages we wrote. It stopped applying the
-- moment the exception covered everybody. businesses_update_admins
-- lets an admin of a business write any approval_status on their own
-- row, and the trigger is the only thing in the way, so a page with a
-- description and an address and no opening hours could be set live
-- by hand -- past a bar the function itself would not have let it
-- through.
--
-- So the two say the same thing now, with one exception kept on
-- purpose: a page we wrote and they claimed still publishes without
-- opening hours, because the preview form never collects any and
-- 20270128090000 means the claim to be the moment it goes live.
-- Writing the column by hand can now only reach the state the trigger
-- would have reached on its own, which makes the write worth nothing
-- rather than worth guarding.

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
       and coalesce(btrim(new.description), '') <> ''
       and exists (select 1 from public.business_locations l where l.business_id = new.id)
       -- Hours, unless this is a page we wrote and they claimed. The
       -- preview form never asks us for opening times, and
       -- 20270128090000 is deliberate that a claim publishes without
       -- them -- so demanding them here would refuse the one path
       -- that is supposed to go live on the claim itself. For
       -- everybody else they are the third of the three.
       and (
         exists (
           select 1
           from public.business_previews p
           where p.business_id = new.id
             and p.claimed_at is not null
         )
         or exists (select 1 from public.business_hours h where h.business_id = new.id)
       )
       -- And a page we wrote that nobody has claimed stays private.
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

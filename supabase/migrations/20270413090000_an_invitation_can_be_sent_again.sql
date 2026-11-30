-- An invitation can be sent again.
--
-- An invite lasts seven days and then sits there, dead: the row
-- stays, accept_business_invitation() refuses it, and the only way
-- to get somebody in was to invite them again from scratch -- which
-- the unique index on an active invitation refuses while the dead
-- one is still there. So the honest answer to "it expired" was to
-- cancel it and start again, two presses for one idea.
--
-- This is the one press. It issues a fresh token, puts the clock
-- back to seven days, and records who asked, so a link in an old
-- email stops working the moment a new one is sent -- which is what
-- somebody expects of "send again", and is also why the token has to
-- change rather than the date alone.
--
-- Owner only, like the three functions beside it. A manager cannot
-- reach the team page at all today (page.tsx redirects anything but
-- an owner), so letting one re-send would be widening what a role
-- can do, which this change is not for.
--
-- The rate limit is the same one create_business_invitation() uses:
-- ten in an hour, counted by the person asking. It lives here rather
-- than in the page, because a limit a page enforces is a limit a
-- script ignores.

create or replace function public.resend_business_invitation(
  requested_invitation_id uuid
)
returns public.business_invitations
language plpgsql
security definer
set search_path = public
as $$
declare
  invitation public.business_invitations;
  recent_invitation_count integer;
begin
  if auth.uid() is null then
    raise exception using
      errcode = '42501',
      message = 'Authentication is required';
  end if;

  select * into invitation
  from public.business_invitations
  where id = requested_invitation_id;

  if invitation.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'That invitation no longer exists';
  end if;

  if not public.is_business_member(invitation.business_id, 'owner') then
    raise exception using
      errcode = '42501',
      message = 'Only business owners can invite team members';
  end if;

  -- Already in. Sending again would issue a link that lets somebody
  -- accept an invitation they have accepted, which is a second
  -- membership row waiting to happen.
  if invitation.accepted_at is not null then
    raise exception using
      errcode = 'P0001',
      message = 'That invitation has already been accepted';
  end if;

  -- The same ten an hour, counted the same way.
  select count(*)
  into recent_invitation_count
  from public.business_invitations
  where business_id = invitation.business_id
    and invited_by = auth.uid()
    and created_at > timezone('utc', now()) - interval '1 hour';

  if recent_invitation_count >= 10 then
    raise exception using
      errcode = 'P0001',
      message = 'Invitation limit reached. Try again later';
  end if;

  update public.business_invitations
  set invitation_token = replace(gen_random_uuid()::text, '-', ''),
      expires_at = timezone('utc', now()) + interval '7 days',
      invited_by = auth.uid(),
      -- Counted by the rate limit above, so sending again is not a
      -- way around it.
      created_at = timezone('utc', now())
  where id = requested_invitation_id
  returning * into invitation;

  return invitation;
end;
$$;

revoke all on function public.resend_business_invitation(uuid) from public, anon;
grant execute on function public.resend_business_invitation(uuid) to authenticated;

comment on function public.resend_business_invitation(uuid) is
  'Issues a fresh token and another seven days for an invitation that has not been accepted. Owner only, and inside the same ten-an-hour limit as creating one.';

-- Whether a handle can be had, asked before pressing anything (M6).
--
-- The rules all existed and all lived in set_business_handle(), which
-- runs on save. So the only way to learn that a handle was taken was to
-- finish typing, press Carry on, and read whatever came back -- and
-- what came back was a Postgres message passed straight through.
--
-- The one piece of feedback on the screen was "It's yours", shown only
-- for the handle we had already made. Anything a business typed got
-- nothing at all until it pressed the button.
--
-- This answers the same question the same way, for a handle that has
-- not been saved yet. One rule in one place: it calls the same
-- handle_is_reserved() and handle_needs_review() and reads the same
-- business_handles, so the typing check and the save cannot disagree.
--
-- security definer because business_handles is not readable row by row
-- by a business that does not own the row -- which is most of them, and
-- all the interesting ones. It gives away nothing a visit to
-- /@<handle> would not: whether a name is in use.

create or replace function public.handle_available(
  requested_business_id uuid,
  candidate text
)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  wanted text := lower(btrim(coalesce(candidate, '')));
  holder uuid;
begin
  -- The same gate as confirm_business_handle(): whoever may set the
  -- handle may ask about it. It takes the business id because "is this
  -- one free?" has a different answer for the business that already
  -- holds it.
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Only an owner or admin can change the handle';
  end if;

  if wanted = '' then
    return 'empty';
  end if;

  -- The same shape rule as set_business_handle(), in the same words,
  -- because the two have to agree.
  if wanted !~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' then
    return 'shape';
  end if;

  if wanted ~ '--' or wanted !~ '[a-z]' then
    return 'shape';
  end if;

  if public.handle_is_reserved(wanted) then
    return 'reserved';
  end if;

  if public.handle_needs_review(wanted) then
    return 'review';
  end if;

  select business_id into holder from public.business_handles where handle = wanted;

  -- Theirs already, including one they held earlier and changed away
  -- from: handle history keeps those working, so taking it back is
  -- always allowed. set_business_handle() says the same -- it only
  -- refuses a holder that is somebody else.
  if holder is not null and holder <> requested_business_id then
    return 'taken';
  end if;

  return 'free';
end;
$$;

revoke all on function public.handle_available(uuid, text) from public, anon;
grant execute on function public.handle_available(uuid, text) to authenticated;

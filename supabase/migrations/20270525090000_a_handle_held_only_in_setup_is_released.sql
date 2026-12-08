-- A handle held only during setup is released when it changes (M6).
--
-- Every handle a business changes away from was kept for good, with
-- is_current = false, so the old one redirects to the new page. That is
-- the right rule for a business whose page people have seen: a link in
-- an Instagram bio should not break because they tidied up their name.
--
-- It is the wrong rule for setup, which is where nearly every handle
-- change happens. A pending business has no public page -- record_qr_scan()
-- returns null for one and its page does not answer -- so a handle it
-- held for ten minutes was never reachable by anybody, and keeping it
-- only squats the name. The QA run left @oddsockcoffee redirecting to a
-- test business, which is the whole of this bug.
--
-- Nothing else changes: the shape rules, the reserved list, the
-- well-known-names check and the taken check are as they were.

create or replace function public.set_business_handle(
  requested_business_id uuid,
  requested_handle text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  wanted text := lower(btrim(coalesce(requested_handle, '')));
  owner_of_wanted uuid;
begin
  if not public.is_business_member(requested_business_id, 'admin')
     and not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Only an owner or admin can change the handle';
  end if;

  if wanted !~ '^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])$' then
    raise exception using errcode = '22023',
      message = 'A handle is 3 to 30 characters: letters, numbers and hyphens, starting and ending with a letter or number.';
  end if;

  -- Two hyphens together, and anything with no letters in it at all.
  if wanted like '%--%' or wanted !~ '[a-z]' then
    raise exception using errcode = '22023',
      message = 'A handle needs letters in it, and no double hyphens.';
  end if;

  if public.handle_is_reserved(wanted) then
    raise exception using errcode = '22023', message = 'That handle is reserved.';
  end if;

  if public.handle_needs_review(wanted) then
    raise exception using errcode = '22023',
      message = 'That name belongs to a well-known business. Get in touch and we will check it is yours.';
  end if;

  select business_id into owner_of_wanted from public.business_handles where handle = wanted;

  if owner_of_wanted is not null and owner_of_wanted <> requested_business_id then
    raise exception using errcode = '23505', message = 'That handle is taken.';
  end if;

  -- A handle a business changes away from keeps working for good, so
  -- that a link already in somebody's bio or on a sheet of paper does
  -- not break. That is right for a business with a page people have
  -- seen -- and wrong for one still in setup, which is where most
  -- handle changes happen and where nobody has seen anything.
  --
  -- A pending business has no public page at all: record_qr_scan()
  -- returns null for one, and its page does not answer. So a handle it
  -- held for ten minutes during setup was never reachable by anybody,
  -- and holding it forever only squats a name. The QA run left
  -- @oddsockcoffee pointing at a test business for exactly that
  -- reason (M6).
  --
  -- pending, not "not approved": rejected and suspended both mean a
  -- page that has been looked at, and suspended means one that was
  -- live. Only a business that has never been through review releases
  -- what it changes away from.
  if (
    select approval_status = 'pending'
    from public.businesses
    where id = requested_business_id
  ) then
    delete from public.business_handles
    where business_id = requested_business_id and is_current and handle <> wanted;
  else
    update public.business_handles
    set is_current = false
    where business_id = requested_business_id and is_current and handle <> wanted;
  end if;

  insert into public.business_handles (handle, business_id, is_current)
  values (wanted, requested_business_id, true)
  on conflict (handle) do update set is_current = true;

  return wanted;
end;
$$;

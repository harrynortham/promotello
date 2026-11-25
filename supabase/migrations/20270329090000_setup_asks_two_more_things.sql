-- Two more things the setup flow asks for.
--
-- A handle and a colour both already have an answer before anybody is
-- asked: the handle is made from the business name by a trigger, and
-- a null accent means lime. That is right for a page nobody has
-- touched and useless to a setup step, which has to know the
-- difference between "the default is fine" and "nobody has been
-- asked".
--
-- So: a column that records being asked. The colour needs no column --
-- the step stores the hex it was given, including lime, and null goes
-- back to meaning what it says, which is that this has not come up.

alter table public.businesses
  add column if not exists handle_chosen_at timestamptz;

comment on column public.businesses.handle_chosen_at is
  'When the business confirmed or changed its handle in setup. Null means the one the trigger made has never been looked at.';

-- Set by the handle step, which is the only thing that should.
create or replace function public.confirm_business_handle(
  requested_business_id uuid,
  requested_handle text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  current_handle text;
  chosen text;
begin
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Only an owner or admin can change the handle';
  end if;

  select handle into current_handle
  from public.business_handles
  where business_id = requested_business_id and is_current;

  -- Keeping the one we made is a choice, and the only way to record it
  -- is to notice they were asked. Changing it goes through
  -- set_business_handle(), which is where every rule about reserved
  -- names and collisions already lives.
  chosen := case
    when btrim(coalesce(requested_handle, '')) = ''
      or lower(btrim(requested_handle)) = current_handle
    then current_handle
    else public.set_business_handle(requested_business_id, requested_handle)
  end;

  update public.businesses
  set handle_chosen_at = timezone('utc', now())
  where id = requested_business_id;

  return chosen;
end;
$$;

revoke all on function public.confirm_business_handle(uuid, text) from public, anon;
grant execute on function public.confirm_business_handle(uuid, text) to authenticated;

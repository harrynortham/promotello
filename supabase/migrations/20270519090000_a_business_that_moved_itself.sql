-- When a business's own edit moves it, say so.
--
-- docs/UK-WIDE-SORTING.md, added after step 6.
--
-- Sorting a name is already written down (20270515090000): somebody
-- pressed a button and the log says who. A business moving itself is
-- the other half and was invisible -- it retypes its town, the filing
-- follows, and a shop leaves one listing for another with nothing
-- anywhere to say it happened. The town it left is where somebody
-- would look.
--
-- Only the business's own edit is logged here. A re-file is the admin
-- sorting a name, which has its own three lines in the log, so the
-- refiling flag is what tells them apart (20270508090000).

alter table public.audit_logs drop constraint if exists audit_logs_action_check;

alter table public.audit_logs
  add constraint audit_logs_action_check check (action = any (array[
    'business_created', 'business_approved', 'business_rejected',
    'business_suspended', 'business_deleted',
    'offer_created', 'offer_approved', 'offer_rejected', 'offer_suspended',
    'invitation_created', 'invitation_accepted', 'invitation_revoked',
    'member_role_changed', 'member_removed',
    'redemption_created', 'redemption_used',
    'city_created', 'city_renamed', 'city_merged', 'city_hidden',
    'city_shown', 'city_reviewed', 'city_centre_moved', 'city_photos_changed',
    'council_split_out',
    'area_created', 'area_renamed', 'area_merged', 'area_reviewed',
    'town_as_given_kept', 'town_as_given_made_an_area',
    'town_name_sorted', 'town_name_moved', 'town_name_unsorted',
    'area_moved',
    -- A business's own edit moving it (20270519090000).
    'business_moved'
  ]));

-- after, not before: the row has to be what it ended up being, and
-- nothing here changes it.
create or replace function public.log_business_move()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  from_city text;
  to_city text;
  from_area text;
  to_area text;
begin
  -- An admin sorting a name is already in the log three different
  -- ways. This is only for a business moving itself.
  if public.refiling() then
    return null;
  end if;

  if new.city_id is not distinct from old.city_id
     and new.area_id is not distinct from old.area_id then
    return null;
  end if;

  select name into from_city from public.cities where id = old.city_id;
  select name into to_city from public.cities where id = new.city_id;
  select name into from_area from public.areas where id = old.area_id;
  select name into to_area from public.areas where id = new.area_id;

  insert into public.audit_logs (
    actor_user_id, action, business_id, entity_type, entity_id, metadata
  )
  values (
    auth.uid(), 'business_moved', new.business_id, 'business', new.business_id,
    jsonb_build_object(
      'location_id', new.id,
      'from_city_id', old.city_id, 'from_city', from_city,
      'to_city_id', new.city_id, 'to_city', to_city,
      'from_area_id', old.area_id, 'from_area', from_area,
      'to_area_id', new.area_id, 'to_area', to_area,
      -- What they typed, which is what their page says either way.
      'typed_town', new.city, 'typed_area', new.region
    )
  );

  return null;
end;
$$;

drop trigger if exists business_locations_log_move on public.business_locations;

create trigger business_locations_log_move
after update on public.business_locations
for each row
execute function public.log_business_move();

comment on function public.log_business_move() is
  'Writes a business_moved line when a business''s own edit changes which '
  'town or area it is filed in. A re-file is an admin sorting a name and is '
  'logged by that instead.';

-- "Recent changes" on a town's page and an area's (mockups 189 and
-- 195): the businesses that arrived and the ones that left.
--
-- Both sides, because a town losing a shop is the more interesting
-- half and the one nobody would otherwise notice. Either argument may
-- be null, so one function answers for a town, an area, or a town and
-- one of its areas.
create or replace function public.recent_moves(
  for_city_id uuid default null,
  for_area_id uuid default null,
  how_many integer default 10
)
returns table (
  at timestamptz,
  business_id uuid,
  business_name text,
  from_city text,
  to_city text,
  from_area text,
  to_area text,
  joined boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    l.created_at,
    l.business_id,
    b.name,
    l.metadata->>'from_city',
    l.metadata->>'to_city',
    l.metadata->>'from_area',
    l.metadata->>'to_area',
    -- Whether this place is the one it arrived in.
    (for_city_id is not null and (l.metadata->>'to_city_id')::uuid = for_city_id)
      or (for_area_id is not null and (l.metadata->>'to_area_id')::uuid = for_area_id)
  from public.audit_logs l
  join public.businesses b on b.id = l.business_id
  where l.action = 'business_moved'
    and public.is_platform_admin()
    and (
      (for_city_id is not null and (
        (l.metadata->>'from_city_id')::uuid = for_city_id
        or (l.metadata->>'to_city_id')::uuid = for_city_id))
      or (for_area_id is not null and (
        (l.metadata->>'from_area_id')::uuid = for_area_id
        or (l.metadata->>'to_area_id')::uuid = for_area_id))
    )
  order by l.created_at desc
  limit how_many;
$$;

revoke all on function public.recent_moves(uuid, uuid, integer) from public, anon;
grant execute on function public.recent_moves(uuid, uuid, integer) to authenticated;

comment on function public.recent_moves(uuid, uuid, integer) is
  'The businesses that moved into or out of a town or an area, newest '
  'first (mockups 189 and 195). Both sides, because a town losing a shop '
  'is the half nobody would otherwise notice.';

-- Where an unsorted business was filed before, for the line under its
-- name on To sort. Only the latest move per business, and only when it
-- ended up unsorted -- a business that moved from one town to another
-- is not on that list at all.
create or replace function public.moved_from_for_unsorted()
returns table (business_id uuid, from_city text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (l.business_id) l.business_id, l.metadata->>'from_city'
  from public.audit_logs l
  join public.business_locations loc on loc.business_id = l.business_id
  where l.action = 'business_moved'
    and loc.city_id is null
    and l.metadata->>'to_city_id' is null
    and l.metadata->>'from_city' is not null
    and public.is_platform_admin()
  order by l.business_id, l.created_at desc;
$$;

revoke all on function public.moved_from_for_unsorted() from public, anon;
grant execute on function public.moved_from_for_unsorted() to authenticated;

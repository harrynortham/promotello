-- Sorting a name never wrote its audit line.
--
-- The three functions in 20270513090000 insert into audit_logs with
-- the wrong shape: actor_id, entity and detail, where the table has
-- actor_user_id, entity_type and metadata (20261012170000). plpgsql
-- does not check a function body until it runs, and nothing ran them
-- -- filing-a-location.spec.ts writes town_names directly, because the
-- service role has no auth.uid() for the admin check -- so the
-- mistake sat there until the To sort page pressed the button:
--
--   column "actor_id" of relation "audit_logs" does not exist
--
-- Nothing had been sorted wrongly. The insert is the last statement in
-- each function, so it took the whole transaction down with it: the
-- name was not filed either, and the admin saw the error. Broken, but
-- never quietly.
--
-- Two more things were wrong in the same three lines. entity_id is a
-- uuid and was passed a name key, and the action names were dotted
-- ('town_name.sorted') where the check constraint lists underscored
-- ones. So the fix is the whole audit write, not the column names:
-- each function now calls log_city_change (20270510090000), which is
-- the one place that knows the shape.
--
-- entity_id is the city the name was put in, which is the row somebody
-- reading the log would want to open. The name itself is a key, not a
-- row, so it goes in the metadata with its country and council.
-- Everything else about the three functions is unchanged.

-- ---------------------------------------------------------------------------
-- 1. The audit log learns the words for a sorted name
-- ---------------------------------------------------------------------------

-- The list is 20270510090000's, word for word, with three added. It is
-- copied rather than rebuilt from memory: a check constraint is
-- applied to the rows already there, so dropping a value that an old
-- row still holds would fail on a database with history in it --
-- 'town_as_given_kept' and 'town_as_given_made_an_area' describe a
-- column 20270513090000 removed, and the lines that say so are still
-- in the log.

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
    -- Sorting a name, which is what this migration came for.
    'town_name_sorted', 'town_name_moved', 'town_name_unsorted'
  ]));

alter table public.audit_logs drop constraint if exists audit_logs_entity_type_check;

alter table public.audit_logs
  add constraint audit_logs_entity_type_check check (entity_type = any (array[
    'business', 'offer', 'invitation', 'member', 'redemption', 'city', 'area',
    'town_name'
  ]));

-- ---------------------------------------------------------------------------
-- 2. The three functions, with the audit line that works
-- ---------------------------------------------------------------------------

create or replace function public.sort_town_name(
  in_country text,
  in_name_key text,
  in_district_code text,
  in_city_id uuid,
  in_area_id uuid default null,
  in_example_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Only a platform admin can sort a town name.';
  end if;

  insert into public.town_names (
    country, name_key, district_code, city_id, area_id, example_name, sorted_by, sorted_at
  )
  values (
    in_country, in_name_key, in_district_code, in_city_id, in_area_id,
    coalesce(nullif(btrim(in_example_name), ''), in_name_key), auth.uid(), timezone('utc', now())
  )
  on conflict (country, name_key, district_code) do update
  set city_id = excluded.city_id,
      area_id = excluded.area_id,
      example_name = excluded.example_name,
      sorted_by = excluded.sorted_by,
      sorted_at = excluded.sorted_at;

  perform public.refile_for_town_name(in_country, in_name_key, in_district_code);

  perform public.log_city_change(
    'town_name_sorted', 'town_name', in_city_id,
    jsonb_build_object('country', in_country, 'name_key', in_name_key,
                       'district_code', in_district_code, 'area_id', in_area_id)
  );
end;
$$;

create or replace function public.move_town_name(
  in_country text,
  in_name_key text,
  in_district_code text,
  in_city_id uuid,
  in_area_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Only a platform admin can move a town name.';
  end if;

  update public.town_names
  set city_id = in_city_id,
      area_id = in_area_id,
      sorted_by = auth.uid(),
      sorted_at = timezone('utc', now())
  where country = in_country and name_key = in_name_key and district_code = in_district_code;

  perform public.refile_for_town_name(in_country, in_name_key, in_district_code);

  perform public.log_city_change(
    'town_name_moved', 'town_name', in_city_id,
    jsonb_build_object('country', in_country, 'name_key', in_name_key,
                       'district_code', in_district_code, 'area_id', in_area_id)
  );
end;
$$;

create or replace function public.unsort_town_name(
  in_country text,
  in_name_key text,
  in_district_code text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  -- Read before the delete: after it there is nothing to point the
  -- audit line at.
  was_in uuid;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Only a platform admin can unsort a town name.';
  end if;

  select city_id into was_in
  from public.town_names
  where country = in_country and name_key = in_name_key and district_code = in_district_code;

  delete from public.town_names
  where country = in_country and name_key = in_name_key and district_code = in_district_code;

  perform public.refile_for_town_name(in_country, in_name_key, in_district_code);

  perform public.log_city_change(
    'town_name_unsorted', 'town_name', was_in,
    jsonb_build_object('country', in_country, 'name_key', in_name_key,
                       'district_code', in_district_code)
  );
end;
$$;

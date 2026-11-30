-- Jinzu goes.
--
-- A page we wrote during outreach and nobody ever claimed. It sat
-- pending for days and looked, in a badly written query of mine, like
-- a business being kept waiting -- which is what 20270410090000 was
-- written to fix before it turned out there was nothing to fix. That
-- migration was dropped; this one removes the lead itself.
--
-- Nothing of anybody's is lost. At the time of writing it had no
-- offers, no vouchers, no followers, no stamp cards, no QR codes and
-- no subscription. Its one team member is our own account, because we
-- built it. The conditions below check the parts of that which matter
-- rather than trusting it is still true.
--
-- Scoped three ways so it can only ever match this one row: the name,
-- still pending, and still carrying a preview nobody claimed. If the
-- business claimed its page between this being written and run, every
-- condition fails and nothing happens -- which is the right outcome,
-- because then it is theirs.
--
-- Safe to run twice, and safe on a database that has never heard of
-- Jinzu, which is every local copy.

do $$
declare
  doomed public.businesses%rowtype;
  summary jsonb;
begin
  select * into doomed
  from public.businesses b
  where b.name = 'Jinzu'
    and b.approval_status = 'pending'
    and exists (
      select 1
      from public.business_previews p
      where p.business_id = b.id
        and p.claimed_at is null
    );

  if not found then
    raise notice 'No unclaimed pending Jinzu to remove; nothing done.';
    return;
  end if;

  -- Counted before it goes, because afterwards there is nothing left
  -- to count. The same shape admin_delete_business() records, so the
  -- two read alike in the log.
  select jsonb_build_object(
    'name', doomed.name,
    'slug', doomed.slug,
    'why', 'unclaimed outreach preview, removed on the owner''s instruction',
    'offers', (select count(*) from public.offers where business_id = doomed.id),
    'claimed_vouchers', (
      select count(*)
      from public.offer_redemptions r
      join public.offers o on o.id = r.offer_id
      where o.business_id = doomed.id
    ),
    'followers', (select count(*) from public.business_followers where business_id = doomed.id),
    'team', (select count(*) from public.business_members where business_id = doomed.id)
  ) into summary;

  -- business_id stays null: audit_logs cascades from businesses, so a
  -- record pointing at the deleted row would delete itself. The id
  -- lives in entity_id, which nothing cascades from.
  insert into public.audit_logs (actor_user_id, business_id, action, entity_type, entity_id, metadata)
  values (null, null, 'business_deleted', 'business', doomed.id, summary);

  -- Everything else cascades: the preview, the location, the team row.
  delete from public.businesses where id = doomed.id;

  raise notice 'Removed %, and recorded it.', doomed.name;
end;
$$;

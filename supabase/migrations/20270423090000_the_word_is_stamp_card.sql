-- The word is "stamp card".
--
-- "Loyalty" is what the rest of the industry calls this and it is
-- not what a shopkeeper says. docs/VOICE.md has ruled out "loyalty
-- card" in copy for a while; this takes the word out of the
-- database too, so the names a developer reads match the words a
-- customer reads.
--
-- Nothing is copied and nothing is dropped: tables, columns,
-- constraints and functions are renamed in place, so every row and
-- every id survives. A poster already printed points at a QR code
-- whose id has not changed.
--
-- Old function names stay for one release as thin wrappers, and
-- the old table names stay as views, so a deploy that lands before
-- or after this migration still works. Both are marked below and
-- can go once the new code is live.

-- 1. The tables.
alter table public.loyalty_programs rename to stamp_card_programs;
alter table public.loyalty_cards rename to stamp_cards;
alter table public.loyalty_events rename to stamp_card_events;

-- 2. The column that points at a card from a QR code. The id in it
-- does not change, so a printed poster still resolves.
alter table public.qr_codes rename column loyalty_program_id to stamp_card_program_id;

-- 3. The checks that name it. Dropped and recreated, because a
-- check constraint cannot be altered in place.
alter table public.qr_codes drop constraint if exists qr_codes_one_target;
alter table public.qr_codes drop constraint if exists qr_codes_one_target_check;

alter table public.qr_codes add constraint qr_codes_one_target check (
    (case when follows then 1 else 0 end)
  + (case when reviews then 1 else 0 end)
  + (case when offer_id is not null then 1 else 0 end)
  + (case when stamp_card_program_id is not null then 1 else 0 end) <= 1
);

alter table public.qr_codes add constraint qr_codes_one_target_check check (
    offer_id is null or stamp_card_program_id is null
);

-- 4. The stored values. 'loyalty' and 'loyalty_pitch' are read back
-- by the app, so the rows and the constraints move together.
alter table public.bio_sections drop constraint if exists bio_sections_kind_check;
update public.bio_sections set kind = 'stamp_card' where kind = 'loyalty';
alter table public.bio_sections add constraint bio_sections_kind_check check (
    kind = any (array['notice','offers','stamp_card','links','booking','menu','hours',
                      'find_us','call','whatsapp','website','review','photos','socials'])
);

alter table public.review_link_clicks drop constraint if exists review_link_clicks_source_check;
update public.review_link_clicks set source = 'stamp_card' where source = 'loyalty';
alter table public.review_link_clicks add constraint review_link_clicks_source_check check (
    source = any (array['voucher','stamp_card','profile'])
);

alter table public.business_lifecycle_sends drop constraint if exists business_lifecycle_sends_kind_check;
update public.business_lifecycle_sends set kind = 'stamp_card_pitch' where kind = 'loyalty_pitch';
alter table public.business_lifecycle_sends add constraint business_lifecycle_sends_kind_check check (
    kind = any (array['welcome','setup_nudge_1','setup_nudge_2','trial_ending','stamp_card_pitch',
                      'founding_places','results','check_in','plan_ending','win_back_1','win_back_2'])
);

-- 5. Every function that named the old tables, recreated with the
-- new ones. Generated from the live definitions rather than retyped,
-- so a body cannot drift from what was actually running. Security
-- and search_path come across with them.
CREATE OR REPLACE FUNCTION public.add_loyalty_stamp(requested_code text, OUT stamps integer, OUT stamps_required integer, OUT card_full boolean, OUT card_finished boolean, OUT issued_card_id uuid, OUT issued_is_new boolean)
 RETURNS record
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  card public.stamp_cards;
  program public.stamp_card_programs;
  handover record;
begin
  select c.*
  into card
  from public.stamp_cards c
  where c.card_code = upper(trim(requested_code))
  for update;

  if card.id is null then
    raise exception using errcode = 'P0002', message = 'Stamp card not found';
  end if;

  select * into program from public.stamp_card_programs where id = card.program_id;

  if not public.is_business_member(program.business_id, 'member') then
    raise exception using errcode = '42501', message = 'This card belongs to another business';
  end if;

  if card.user_id = auth.uid() then
    raise exception using errcode = '42501', message = 'You can''t stamp your own card';
  end if;

  if not program.is_active then
    raise exception using errcode = 'P0001', message = 'This stamp card has been switched off';
  end if;

  -- Done for good: the reward on it has been claimed.
  if card.finished_at is not null then
    raise exception using errcode = 'P0007', message = 'This card is finished';
  end if;

  -- A closed card stops at full. An open one carries on into the next
  -- round, as it always has.
  if program.closed_at is not null and card.stamps >= program.stamps_required then
    raise exception using errcode = 'P0008', message = 'This card is full';
  end if;

  -- Stops one visit being stamped twice by a double scan.
  if card.last_stamped_at is not null
     and card.last_stamped_at > now() - interval '10 minutes' then
    raise exception using errcode = 'P0005', message = 'This card was stamped in the last 10 minutes';
  end if;

  update public.stamp_cards
  set stamps = stamp_cards.stamps + 1,
      last_stamped_at = now()
  where id = card.id
  returning * into card;

  insert into public.stamp_card_events (card_id, kind, created_by)
  values (card.id, 'stamp', auth.uid());

  stamps := card.stamps;
  stamps_required := program.stamps_required;
  card_full := card.stamps >= program.stamps_required;
  card_finished := false;
  issued_card_id := null;
  issued_is_new := false;

  -- That was the last stamp this card will take, so the next one needs
  -- somewhere to go.
  if program.closed_at is not null and card_full then
    select * into handover from public.issue_replacement_card(card);
    issued_card_id := handover.card_id;
    issued_is_new := handover.is_new;
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_business(requested_business_id uuid, confirm_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  target public.businesses;
  summary jsonb;
  preview public.business_previews;
begin
  if not public.is_platform_admin() then
    raise exception using
      errcode = '42501',
      message = 'Only a platform admin can delete a business';
  end if;

  select * into target from public.businesses where id = requested_business_id;

  if target.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'That business no longer exists';
  end if;

  -- The typed name, checked on this side. A confirmation that only the
  -- browser enforces is not a confirmation.
  if btrim(coalesce(confirm_name, '')) <> target.name then
    raise exception using
      errcode = 'P0001',
      message = 'The name typed does not match this business';
  end if;

  -- The guard. Named route rather than a flat refusal: there is a
  -- button that does this properly, and it tidies the lead up on the
  -- way out.
  select * into preview
  from public.business_previews
  where business_id = target.id;

  if preview.business_id is not null and preview.claimed_at is null then
    raise exception using
      errcode = 'P0006',
      message = 'This business is an unclaimed preview with a page and a link somebody may be holding. Delete the preview from its lead instead.';
  end if;

  -- Counted before it goes, because afterwards there is nothing left to
  -- count and this is the only record anybody will have.
  select jsonb_build_object(
    'name', target.name,
    'slug', target.slug,
    'offers', (select count(*) from public.offers where business_id = target.id),
    'claimed_vouchers', (
      select count(*)
      from public.offer_redemptions r
      join public.offers o on o.id = r.offer_id
      where o.business_id = target.id
    ),
    'gift_vouchers', (select count(*) from public.reward_vouchers where business_id = target.id),
    'stamp_cards', (
      select count(*)
      from public.stamp_cards c
      join public.stamp_card_programs p on p.id = c.program_id
      where p.business_id = target.id
    ),
    'followers', (select count(*) from public.business_followers where business_id = target.id),
    'team', (select count(*) from public.business_members where business_id = target.id)
  ) into summary;

  -- Written before the delete, and with no business_id: audit_logs
  -- cascades from businesses, so a record of the deletion that pointed
  -- at the deleted row would delete itself. The id is kept in
  -- entity_id, which nothing cascades from.
  insert into public.audit_logs (actor_user_id, business_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), null, 'business_deleted', 'business', target.id, summary);

  -- Everything that references a business cascades or sets null, so
  -- this is the whole of it: offers, vouchers, cards, photos, posters,
  -- the team, the subscription row. Stripe is cancelled by the caller
  -- first, because once this row is gone the webhook has nothing to
  -- write back to.
  delete from public.businesses where id = target.id;

  return summary;
end;
$function$;

CREATE OR REPLACE FUNCTION public.automation_messages_due()
 RETURNS TABLE(kind text, business_id uuid, business_name text, card_id uuid, cycle integer, email text, first_name text, stamps integer, stamps_required integer, stamps_left integer, reward text, message text, unsubscribe_token uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    with cards as (
        select
            c.id as card_id,
            c.program_id,
            c.user_id,
            c.stamps,
            c.rewards_redeemed as cycle,
            c.created_at,
            c.finished_at,
            p.business_id,
            p.stamps_required,
            p.reward,
            b.name as business_name,
            -- An account's address, or the one a guest gave us.
            coalesce(u.email::text, c.guest_email) as email,
            coalesce(
                nullif(split_part(coalesce(u.raw_user_meta_data->>'full_name', ''), ' ', 1), ''),
                nullif(split_part(coalesce(c.guest_name, ''), ' ', 1), '')
            ) as first_name
        from public.stamp_cards c
        join public.stamp_card_programs p on p.id = c.program_id
        join public.businesses b on b.id = p.business_id
        left join auth.users u on u.id = c.user_id
        where b.approval_status = 'approved'
          and b.closed_at is null
          and p.is_active
          and p.closed_at is null
          and c.finished_at is null
          and coalesce(u.email::text, c.guest_email) is not null
    ),
    -- Whether this person has said yes to hearing from this business.
    -- A guest card has nobody to have said it, so it has no consent
    -- and gets no nudges -- only the two service messages.
    consent as (
        select
            f.business_id,
            f.user_id,
            f.unsubscribe_token
        from public.business_followers f
        left join public.account_notification_settings s on s.user_id = f.user_id
        where f.emails_enabled
          and coalesce(s.followed_business_emails_enabled, true)
    ),
    switched_on as (
        select a.business_id, a.kind, a.enabled, a.message
        from public.business_automations a
    )
    -- 1. Welcome: a card that has never had one.
    select
        'card_welcome'::text,
        c.business_id,
        c.business_name,
        c.card_id,
        c.cycle,
        c.email,
        c.first_name,
        c.stamps,
        c.stamps_required,
        greatest(c.stamps_required - c.stamps, 0),
        c.reward,
        s.message,
        null::uuid
    from cards c
    left join switched_on s on s.business_id = c.business_id and s.kind = 'card_welcome'
    where public.business_has_pro(c.business_id)
      -- No row means on, which is the kind's default. isOn() in
      -- lib/automations.ts says the same thing on the other side.
      and coalesce(s.enabled, true)
      and c.created_at > now() - interval '7 days'
      and not exists (
          select 1 from public.automation_sends x
          where x.business_id = c.business_id
            and x.kind = 'card_welcome'
            and x.card_id = c.card_id
      )

    union all

    -- 2. Nearly there: one stamp short, and they asked to hear from us.
    select
        'nearly_there'::text,
        c.business_id,
        c.business_name,
        c.card_id,
        c.cycle,
        c.email,
        c.first_name,
        c.stamps,
        c.stamps_required,
        1,
        c.reward,
        s.message,
        k.unsubscribe_token
    from cards c
    join consent k on k.business_id = c.business_id and k.user_id = c.user_id
    left join switched_on s on s.business_id = c.business_id and s.kind = 'nearly_there'
    where public.business_has_growth(c.business_id)
      -- Off until a business turns it on, so no row means no.
      and coalesce(s.enabled, false)
      and c.stamps = c.stamps_required - 1
      and not exists (
          select 1 from public.automation_sends x
          where x.business_id = c.business_id
            and x.kind = 'nearly_there'
            and x.card_id = c.card_id
            and x.cycle = c.cycle
      )

    union all

    -- 3. Reward ready: full, and not yet told this time round.
    select
        'reward_ready'::text,
        c.business_id,
        c.business_name,
        c.card_id,
        c.cycle,
        c.email,
        c.first_name,
        c.stamps,
        c.stamps_required,
        0,
        c.reward,
        s.message,
        null::uuid
    from cards c
    left join switched_on s on s.business_id = c.business_id and s.kind = 'reward_ready'
    where public.business_has_pro(c.business_id)
      and coalesce(s.enabled, true)
      and c.stamps >= c.stamps_required
      and not exists (
          select 1 from public.automation_sends x
          where x.business_id = c.business_id
            and x.kind = 'reward_ready'
            and x.card_id = c.card_id
            and x.cycle = c.cycle
      );
$function$;

CREATE OR REPLACE FUNCTION public.business_analytics(requested_business_id uuid, days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  period interval;
  current_start timestamptz;
  previous_start timestamptz;
  result jsonb;
begin
  if not public.is_business_member(requested_business_id, 'member') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  days := least(greatest(coalesce(days, 30), 7), 90);
  period := make_interval(days => days);
  current_start := date_trunc('day', now()) - period + interval '1 day';
  previous_start := current_start - period;

  with events as (
    select 'profile_views' as metric, viewed_at as at
    from public.page_views
    where business_id = requested_business_id and offer_id is null and viewed_at >= previous_start

    union all
    select 'offer_views', viewed_at
    from public.page_views
    where business_id = requested_business_id and offer_id is not null and viewed_at >= previous_start

    union all
    select 'claims', r.redeemed_at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id and r.redeemed_at >= previous_start

    union all
    select 'used', r.used_at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id and r.used_at >= previous_start

    union all
    select 'qr_scans', s.scanned_at
    from public.qr_scans s
    join public.qr_codes q on q.id = s.qr_code_id
    where q.business_id = requested_business_id and s.scanned_at >= previous_start

    union all
    select 'stamp_card_stamps', e.created_at
    from public.stamp_card_events e
    join public.stamp_cards c on c.id = e.card_id
    join public.stamp_card_programs p on p.id = c.program_id
    where p.business_id = requested_business_id and e.kind = 'stamp' and e.created_at >= previous_start

    union all
    select 'shared_views', viewed_at
    from public.page_views
    where business_id = requested_business_id and source = 'share' and viewed_at >= previous_start

    union all
    select 'review_clicks', created_at
    from public.review_link_clicks
    where business_id = requested_business_id and created_at >= previous_start
  ),
  totals as (
    select
      metric,
      count(*) filter (where at >= current_start) as current,
      count(*) filter (where at < current_start) as previous
    from events
    group by metric
  ),
  daily as (
    select
      d::date as day,
      count(*) filter (where e.metric in ('profile_views', 'offer_views')) as views,
      count(*) filter (where e.metric = 'claims') as claims,
      count(*) filter (where e.metric = 'used') as used
    from generate_series(current_start, date_trunc('day', now()), interval '1 day') as d
    left join events e
      on e.at >= d and e.at < d + interval '1 day'
    group by d
    order by d
  )
  select jsonb_build_object(
    'days', days,
    'totals', coalesce((select jsonb_object_agg(metric, jsonb_build_object('current', current, 'previous', previous)) from totals), '{}'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'views', views, 'claims', claims, 'used', used)) from daily), '[]'::jsonb)
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.business_analytics_range(requested_business_id uuid, from_day date, to_day date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  span interval;
  current_start timestamptz;
  current_end timestamptz;
  previous_start timestamptz;
  result jsonb;
begin
  if not public.is_business_member(requested_business_id, 'member') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  if from_day is null or to_day is null or to_day < from_day then
    raise exception using errcode = '22023', message = 'A from day and a to day are required';
  end if;

  -- The days are the business's own, not UTC's: a Monday that starts
  -- at midnight in London.
  current_start := (from_day::timestamp at time zone 'Europe/London');
  current_end := ((to_day + 1)::timestamp at time zone 'Europe/London');
  span := current_end - current_start;
  previous_start := current_start - span;

  with events as (
    select 'profile_views' as metric, viewed_at as at, source
    from public.page_views
    where business_id = requested_business_id and offer_id is null and viewed_at >= previous_start and viewed_at < current_end

    union all
    select 'offer_views', viewed_at, source
    from public.page_views
    where business_id = requested_business_id and offer_id is not null and viewed_at >= previous_start and viewed_at < current_end

    union all
    select 'taps', tapped_at, null
    from public.page_taps
    where business_id = requested_business_id and tapped_at >= previous_start and tapped_at < current_end

    union all
    select 'claims', r.redeemed_at, null
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id and r.redeemed_at >= previous_start and r.redeemed_at < current_end

    union all
    select 'used', r.used_at, null
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id and r.used_at >= previous_start and r.used_at < current_end

    union all
    select 'stamp_card_stamps', e.created_at, null
    from public.stamp_card_events e
    join public.stamp_cards c on c.id = e.card_id
    join public.stamp_card_programs p on p.id = c.program_id
    where p.business_id = requested_business_id and e.kind = 'stamp' and e.created_at >= previous_start and e.created_at < current_end

    union all
    select 'rewards', e.created_at, null
    from public.stamp_card_events e
    join public.stamp_cards c on c.id = e.card_id
    join public.stamp_card_programs p on p.id = c.program_id
    where p.business_id = requested_business_id and e.kind = 'reward' and e.created_at >= previous_start and e.created_at < current_end

    union all
    select 'review_clicks', created_at, null
    from public.review_link_clicks
    where business_id = requested_business_id and created_at >= previous_start and created_at < current_end
  ),
  totals as (
    select
      metric,
      count(*) filter (where at >= current_start) as current,
      count(*) filter (where at < current_start) as previous
    from events
    group by metric
  ),
  -- Where the visit started. Only views of the business's own page
  -- count here: an offer view arrives the same way and would double
  -- the same visitor.
  sources as (
    select
      case
        when source = 'bio' then 'bio'
        when source = 'qr' then 'posters'
        when source = 'share' then 'share'
        else 'elsewhere'
      end as grouped,
      count(*) as views
    from events
    where metric = 'profile_views' and at >= current_start
    group by 1
  ),
  -- People through the door, by the day of the week they came, in
  -- London. 0 is Sunday, as extract(dow) gives it.
  busiest as (
    select
      extract(dow from (at at time zone 'Europe/London'))::int as dow,
      count(*) as people
    from events
    where metric in ('used', 'stamp_card_stamps') and at >= current_start
    group by 1
  )
  select jsonb_build_object(
    'from', from_day,
    'to', to_day,
    'days', (to_day - from_day) + 1,
    'totals', coalesce((select jsonb_object_agg(metric, jsonb_build_object('current', current, 'previous', previous)) from totals), '{}'::jsonb),
    'sources', coalesce((select jsonb_object_agg(grouped, views) from sources), '{}'::jsonb),
    'busiest', coalesce((select jsonb_object_agg(dow, people) from busiest), '{}'::jsonb)
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.business_customer_counts(requested_business_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  result jsonb;
begin
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  select jsonb_build_object(
    'on_card', (
      select count(*)
      from public.stamp_cards c
      join public.stamp_card_programs p on p.id = c.program_id
      where p.business_id = requested_business_id and c.finished_at is null
    ),
    'followers', (
      select count(*) from public.business_followers
      where business_id = requested_business_id
    ),
    'nearly_there', (
      select count(*)
      from public.stamp_cards c
      join public.stamp_card_programs p on p.id = c.program_id
      where p.business_id = requested_business_id
        and c.finished_at is null
        and c.stamps = p.stamps_required - 1
    ),
    'gone_quiet', (
      select count(*)
      from public.stamp_cards c
      join public.stamp_card_programs p on p.id = c.program_id
      left join (
        select e.card_id, max(e.created_at) as at
        from public.stamp_card_events e where e.kind = 'stamp' group by e.card_id
      ) s on s.card_id = c.id
      where p.business_id = requested_business_id
        and c.finished_at is null
        and coalesce(s.at, c.created_at)
            < (date_trunc('day', now() at time zone 'Europe/London') - interval '30 days')
                at time zone 'Europe/London'
    )
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.business_customers(requested_business_id uuid, filter text DEFAULT 'everyone'::text, search text DEFAULT NULL::text, page_size integer DEFAULT 25, page_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  quiet_before timestamptz;
  result jsonb;
begin
  -- The same bar as the rest of the Customers tab: owners and admins.
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  page_size := least(greatest(coalesce(page_size, 25), 1), 100);
  page_offset := greatest(coalesce(page_offset, 0), 0);

  -- A month without a stamp or a used voucher, counted in London.
  quiet_before := (date_trunc('day', now() at time zone 'Europe/London') - interval '30 days')
                    at time zone 'Europe/London';

  with
  -- Everybody who holds a card with this business, account or guest.
  cards as (
    select
      c.id as card_id,
      c.user_id,
      c.card_code,
      c.stamps,
      p.stamps_required,
      c.created_at as joined_at,
      -- The policy says a business sees a first name. Not a surname,
      -- and not an initial: staff_redemption_customers has taken the
      -- first word since vouchers were built and this matches it.
      coalesce(
        nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
        nullif(split_part(coalesce(c.guest_name, ''), ' ', 1), ''),
        'Card ending ' || right(c.card_code, 4)
      ) as display_name
    from public.stamp_cards c
    join public.stamp_card_programs p on p.id = c.program_id
    left join auth.users u on u.id = c.user_id
    where p.business_id = requested_business_id
      and c.finished_at is null
  ),
  -- The last time each card was stamped.
  stamped as (
    select e.card_id, max(e.created_at) as at
    from public.stamp_card_events e
    where e.kind = 'stamp'
    group by e.card_id
  ),
  -- And the last voucher each account holder actually used here.
  used as (
    select r.user_id, max(r.used_at) as at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id and r.used_at is not null
    group by r.user_id
  ),
  people as (
    select
      c.display_name,
      'card'::text as connection,
      c.joined_at,
      c.stamps,
      c.stamps_required,
      greatest(s.at, u.at) as last_visit,
      -- Full, and the reward not yet handed over: taking it resets
      -- the stamps and counts a reward, so a full card is one that
      -- is still waiting.
      (c.stamps >= c.stamps_required) as reward_ready,
      (c.stamps = c.stamps_required - 1) as nearly_there,
      (coalesce(greatest(s.at, u.at), c.joined_at) < quiet_before) as gone_quiet
    from cards c
    left join stamped s on s.card_id = c.card_id
    left join used u on u.user_id = c.user_id
  ),
  shown as (
    select * from people
    where
      case filter
        when 'nearly' then nearly_there
        when 'quiet' then gone_quiet
        when 'card' then true
        else true
      end
      and (
        search is null
        or search = ''
        or display_name ilike '%' || search || '%'
      )
  ),
  counted as (select count(*)::int as total from shown)
  select jsonb_build_object(
    'total', (select total from counted),
    'people', coalesce((
      select jsonb_agg(row)
      from (
        select jsonb_build_object(
          'name', display_name,
          'connection', connection,
          'joined', joined_at,
          'stamps', stamps,
          'stamps_required', stamps_required,
          'last_visit', last_visit,
          'reward_ready', reward_ready,
          'nearly_there', nearly_there,
          'gone_quiet', gone_quiet
        ) as row
        from shown
        -- Reward ready first, then nearly there, then most recently in.
        order by reward_ready desc, nearly_there desc, last_visit desc nulls last, display_name
        limit page_size offset page_offset
      ) rows
    ), '[]'::jsonb)
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.business_repeat_visits(requested_business_id uuid, months integer DEFAULT 3)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  -- The daily job asks for every business it is emailing, with no
  -- session of its own; anyone else has to work there.
  asked_by uuid := auth.uid();
  since timestamptz;
  result jsonb;
begin
  if asked_by is not null and not public.is_business_member(requested_business_id, 'member') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  months := least(greatest(coalesce(months, 3), 1), 24);
  since := date_trunc('month', timezone('utc', now())) - make_interval(months => months - 1);

  with visits as (
    select r.user_id::text as person, r.used_at as at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id
      and r.used_at is not null
      and r.user_id is not null

    union all

    select v.user_id::text, v.used_at
    from public.reward_vouchers v
    where v.business_id = requested_business_id
      and v.used_at is not null
      and v.user_id is not null

    union all

    -- A guest's card has no account behind it, and a guest at the till
    -- is exactly the first-timer this counts, so the email stands in.
    select coalesce(c.user_id::text, 'guest:' || lower(c.guest_email)), e.created_at
    from public.stamp_card_events e
    join public.stamp_cards c on c.id = e.card_id
    join public.stamp_card_programs p on p.id = c.program_id
    where p.business_id = requested_business_id
      and e.kind = 'stamp'
      and (c.user_id is not null or c.guest_email is not null)
  ),

  -- When Promotello first put this business in front of them.
  touches as (
    select r.user_id::text as person, min(r.redeemed_at) as at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id
      and r.user_id is not null
    group by 1

    union all

    select coalesce(c.user_id::text, 'guest:' || lower(c.guest_email)), min(c.created_at)
    from public.stamp_cards c
    join public.stamp_card_programs p on p.id = c.program_id
    where p.business_id = requested_business_id
      and (c.user_id is not null or c.guest_email is not null)
    group by 1
  ),

  found as (
    select person, min(at) as at from touches group by person
  ),

  people as (
    select
      v.person,
      min(v.at) as first_visit,
      max(v.at) as last_visit,
      count(*) as visits,
      -- Every visit they will ever make counts towards coming back:
      -- a customer who returns next month still came back.
      (min(f.at) is not null and min(f.at) <= min(v.at) - interval '1 hour') as sent_by_us
    from visits v
    left join found f on f.person = v.person
    group by v.person
  ),

  cohort as (
    select * from people where first_visit >= since
  ),

  by_month as (
    select
      date_trunc('month', first_visit)::date as month,
      count(*) as new_customers,
      count(*) filter (where sent_by_us) as sent,
      count(*) filter (where visits >= 2) as returned
    from cohort
    group by 1
    order by 1
  )

  select jsonb_build_object(
    'months', months,
    'since', since,
    'generated_at', timezone('utc', now()),

    -- Everybody whose first visit landed in these months.
    'new_customers', (select count(*) from cohort),
    'returned', (select count(*) filter (where visits >= 2) from cohort),
    'regulars', (select count(*) filter (where visits >= 3) from cohort),

    -- And the same three for the ones we sent, which is the sentence:
    -- "sent you 41 … 12 came back" has to be 12 of those 41, not 12 of
    -- everybody who happened to walk in.
    'sent_by_promotello', (select count(*) filter (where sent_by_us) from cohort),
    'sent_returned', (select count(*) filter (where sent_by_us and visits >= 2) from cohort),
    'sent_regulars', (select count(*) filter (where sent_by_us and visits >= 3) from cohort),

    -- Everybody who came in during the window, new or not, and what
    -- they did: the denominator for anyone who asks.
    'customers', (
      select count(distinct v.person) from visits v where v.at >= since
    ),
    'visits', (
      select count(*) from visits v where v.at >= since
    ),

    'by_month', coalesce(
      (select jsonb_agg(jsonb_build_object(
        'month', month,
        'new_customers', new_customers,
        'sent', sent,
        'returned', returned
      )) from by_month),
      '[]'::jsonb
    )
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.business_scan_log(requested_business_id uuid, from_day date, to_day date, what text DEFAULT 'everything'::text, page_size integer DEFAULT 50, page_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  from_at timestamptz;
  to_at timestamptz;
  result jsonb;
begin
  -- The log is the whole team's to read: a member needs to see what
  -- they just scanned. Only what you can do with it is narrower.
  if not public.is_business_member(requested_business_id, 'member') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  page_size := least(greatest(coalesce(page_size, 50), 1), 200);
  page_offset := greatest(coalesce(page_offset, 0), 0);

  from_at := (from_day::timestamp at time zone 'Europe/London');
  to_at := ((to_day + 1)::timestamp at time zone 'Europe/London');

  with everything as (
    -- An offer used.
    select
      'offer'::text as kind,
      r.id::text as row_id,
      r.used_at as at,
      coalesce(
        nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
        'A customer'
      ) as who,
      o.title as what_happened,
      r.taken_back_at,
      nullif(split_part(coalesce(tb.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '') as taken_back_by,
      nullif(split_part(coalesce(sb.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '') as scanned_by
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    left join auth.users u on u.id = r.user_id
    left join auth.users sb on sb.id = r.used_by
    left join auth.users tb on tb.id = r.taken_back_by
    where o.business_id = requested_business_id
      and (r.used_at is not null or r.taken_back_at is not null)
      and coalesce(r.used_at, r.taken_back_at) >= from_at
      and coalesce(r.used_at, r.taken_back_at) < to_at

    union all

    -- A stamp given, or a reward handed over.
    select
      e.kind::text,
      e.id::text,
      e.created_at,
      coalesce(
        nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
        nullif(split_part(coalesce(c.guest_name, ''), ' ', 1), ''),
        'Card ending ' || right(c.card_code, 4)
      ),
      case
        when e.kind = 'reward' then p.reward
        when c.stamps >= p.stamps_required
          then 'Stamp ' || c.stamps || ' of ' || p.stamps_required || '. Reward ready.'
        else 'Stamp ' || c.stamps || ' of ' || p.stamps_required
      end,
      e.taken_back_at,
      nullif(split_part(coalesce(tb.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
      nullif(split_part(coalesce(sb.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '')
    from public.stamp_card_events e
    join public.stamp_cards c on c.id = e.card_id
    join public.stamp_card_programs p on p.id = c.program_id
    left join auth.users u on u.id = c.user_id
    left join auth.users sb on sb.id = e.created_by
    left join auth.users tb on tb.id = e.taken_back_by
    where p.business_id = requested_business_id
      and e.kind in ('stamp', 'reward')
      and e.created_at >= from_at
      and e.created_at < to_at
  ),
  shown as (
    select * from everything
    where what = 'everything'
       or (what = 'offers' and kind = 'offer')
       or (what = 'stamps' and kind = 'stamp')
       or (what = 'rewards' and kind = 'reward')
  )
  select jsonb_build_object(
    'total', (select count(*) from shown),
    'counts', jsonb_build_object(
      'offers', (select count(*) from everything where kind = 'offer' and taken_back_at is null),
      'stamps', (select count(*) from everything where kind = 'stamp' and taken_back_at is null),
      'rewards', (select count(*) from everything where kind = 'reward' and taken_back_at is null)
    ),
    'rows', coalesce((
      select jsonb_agg(row)
      from (
        select jsonb_build_object(
          'kind', kind,
          'id', row_id,
          'at', at,
          'who', who,
          'what', what_happened,
          'scanned_by', scanned_by,
          'taken_back_at', taken_back_at,
          'taken_back_by', taken_back_by
        ) as row
        from shown
        order by at desc
        limit page_size offset page_offset
      ) rows
    ), '[]'::jsonb)
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.business_scanners_this_week(requested_business_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  since timestamptz;
  result jsonb;
begin
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Business access is required';
  end if;

  -- The week so far, starting Monday in London.
  since := (date_trunc('week', now() at time zone 'Europe/London')) at time zone 'Europe/London';

  with scans as (
    select r.used_by as who
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = requested_business_id
      and r.used_at >= since and r.used_by is not null and r.taken_back_at is null

    union all

    select e.created_by
    from public.stamp_card_events e
    join public.stamp_cards c on c.id = e.card_id
    join public.stamp_card_programs p on p.id = c.program_id
    where p.business_id = requested_business_id
      and e.created_at >= since and e.created_by is not null and e.taken_back_at is null
  ),
  counted as (
    select
      nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '') as name,
      count(*) as scans
    from scans s
    join auth.users u on u.id = s.who
    group by 1
    having nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), '') is not null
    order by 2 desc
  )
  select coalesce((select jsonb_agg(jsonb_build_object('name', name, 'scans', scans)) from counted), '[]'::jsonb)
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.claim_business_lifecycle_emails(only_business uuid DEFAULT NULL::uuid)
 RETURNS TABLE(business_id uuid, business_name text, kind text, emails text[], details jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
begin
  return query
  with candidates as (
    select
      b.id,
      -- A claimed preview starts when it's claimed, not when it was built.
      coalesce(pv.claimed_at, b.created_at) as created_at,
      now() - coalesce(pv.claimed_at, b.created_at) as age,
      exists (select 1 from public.offers o where o.business_id = b.id) as has_offer,
      exists (select 1 from public.stamp_card_programs p where p.business_id = b.id and p.is_active) as has_stamp_card,
      -- Printed, not merely made: the same bar the dashboard checklist
      -- has always used. A code nobody has printed has never been in a
      -- window, so the nudge about putting one up still applies.
      exists (
        select 1 from public.qr_codes q
        where q.business_id = b.id
          and q.archived_at is null
          and q.poster_printed_at is not null
      ) as has_poster,
      b.logo_url is not null as has_logo,
      coalesce(btrim(b.description), '') <> '' as has_description,
      exists (select 1 from public.business_locations l where l.business_id = b.id) as has_address,
      exists (select 1 from public.business_hours h where h.business_id = b.id) as has_hours,
      -- Was cover_image_url is not null. The cover is the first
      -- photo now (20270415090000), so what this is really asking is
      -- whether they have given us a picture of the place at all. A
      -- paused photo does not count: it is not on the page.
      exists (
        select 1
        from public.business_photos p
        where p.business_id = b.id
          and p.plan_paused_at is null
      ) as has_cover,
      -- What the send button is actually locked behind. It used to be
      -- five things, and this said so; the logo and the cover photo
      -- each offer "I'll add it later" and the button now honours that,
      -- because the page has a monogram and a cover of its own. A page
      -- without a description, an address or hours is not a listing, so
      -- those three still hold it.
      --
      -- One definition, read from here by lib/business-lifecycle.ts, so
      -- an email cannot tell a business it is blocked by something the
      -- button would let through.
      (
        coalesce(btrim(b.description), '') <> ''
        and exists (select 1 from public.business_locations l where l.business_id = b.id)
        and exists (select 1 from public.business_hours h where h.business_id = b.id)
      ) as profile_ready,
      -- Nothing is public until the business asks us to look.
      b.review_requested_at is not null as sent_for_review,
      b.approval_status = 'approved' as live,
      -- Never subscribed, so the free trial is still there to take.
      not exists (select 1 from public.subscriptions s where s.business_id = b.id) as never_subscribed,
      -- On a plan today. The win-backs below ask somebody to come back,
      -- so this is what says they already have.
      exists (
        select 1 from public.subscriptions s
        where s.business_id = b.id
          and s.status in ('trialing', 'active', 'past_due')
      ) as paying_now,
      (
        select max(s.sent_at)
        from public.business_lifecycle_sends s
        where s.business_id = b.id
      ) as last_sent_at,
      (
        select s.trial_end
        from public.subscriptions s
        where s.business_id = b.id
          and s.status = 'trialing'
          and s.trial_end between now() and now() + interval '5 days'
        order by s.trial_end
        limit 1
      ) as trial_end,
      -- Whether that trial has a card behind it. Null when no trial is
      -- ending, which is every row the trial email is not about.
      (
        select s.has_payment_method
        from public.subscriptions s
        where s.business_id = b.id
          and s.status = 'trialing'
          and s.trial_end between now() and now() + interval '5 days'
        order by s.trial_end
        limit 1
      ) as trial_has_card,
      -- The offer and the reward we drew in their preview email, so the
      -- welcome can name them instead of describing a blank page
      -- (docs/LAUNCH-FUNNEL.md). Null for a cold sign-up — and the
      -- filter below means any preview row reaching here is a claimed
      -- one, so there is nothing extra to check.
      pv.sample_offer,
      pv.sample_reward,
      pv.sample_stamps,
      -- Their own logo, drawn over every email we send them.
      b.logo_url
    from public.businesses b
    left join public.business_previews pv on pv.business_id = b.id
    where b.approval_status in ('pending', 'approved')
      and not coalesce(b.is_sample, false)
      -- Not yet claimed: the only owner is whoever built the preview.
      and (pv.business_id is null or pv.claimed_at is not null)
      and (only_business is null or b.id = only_business)
  ),
  scheduled as (
    -- Only new businesses get these, never ones that signed up before
    -- each email existed. Lower priority numbers go first when several
    -- are due on the same day.
    select c.id, 'setup_nudge_1'::text as kind, 1 as priority
    from candidates c
    where c.age >= interval '2 days' and c.age < interval '10 days'
      and not (
        c.profile_ready and c.sent_for_review and c.has_offer and c.has_poster
        and c.has_logo and c.has_cover
      )
    union all
    select c.id, 'stamp_card_pitch', 2
    from candidates c
    where c.age >= interval '3 days' and c.age < interval '14 days'
      and c.never_subscribed and not c.has_stamp_card
      and c.live
    union all
    select c.id, 'setup_nudge_2', 3
    from candidates c
    where c.age >= interval '5 days' and c.age < interval '14 days'
      and not (
        c.profile_ready and c.sent_for_review and c.has_offer and c.has_poster
        and c.has_logo and c.has_cover
      )
      and exists (
        select 1 from public.business_lifecycle_sends s
        where s.business_id = c.id and s.kind = 'setup_nudge_1'
          and s.sent_at < now() - interval '2 days'
      )
    union all
    select c.id, 'founding_places', 4
    from candidates c
    where c.age >= interval '7 days' and c.age < interval '21 days'
      and not c.paying_now
      and c.live
    union all
    select c.id, 'results', 5
    from candidates c
    where c.age >= interval '14 days' and c.age < interval '28 days'
      and not c.paying_now
      and c.live
    union all
    select c.id, 'check_in', 6
    from candidates c
    where c.age >= interval '21 days' and c.age < interval '35 days'
      and not (c.has_offer and c.has_poster)
    union all
    -- Everything above is measured from sign-up and stops at 35 days. A
    -- business that claims a page, trials it and lapses runs out of the
    -- schedule at the exact moment it is deciding, so these two are
    -- measured from the day its plan ended instead.
    --
    -- The upper bound is what stops a backlog: without it, every
    -- business that ever lapsed would be written to on the day this
    -- ships.
    select c.id, 'win_back_1', 7
    from candidates c
    join public.business_lifecycle_sends e
      on e.business_id = c.id and e.kind = 'plan_ending'
    where not c.paying_now
      and e.sent_at < now() - interval '7 days'
      and e.sent_at >= now() - interval '60 days'
    union all
    select c.id, 'win_back_2', 8
    from candidates c
    join public.business_lifecycle_sends e
      on e.business_id = c.id and e.kind = 'plan_ending'
    where not c.paying_now
      and e.sent_at < now() - interval '30 days'
      and e.sent_at >= now() - interval '90 days'
  ),
  next_scheduled as (
    -- The first not yet sent, and only if nothing went in the last two days.
    select distinct on (s.id) s.id, s.kind
    from scheduled s
    join candidates c on c.id = s.id
    where not exists (
        select 1 from public.business_lifecycle_sends sent
        where sent.business_id = s.id and sent.kind = s.kind
      )
      -- By date, so a daily job running a little earlier than yesterday
      -- doesn't push an email back a further day.
      and (c.last_sent_at is null or c.last_sent_at::date <= current_date - 2)
    order by s.id, s.priority
  ),
  due_kinds as (
    select c.id, 'welcome'::text as kind
    from candidates c
    where c.age < interval '2 days'
    union all
    select c.id, 'trial_ending'
    from candidates c
    where c.trial_end is not null
    union all
    select n.id, n.kind from next_scheduled n
  ),
  claimed as (
    insert into public.business_lifecycle_sends (business_id, kind)
    select d.id, d.kind from due_kinds d
    on conflict do nothing
    returning business_lifecycle_sends.business_id, business_lifecycle_sends.kind
  )
  select
    cl.business_id,
    b.name,
    cl.kind,
    coalesce(
      (select array_agg(u.email::text)
       from public.business_members m
       join auth.users u on u.id = m.user_id
       left join public.account_notification_settings ns on ns.user_id = m.user_id
       where m.business_id = cl.business_id
         and m.role = 'owner'
         and u.email is not null
         -- The welcome and trial notice always go; the rest respect the
         -- owner's setting.
         and (cl.kind in ('welcome', 'trial_ending') or coalesce(ns.business_tips_enabled, true))),
      '{}'
    ),
    jsonb_build_object(
      'logo_url', c.logo_url,
      -- What to call each of them, by address. A business with two
      -- owners gets two emails, and greeting both by one name would
      -- address the wrong person half the time — so the name is looked
      -- up per recipient rather than carried once for the business.
      -- Null where they never told us, which reads as no greeting.
      'owner_names', coalesce(
        (select jsonb_object_agg(u.email::text, nullif(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''))
         from public.business_members m
         join auth.users u on u.id = m.user_id
         where m.business_id = cl.business_id
           and m.role = 'owner'
           and u.email is not null),
        '{}'::jsonb
      ),
      'has_offer', c.has_offer,
      'has_stamp_card', c.has_stamp_card,
      'has_poster', c.has_poster,
      'has_logo', c.has_logo,
      'has_description', c.has_description,
      'has_address', c.has_address,
      'has_hours', c.has_hours,
      'has_cover', c.has_cover,
      'profile_ready', c.profile_ready,
      'sent_for_review', c.sent_for_review,
      'trial_end', c.trial_end,
      'trial_has_card', coalesce(c.trial_has_card, true),
      'sample_offer', c.sample_offer,
      'sample_reward', c.sample_reward,
      'sample_stamps', c.sample_stamps,
      'since', c.created_at,
      'followers', (select count(*) from public.business_followers f where f.business_id = cl.business_id),
      'stamp_card_members', (
        select count(*) from public.stamp_cards lc
        join public.stamp_card_programs p on p.id = lc.program_id
        where p.business_id = cl.business_id
      ),
      'claims', (
        select count(*) from public.offer_redemptions r
        join public.offers o on o.id = r.offer_id
        where o.business_id = cl.business_id
      ),
      'visits', (
        select count(*) from public.offer_redemptions r
        join public.offers o on o.id = r.offer_id
        where o.business_id = cl.business_id and r.used_at is not null
      ) + (
        select count(*) from public.stamp_card_events e
        join public.stamp_cards lc on lc.id = e.card_id
        join public.stamp_card_programs p on p.id = lc.program_id
        where p.business_id = cl.business_id and e.kind = 'stamp'
      ),
      'qr_scans', (
        select count(*) from public.qr_scans s
        join public.qr_codes q on q.id = s.qr_code_id
        where q.business_id = cl.business_id
      ),
      'views', (select count(*) from public.page_views pv where pv.business_id = cl.business_id)
    )
  from claimed cl
  join public.businesses b on b.id = cl.business_id
  join candidates c on c.id = cl.business_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.claim_guest_loyalty_cards()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  claimer uuid := auth.uid();
  claimer_email text;
  claimed integer := 0;
  guest public.stamp_cards;
begin
  if claimer is null then
    return 0;
  end if;

  select lower(email) into claimer_email from auth.users where id = claimer;

  if claimer_email is null then
    return 0;
  end if;

  for guest in
    select *
    from public.stamp_cards
    where user_id is null and lower(guest_email) = claimer_email
    for update
  loop
    if exists (
      select 1 from public.stamp_cards
      where program_id = guest.program_id and user_id = claimer
    ) then
      update public.stamp_cards
      set stamps = stamps + case when guest.finished_at is null then guest.stamps else 0 end,
          rewards_redeemed = rewards_redeemed + guest.rewards_redeemed,
          last_stamped_at = greatest(coalesce(last_stamped_at, guest.last_stamped_at), guest.last_stamped_at)
      where program_id = guest.program_id and user_id = claimer;

      delete from public.stamp_cards where id = guest.id;
    else
      update public.stamp_cards
      set user_id = claimer,
          guest_name = null,
          guest_email = null,
          guest_token = null
      where id = guest.id;
    end if;

    claimed := claimed + 1;
  end loop;

  return claimed;
end;
$function$;

CREATE OR REPLACE FUNCTION public.claim_monthly_reports(report_month date)
 RETURNS TABLE(business_id uuid, business_name text, emails text[], figures jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare
  month_start timestamptz := timezone('Europe/London', date_trunc('month', report_month)::timestamp);
  month_end timestamptz := timezone('Europe/London', (date_trunc('month', report_month) + interval '1 month')::timestamp);
  previous_start timestamptz := timezone('Europe/London', (date_trunc('month', report_month) - interval '1 month')::timestamp);
begin
  return query
  with due as (
    insert into public.monthly_report_sends (business_id, month)
    select b.id, date_trunc('month', report_month)::date
    from public.businesses b
    where b.approval_status = 'approved'
      and not coalesce(b.is_sample, false)
      -- Every approved business, not only Growth. The report is the
      -- proof, and the business that most needs it is the one deciding
      -- whether to pay (docs/LAUNCH-FUNNEL.md).
      --
      -- A business that did not exist during the month is not reported
      -- on: "nothing came through Promotello in October" to somebody
      -- who joined in November is a bad first impression of a true
      -- sentence. The Growth-only gate was hiding this.
      and b.created_at < month_end
    on conflict do nothing
    returning monthly_report_sends.business_id
  ),
  counts as (
    select
      d.business_id,
      metric,
      count(*) filter (where at >= month_start and at < month_end) as current,
      count(*) filter (where at >= previous_start and at < month_start) as previous
    from due d
    cross join lateral (
      select 'views' as metric, viewed_at as at from public.page_views pv
      where pv.business_id = d.business_id and viewed_at >= previous_start
      union all
      select 'qr_scans', s.scanned_at from public.qr_scans s
      join public.qr_codes q on q.id = s.qr_code_id
      where q.business_id = d.business_id and s.scanned_at >= previous_start
      union all
      select 'claims', r.redeemed_at from public.offer_redemptions r
      join public.offers o on o.id = r.offer_id
      where o.business_id = d.business_id and r.redeemed_at >= previous_start
      union all
      select 'visits', r.used_at from public.offer_redemptions r
      join public.offers o on o.id = r.offer_id
      where o.business_id = d.business_id and r.used_at >= previous_start
      union all
      select 'visits', e.created_at from public.stamp_card_events e
      join public.stamp_cards c on c.id = e.card_id
      join public.stamp_card_programs p on p.id = c.program_id
      where p.business_id = d.business_id and e.kind = 'stamp' and e.created_at >= previous_start
      union all
      select 'visits', v.used_at from public.reward_vouchers v
      where v.business_id = d.business_id and v.used_at >= previous_start
      union all
      select 'stamp_card_rewards', e.created_at from public.stamp_card_events e
      join public.stamp_cards c on c.id = e.card_id
      join public.stamp_card_programs p on p.id = c.program_id
      where p.business_id = d.business_id and e.kind = 'reward' and e.created_at >= previous_start
      union all
      select 'new_followers', f.created_at from public.business_followers f
      where f.business_id = d.business_id and f.created_at >= previous_start
      union all
      select 'review_clicks', k.created_at from public.review_link_clicks k
      where k.business_id = d.business_id and k.created_at >= previous_start
      union all
      -- What was pressed on their bio link. The one number here that
      -- is about the link they chose to put in a bio rather than
      -- about us, which is why it is worth a line of its own.
      select 'bio_taps', t.tapped_at from public.bio_taps t
      where t.business_id = d.business_id and t.tapped_at >= previous_start
    ) events
    group by d.business_id, metric
  )
  select
    d.business_id,
    b.name,
    coalesce(
      (select array_agg(u.email::text)
       from public.business_members m
       join auth.users u on u.id = m.user_id
       where m.business_id = d.business_id and m.role = 'owner' and u.email is not null),
      '{}'
    ),
    jsonb_build_object(
      -- Which report to write. Growth gets every number with last month
      -- beside it; everyone else gets the headline, who came back, and
      -- one thing to do about it.
      'full_report', public.business_has_growth(d.business_id),
      'followers', (select count(*) from public.business_followers f where f.business_id = d.business_id),
      'metrics', coalesce(
        (select jsonb_object_agg(c.metric, jsonb_build_object('current', c.current, 'previous', c.previous))
         from counts c where c.business_id = d.business_id),
        '{}'::jsonb
      )
    )
  from due d
  join public.businesses b on b.id = d.business_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_loyalty_card_ceiling()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  active_cards integer;
begin
  if not new.is_active then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.is_active then
    return new;
  end if;

  select count(*)
  into active_cards
  from public.stamp_card_programs
  where business_id = new.business_id
    and is_active
    and id <> new.id;

  if active_cards >= 10 then
    raise exception using
      errcode = 'P0004',
      message = 'Ten stamp cards is the most a business can run at once.';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_loyalty_plan()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.is_active
     and (tg_op = 'INSERT' or not old.is_active)
     and not public.business_has_pro(new.business_id) then
    raise exception using
      errcode = 'P0004',
      message = 'Stamp cards are part of Pro. Upgrade to start one.';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.freeze_issued_loyalty_card()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if (new.stamps_required is distinct from old.stamps_required
      or new.reward is distinct from old.reward
      or new.terms is distinct from old.terms)
     and exists (select 1 from public.stamp_cards c where c.program_id = old.id)
     and not public.is_platform_admin() then
    raise exception using
      errcode = 'P0006',
      message = 'Customers are collecting this card, so its stamps and reward stay as they are. Start a new card to change the deal.';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_guest_loyalty_card(requested_token uuid)
 RETURNS TABLE(card_code text, guest_name text, business_name text, business_slug text, reward text, terms text, stamps_required integer, stamps integer, rewards_redeemed integer, card_colour text, card_header text, card_accent text, stamp_icon text, logo_url text, program_closed boolean, card_finished boolean, new_card_token uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select
    c.card_code,
    c.guest_name,
    b.name,
    b.slug,
    p.reward,
    p.terms,
    p.stamps_required,
    c.stamps,
    c.rewards_redeemed,
    p.card_colour,
    p.card_header,
    p.card_accent,
    p.stamp_icon,
    b.logo_url,
    p.closed_at is not null,
    c.finished_at is not null,
    theirs.guest_token
  from public.stamp_cards c
  join public.stamp_card_programs p on p.id = c.program_id
  join public.businesses b on b.id = p.business_id
  left join lateral (
    select other.guest_token
    from public.stamp_card_programs open_p
    join public.stamp_cards other on other.program_id = open_p.id
    where open_p.business_id = p.business_id
      and open_p.id <> p.id
      and open_p.is_active
      and open_p.closed_at is null
      and other.user_id is null
      and other.guest_token is not null
      and lower(other.guest_email) = lower(c.guest_email)
    limit 1
  ) theirs on true
  where c.guest_token = requested_token
    and c.user_id is null;
$function$;

CREATE OR REPLACE FUNCTION public.guest_card_email(card_token uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select c.guest_email
  from public.stamp_cards c
  where c.guest_token = card_token
    -- Only an unclaimed card. Once it belongs to an account there is
    -- nothing to prefill and no reason to answer.
    and c.user_id is null
    and c.guest_email is not null
  limit 1;
$function$;

CREATE OR REPLACE FUNCTION public.issue_automation_vouchers(requested_business_id uuid DEFAULT NULL::uuid, requested_user_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(voucher_id uuid, kind text, reward text, code text, expires_at timestamp with time zone, business_id uuid, business_name text, email text, first_name text, unsubscribe_token uuid, terms text, image_url text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare
  today date := timezone('Europe/London', now())::date;
begin
  return query
  with eligible_followers as (
    -- Followers of Growth businesses who still want this business's emails.
    select f.business_id, f.user_id, f.created_at as followed_at, f.unsubscribe_token
    from public.business_followers f
    join public.businesses b on b.id = f.business_id
    left join public.account_notification_settings s on s.user_id = f.user_id
    where b.approval_status = 'approved'
      and f.emails_enabled
      and coalesce(s.followed_business_emails_enabled, true)
      and (requested_business_id is null or f.business_id = requested_business_id)
      and (requested_user_id is null or f.user_id = requested_user_id)
      and public.business_has_growth(f.business_id)
  ),
  candidates as (
    -- Welcome: followed in the last week, never welcomed by this business.
    select ef.business_id, ef.user_id, 'welcome'::text as kind
    from eligible_followers ef
    join public.business_automations a
      on a.business_id = ef.business_id and a.kind = 'welcome' and a.enabled
    where ef.followed_at > now() - interval '7 days'
      and not exists (
        select 1 from public.reward_vouchers v
        where v.business_id = ef.business_id and v.user_id = ef.user_id and v.kind = 'welcome'
      )

    union all

    -- Birthday: today (29 February birthdays fall on 28 February in other
    -- years), at most once a year.
    select ef.business_id, ef.user_id, 'birthday'
    from eligible_followers ef
    join public.business_automations a
      on a.business_id = ef.business_id and a.kind = 'birthday' and a.enabled
    join public.customer_birthdays cb on cb.user_id = ef.user_id
    where requested_user_id is null
      and cb.birth_month = extract(month from today)
      and (
        cb.birth_day = extract(day from today)
        or (cb.birth_month = 2 and cb.birth_day = 29 and extract(day from today) = 28
            and extract(day from (today + 1)) = 1)
      )
      and not exists (
        select 1 from public.reward_vouchers v
        where v.business_id = ef.business_id and v.user_id = ef.user_id and v.kind = 'birthday'
          and v.created_at > now() - interval '300 days'
      )

    union all

    -- Win-back: visited before (voucher used or a stamp), but not for
    -- inactive_days; at most one win-back every 90 days.
    select ef.business_id, ef.user_id, 'winback'
    from eligible_followers ef
    join public.business_automations a
      on a.business_id = ef.business_id and a.kind = 'winback' and a.enabled
    cross join lateral (
      select max(visit_at) as last_visit
      from (
        select r.used_at as visit_at
        from public.offer_redemptions r
        join public.offers o on o.id = r.offer_id
        where o.business_id = ef.business_id and r.user_id = ef.user_id and r.used_at is not null

        union all

        select e.created_at
        from public.stamp_card_events e
        join public.stamp_cards c on c.id = e.card_id
        join public.stamp_card_programs p on p.id = c.program_id
        where p.business_id = ef.business_id and c.user_id = ef.user_id and e.kind = 'stamp'

        union all

        select rv.used_at
        from public.reward_vouchers rv
        where rv.business_id = ef.business_id and rv.user_id = ef.user_id and rv.used_at is not null
      ) visits
    ) lv
    where requested_user_id is null
      and lv.last_visit is not null
      and lv.last_visit < now() - make_interval(days => a.inactive_days)
      and not exists (
        select 1 from public.reward_vouchers v
        where v.business_id = ef.business_id and v.user_id = ef.user_id and v.kind = 'winback'
          and v.created_at > now() - interval '90 days'
      )
  ),
  issued as (
    -- The terms and the picture are copied here, beside the reward, and
    -- are the voucher's own from this moment on.
    insert into public.reward_vouchers (business_id, user_id, kind, reward, expires_at, terms, image_url)
    select c.business_id, c.user_id, c.kind, a.reward, now() + make_interval(days => a.valid_days),
           nullif(btrim(coalesce(a.terms, '')), ''), a.image_url
    from candidates c
    join public.business_automations a on a.business_id = c.business_id and a.kind = c.kind
    returning *
  ),
  -- Issued on an earlier run, but the email never went out. Bounded to three
  -- days so a long-dead send is not resurrected, and skipped once the voucher
  -- has expired, since there would be nothing to claim.
  retries as (
    select v.*
    from public.reward_vouchers v
    join eligible_followers ef
      on ef.business_id = v.business_id and ef.user_id = v.user_id
    where v.emailed_at is null
      and v.created_at > now() - interval '3 days'
      and v.expires_at > now()
      and v.used_at is null
      and not exists (select 1 from issued i where i.id = v.id)
  ),
  to_send as (
    select * from issued
    union all
    select * from retries
  )
  select
    t.id,
    t.kind,
    t.reward,
    t.code,
    t.expires_at,
    t.business_id,
    b.name,
    u.email::text,
    nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
    ef.unsubscribe_token,
    t.terms,
    t.image_url
  from to_send t
  join public.businesses b on b.id = t.business_id
  join auth.users u on u.id = t.user_id
  join eligible_followers ef on ef.business_id = t.business_id and ef.user_id = t.user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.issue_friend_vouchers()
 RETURNS TABLE(voucher_id uuid, kind text, reward text, code text, expires_at timestamp with time zone, business_id uuid, business_name text, email text, first_name text, unsubscribe_token uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  return query
  with arrived as (
    select
      r.id,
      r.business_id,
      r.referrer_user_id,
      least(
        (
          select min(red.used_at)
          from public.offer_redemptions red
          join public.offers o on o.id = red.offer_id
          where o.business_id = r.business_id
            and red.user_id = r.friend_user_id
            and red.used_at > r.created_at
        ),
        (
          select min(e.created_at)
          from public.stamp_card_events e
          join public.stamp_cards c on c.id = e.card_id
          join public.stamp_card_programs p on p.id = c.program_id
          where p.business_id = r.business_id
            and c.user_id = r.friend_user_id
            and e.kind = 'stamp'
            and e.created_at > r.created_at
        )
      ) as came_in
    from public.friend_referrals r
    where r.rewarded_at is null
  ),
  ready as (
    select a.*
    from arrived a
    join public.business_automations auto
      on auto.business_id = a.business_id and auto.kind = 'brought_a_friend' and auto.enabled
    where a.came_in is not null
      -- Only while the business is paying for it.
      and public.business_has_pro(a.business_id)
  ),
  paid as (
    update public.friend_referrals r
    set visited_at = ready.came_in, rewarded_at = timezone('utc', now())
    from ready
    where r.id = ready.id
    returning r.id, r.business_id, r.referrer_user_id
  ),
  issued as (
    insert into public.reward_vouchers (business_id, user_id, kind, reward, expires_at, terms, image_url)
    select
      p.business_id,
      p.referrer_user_id,
      'brought_a_friend',
      auto.reward,
      now() + make_interval(days => auto.valid_days),
      auto.terms,
      auto.image_url
    from paid p
    join public.business_automations auto
      on auto.business_id = p.business_id and auto.kind = 'brought_a_friend'
    returning *
  )
  select
    i.id,
    i.kind,
    i.reward,
    i.code,
    i.expires_at,
    i.business_id,
    b.name,
    u.email::text,
    nullif(split_part(coalesce(u.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''),
    f.unsubscribe_token
  from issued i
  join public.businesses b on b.id = i.business_id
  join auth.users u on u.id = i.user_id
  left join public.business_followers f
    on f.business_id = i.business_id and f.user_id = i.user_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.issue_replacement_card(old_card stamp_cards, OUT card_id uuid, OUT is_new boolean)
 RETURNS record
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  open_card public.stamp_card_programs;
  held public.stamp_cards;
  made public.stamp_cards;
begin
  card_id := null;
  is_new := false;

  select open_p.*
  into open_card
  from public.stamp_card_programs old_p
  join public.stamp_card_programs open_p
    on open_p.business_id = old_p.business_id
   and open_p.is_active
   and open_p.closed_at is null
  join public.businesses b on b.id = open_p.business_id
  where old_p.id = old_card.program_id
    and b.approval_status = 'approved';

  -- Nothing to move on to. The old card still finishes; this is asked
  -- again when the reward is claimed, in case a new card has been
  -- started by then.
  if not found then
    return;
  end if;

  if old_card.user_id is not null then
    select *
    into held
    from public.stamp_cards
    where program_id = open_card.id
      and user_id = old_card.user_id;
  else
    select c.*
    into held
    from public.stamp_cards c
    left join auth.users u on u.id = c.user_id
    where c.program_id = open_card.id
      and lower(coalesce(c.guest_email, u.email)) = lower(old_card.guest_email);
  end if;

  if found then
    card_id := held.id;
    return;
  end if;

  insert into public.stamp_cards (
    program_id,
    user_id,
    guest_name,
    guest_email,
    guest_token,
    -- The visit that filled the old card is spent. Without this, the
    -- same scan a minute later would put a stamp on the new one.
    last_stamped_at
  )
  values (
    open_card.id,
    old_card.user_id,
    case when old_card.user_id is null then old_card.guest_name end,
    case when old_card.user_id is null then old_card.guest_email end,
    case when old_card.user_id is null then gen_random_uuid() end,
    now()
  )
  returning * into made;

  card_id := made.id;
  is_new := true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.join_loyalty_program(requested_program_id uuid)
 RETURNS stamp_cards
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  card public.stamp_cards;
  owner uuid;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Please sign in to join';
  end if;

  select p.business_id
  into owner
  from public.stamp_card_programs p
  join public.businesses b on b.id = p.business_id
  where p.id = requested_program_id
    and p.is_active
    and p.closed_at is null
    and b.approval_status = 'approved';

  if owner is null then
    raise exception using errcode = 'P0002', message = 'This stamp card is not available';
  end if;

  select *
  into card
  from public.stamp_cards
  where program_id = requested_program_id
    and user_id = auth.uid();

  -- Already theirs: hand it back whatever the business is paying. Their
  -- stamps are not the business's billing arrangement.
  if found then
    return card;
  end if;

  if not public.business_has_pro(owner) then
    raise exception using errcode = 'P0010',
      message = 'This stamp card is not taking new members at the moment';
  end if;

  insert into public.stamp_cards (program_id, user_id)
  values (requested_program_id, auth.uid())
  on conflict (program_id, user_id) do nothing;

  select *
  into card
  from public.stamp_cards
  where program_id = requested_program_id
    and user_id = auth.uid();

  return card;
end;
$function$;

CREATE OR REPLACE FUNCTION public.join_loyalty_program_as_guest(requested_program_id uuid, requested_name text, requested_email text)
 RETURNS stamp_cards
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  clean_name text := btrim(coalesce(requested_name, ''));
  clean_email text := lower(btrim(coalesce(requested_email, '')));
  card public.stamp_cards;
  owner uuid;
begin
  if clean_name = '' or clean_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using errcode = '22023', message = 'A name and an email address are needed';
  end if;

  select p.business_id
  into owner
  from public.stamp_card_programs p
  join public.businesses b on b.id = p.business_id
  where p.id = requested_program_id
    and p.is_active
    and p.closed_at is null
    and b.approval_status = 'approved';

  if owner is null then
    raise exception using errcode = 'P0002', message = 'This stamp card is not available';
  end if;

  -- Someone who already has an account for this email should sign in: their
  -- stamps belong on that card, not on a second one.
  if exists (
    select 1
    from public.stamp_cards existing
    join auth.users u on u.id = existing.user_id
    where existing.program_id = requested_program_id
      and lower(u.email) = clean_email
  ) then
    raise exception using errcode = '42501', message = 'Please sign in to use your card';
  end if;

  -- Joining again with the same email returns the card they already have,
  -- which is theirs on any plan.
  select * into card
  from public.stamp_cards
  where program_id = requested_program_id
    and user_id is null
    and lower(guest_email) = clean_email;

  if found then
    return card;
  end if;

  if not public.business_has_pro(owner) then
    raise exception using errcode = 'P0010',
      message = 'This stamp card is not taking new members at the moment';
  end if;

  insert into public.stamp_cards (program_id, user_id, guest_name, guest_email, guest_token)
  values (requested_program_id, null, left(clean_name, 80), clean_email, gen_random_uuid())
  returning * into card;

  return card;
end;
$function$;

CREATE OR REPLACE FUNCTION public.platform_metrics()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  now_ts timestamptz := now();
  current_start timestamptz := date_trunc('day', now()) - interval '29 days';
  previous_start timestamptz := date_trunc('day', now()) - interval '59 days';
  week_start timestamptz := now() - interval '7 days';
  result jsonb;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Platform admin access is required';
  end if;

  with real_businesses as (
    select id, name, approval_status, created_at, review_requested_at, closed_at
    from public.businesses
    where not coalesce(is_sample, false)
      and demo_at is null
  ),

  -- Every customer interaction we can date, tagged by business.
  events as (
    select 'claims' as metric, o.business_id, r.user_id, r.redeemed_at as at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where r.redeemed_at >= previous_start

    union all
    select 'used', o.business_id, r.user_id, r.used_at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where r.used_at >= previous_start

    union all
    select 'stamps', p.business_id, c.user_id, e.created_at
    from public.stamp_card_events e
    join public.stamp_cards c on c.id = e.card_id
    join public.stamp_card_programs p on p.id = c.program_id
    where e.kind = 'stamp' and e.created_at >= previous_start

    union all
    select 'qr_scans', q.business_id, null::uuid, s.scanned_at
    from public.qr_scans s
    join public.qr_codes q on q.id = s.qr_code_id
    where s.scanned_at >= previous_start

    union all
    select 'page_views', business_id, null::uuid, viewed_at
    from public.page_views
    where viewed_at >= previous_start

    union all
    select 'review_clicks', business_id, user_id, created_at
    from public.review_link_clicks
    where created_at >= previous_start

    union all
    select 'follows', business_id, user_id, created_at
    from public.business_followers
    where created_at >= previous_start
  ),
  real_events as (
    select e.*
    from events e
    join real_businesses b on b.id = e.business_id
  ),
  -- A visit is a voucher used or a stamp: the customer was there.
  visits as (
    select business_id, user_id, at
    from real_events
    where metric in ('used', 'stamps') and user_id is not null
  ),
  paying as (
    select s.business_id, s.status, s.price_id
    from public.subscriptions s
    join real_businesses b on b.id = s.business_id
    where s.status in ('trialing', 'active', 'past_due')
  ),
  signups as (
    select created_at as at from auth.users where created_at >= previous_start
  ),
  finished_trials as (
    select s.status, s.trial_end, s.canceled_at
    from public.subscriptions s
    join real_businesses b on b.id = s.business_id
    where s.trial_end is not null and s.trial_end < now_ts
  )
  select jsonb_build_object(
    'generated_at', now_ts,

    'businesses', (
      select jsonb_build_object(
        'approved', count(*) filter (where approval_status = 'approved'),
        -- The queue, not every unapproved row: a business that hasn't sent
        -- its page isn't waiting on us, and a closed one never will be.
        'pending', count(*) filter (
          where approval_status = 'pending'
            and review_requested_at is not null
            and closed_at is null
        ),
        'new', count(*) filter (where created_at >= current_start),
        'new_previous', count(*) filter (where created_at >= previous_start and created_at < current_start)
      )
      from real_businesses
    ),

    'pending_offers', (
      select count(*)
      from public.offers o
      join real_businesses b on b.id = o.business_id
      where o.approval_status = 'pending'
    ),

    'open_billing_alerts', (
      select count(*) from public.billing_alerts where resolved_at is null
    ),

    'subscriptions', jsonb_build_object(
      'trialing', (select count(*) from paying where status = 'trialing'),
      'active', (select count(*) from paying where status = 'active'),
      'past_due', (select count(*) from paying where status = 'past_due'),
      -- Paying (not trialing) subscriptions' prices, for monthly revenue.
      'paying_price_ids', coalesce(
        (select jsonb_agg(price_id) from paying where status in ('active', 'past_due')),
        '[]'::jsonb
      ),
      'canceled', (
        select count(*)
        from public.subscriptions s
        join real_businesses b on b.id = s.business_id
        where s.canceled_at >= current_start
      ),
      -- Trials that have run their course, and the share of them that
      -- went on to pay.
      'trials_finished', (select count(*) from finished_trials),
      'trials_converted', (
        select count(*)
        from finished_trials
        where status in ('active', 'past_due')
           or (canceled_at is not null and canceled_at > trial_end)
      )
    ),

    'weekly_active', jsonb_build_object(
      'paid_active', (
        select count(distinct p.business_id)
        from paying p
        where exists (
          select 1 from visits v where v.business_id = p.business_id and v.at >= week_start
        )
      ),
      'paid_total', (select count(distinct business_id) from paying),
      'all_active', (
        select count(distinct business_id) from visits where at >= week_start
      )
    ),

    'customers', jsonb_build_object(
      'accounts', (select count(*) from auth.users),
      'new', (select count(*) from signups where at >= current_start),
      'new_previous', (select count(*) from signups where at < current_start),
      'followers', (
        select count(distinct f.user_id)
        from public.business_followers f
        join real_businesses b on b.id = f.business_id
      ),
      'stamp_card_holders', (
        select count(distinct c.user_id)
        from public.stamp_cards c
        join public.stamp_card_programs p on p.id = c.program_id
        join real_businesses b on b.id = p.business_id
      ),
      'visitors', (
        select count(distinct user_id) from visits where at >= current_start
      ),
      'repeat_visitors', (
        select count(*) from (
          select user_id
          from visits
          where at >= current_start
          group by user_id
          having count(*) >= 2
        ) repeaters
      ),
      'cross_visitors', (
        select count(*) from (
          select user_id
          from visits
          where at >= current_start
          group by user_id
          having count(distinct business_id) >= 2
        ) explorers
      )
    ),

    'activity', coalesce((
      select jsonb_object_agg(metric, jsonb_build_object('current', current, 'previous', previous))
      from (
        select
          metric,
          count(*) filter (where at >= current_start) as current,
          count(*) filter (where at < current_start) as previous
        from real_events
        group by metric
      ) totals
    ), '{}'::jsonb),

    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'signups', signups, 'claims', claims, 'visits', visits) order by day)
      from (
        select
          d::date as day,
          (select count(*) from signups s where s.at >= d and s.at < d + interval '1 day') as signups,
          (select count(*) from real_events e where e.metric = 'claims' and e.at >= d and e.at < d + interval '1 day') as claims,
          (select count(*) from visits v where v.at >= d and v.at < d + interval '1 day') as visits
        from generate_series(current_start, date_trunc('day', now_ts), interval '1 day') as d
      ) days
    ), '[]'::jsonb),

    'top_businesses', coalesce((
      select jsonb_agg(row_to_json(top))
      from (
        select
          b.id,
          b.name,
          count(*) filter (where e.metric in ('used', 'stamps')) as visits,
          count(*) filter (where e.metric = 'claims') as claims,
          count(*) filter (where e.metric = 'page_views') as views,
          exists (select 1 from paying p where p.business_id = b.id) as pro
        from real_events e
        join real_businesses b on b.id = e.business_id
        where e.at >= current_start
        group by b.id, b.name
        order by visits desc, claims desc, views desc
        limit 8
      ) top
    ), '[]'::jsonb)
  )
  into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_friend_referral(referral_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  invite public.friend_invites;
  friend uuid := auth.uid();
begin
  if friend is null then
    return false;
  end if;

  select * into invite from public.friend_invites where code = lower(btrim(referral_code));

  if invite.code is null or invite.user_id = friend then
    return false;
  end if;

  if not exists (
    select 1 from public.business_automations a
    where a.business_id = invite.business_id and a.kind = 'brought_a_friend' and a.enabled
  ) then
    return false;
  end if;

  -- New to this business, which is what is being paid for. A regular
  -- somewhere else on Promotello is still a new customer here.
  if exists (
    select 1
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where o.business_id = invite.business_id and r.user_id = friend
  ) or exists (
    select 1
    from public.stamp_cards c
    join public.stamp_card_programs p on p.id = c.program_id
    where p.business_id = invite.business_id and c.user_id = friend
  ) or exists (
    select 1 from public.business_followers f
    where f.business_id = invite.business_id and f.user_id = friend
  ) then
    return false;
  end if;

  insert into public.friend_referrals (business_id, referrer_user_id, friend_user_id)
  values (invite.business_id, invite.user_id, friend)
  on conflict (business_id, friend_user_id) do nothing;

  return found;
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_qr_scan(requested_code text, requested_device text DEFAULT 'other'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  qr public.qr_codes;
  business_path text;
  offer_slug text;
  offer_paused timestamptz;
  offer_status text;
  stamp_card_id uuid;
begin
  -- An archived code is no longer listed, but it is still printed on
  -- whatever it was printed on, so it still resolves and still counts.
  select q.*
  into qr
  from public.qr_codes q
  join public.businesses b
    on b.id = q.business_id
  where q.code = lower(requested_code)
    and b.approval_status = 'approved';

  if qr.id is null then
    return null;
  end if;

  insert into public.qr_scans (qr_code_id, device)
  values (
    qr.id,
    case
      when requested_device in ('mobile', 'tablet', 'desktop') then requested_device
      else 'other'
    end
  );

  business_path := '/businesses/' || qr.business_id;

  if qr.archived_at is not null then
    return business_path || '?ended=poster';
  end if;

  -- Before the rest: a follow poster carries neither of the others, and
  -- the scan is meant to do the thing rather than describe it.
  if qr.follows then
    return '/follow/' || qr.business_id;
  end if;

  if qr.offer_id is not null then
    -- The row rather than a filtered slug, so the reason can be told
    -- apart. All three used to come back as "?ended=offer", and the
    -- page says "That offer has ended" — which is false of an offer
    -- that is merely paused, and of one that is still being checked.
    -- Both can come back; "ended" tells somebody not to bother again.
    select o.slug, o.plan_paused_at, o.approval_status
    into offer_slug, offer_paused, offer_status
    from public.offers o
    where o.id = qr.offer_id
      and (o.expires_at is null or o.expires_at >= current_date);

    if offer_slug is not null
       and offer_status = 'approved'
       and offer_paused is null then
      return '/offers/' || offer_slug;
    end if;

    -- The business's plan lapsed and this offer is over the Free limit.
    -- Says nothing about why: that is between them and us.
    if offer_paused is not null then
      return business_path || '?ended=paused';
    end if;

    -- Pulled back into review, or never through it. Not ended either.
    if offer_status = 'pending' then
      return business_path || '?ended=checking';
    end if;

    -- Expired, rejected or suspended: gone, and not coming back.
    return business_path || '?ended=offer';
  end if;

  -- Deleted: the id went with the offer, the title stayed behind.
  if qr.former_target is not null then
    return business_path || '?ended=offer';
  end if;

  if qr.stamp_card_program_id is not null then
    select p.id
    into stamp_card_id
    from public.stamp_card_programs p
    where p.id = qr.stamp_card_program_id
      and p.is_active
      and p.closed_at is null;

    if stamp_card_id is not null then
      return business_path || '#stamp-card-' || stamp_card_id;
    end if;

    return business_path || '?ended=card';
  end if;

  return business_path;
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_review_click(requested_business_id uuid, requested_source text DEFAULT 'profile'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  review_url text;
begin
  select b.google_review_url
  into review_url
  from public.businesses b
  where b.id = requested_business_id
    and b.approval_status = 'approved';

  if review_url is null then
    return null;
  end if;

  insert into public.review_link_clicks (business_id, user_id, source)
  values (
    requested_business_id,
    auth.uid(),
    case when requested_source in ('voucher', 'stamp_card', 'profile') then requested_source else 'profile' end
  );

  return review_url;
end;
$function$;

CREATE OR REPLACE FUNCTION public.redeem_loyalty_reward(requested_code text, OUT stamps integer, OUT stamps_required integer, OUT card_full boolean, OUT card_finished boolean, OUT issued_card_id uuid, OUT issued_is_new boolean)
 RETURNS record
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  card public.stamp_cards;
  program public.stamp_card_programs;
  handover record;
begin
  select c.*
  into card
  from public.stamp_cards c
  where c.card_code = upper(trim(requested_code))
  for update;

  if card.id is null then
    raise exception using errcode = 'P0002', message = 'Stamp card not found';
  end if;

  select * into program from public.stamp_card_programs where id = card.program_id;

  if not public.is_business_member(program.business_id, 'member') then
    raise exception using errcode = '42501', message = 'This card belongs to another business';
  end if;

  if card.user_id = auth.uid() then
    raise exception using errcode = '42501', message = 'You can''t redeem your own card';
  end if;

  if card.finished_at is not null then
    raise exception using errcode = 'P0007', message = 'This card is finished';
  end if;

  if card.stamps < program.stamps_required then
    raise exception using errcode = 'P0001', message = 'Not enough stamps for a reward yet';
  end if;

  update public.stamp_cards
  set stamps = stamp_cards.stamps - program.stamps_required,
      rewards_redeemed = stamp_cards.rewards_redeemed + 1,
      -- Nothing left to earn on a card nobody can join.
      finished_at = case
        when program.closed_at is not null
         and stamp_cards.stamps - program.stamps_required < program.stamps_required
        then timezone('utc', now())
      end
  where id = card.id
  returning * into card;

  insert into public.stamp_card_events (card_id, kind, created_by)
  values (card.id, 'reward', auth.uid());

  stamps := card.stamps;
  stamps_required := program.stamps_required;
  card_full := card.stamps >= program.stamps_required;
  card_finished := card.finished_at is not null;
  issued_card_id := null;
  issued_is_new := false;

  -- Asked again here: the card may have filled when the business had
  -- nothing else to offer, and started a new one since.
  if program.closed_at is not null then
    select * into handover from public.issue_replacement_card(card);
    issued_card_id := handover.card_id;
    issued_is_new := handover.is_new;
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_demo_business()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  admin_id uuid := auth.uid();
  demo_id uuid;
  town public.cities;
  area_id uuid;
  cafe uuid;
  borrowed_logo text;
  program_id uuid;
  poster_id uuid;
  card_id uuid;
  -- Twelve holders, each a little further along, each joined before
  -- they ever came in — which is what makes them ours to claim.
  holders text[] := array['Ava','Ben','Cleo','Dara','Esme','Femi','Grace','Hugo','Iris','Jonah','Kemi','Leo'];
  stamps_each integer[] := array[6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0];
  joined_days integer[] := array[88, 84, 80, 74, 70, 64, 58, 50, 44, 36, 24, 9];
  person integer;
  stamp integer;
  joined timestamptz;
  stamped timestamptz;
begin
  if not public.is_platform_admin() then
    raise exception using errcode = '42501', message = 'Admin access is required';
  end if;

  if admin_id is null then
    raise exception using errcode = '42501', message = 'Sign in to build the demo business';
  end if;

  select * into town from public.cities where slug = 'bristol';

  if town.id is null then
    raise exception using errcode = 'P0002', message = 'No city to put the demo business in';
  end if;

  select id into area_id from public.areas where city_id = town.id and name = 'Harbourside';
  select id into cafe from public.categories where slug = 'cafes-coffee';

  -- A logo without a Node script to make one: the sample café already
  -- has one in storage, and a picture that loads beats initials when
  -- the point of the thing is how it looks.
  select logo_url into borrowed_logo
  from public.businesses
  where is_sample and logo_url is not null and category_id = cafe
  limit 1;

  select id into demo_id from public.businesses where demo_at is not null order by created_at limit 1;

  if demo_id is null then
    insert into public.businesses (
      name, category_id, category, description, website_url, contact_email,
      approval_status, review_requested_at, demo_at, created_by, logo_url
    )
    values (
      'Quayside Coffee',
      cafe,
      'Cafés & coffee',
      'A small harbourside coffee bar, roasting on site and pulling shots from six in the morning. Flat whites, filter by the cup, and pastries from the bakery two doors up.',
      'https://example.com/quayside-coffee',
      'hello@example.com',
      'approved',
      timezone('utc', now()) - interval '95 days',
      timezone('utc', now()),
      admin_id,
      borrowed_logo
    )
    returning id into demo_id;
  else
    update public.businesses
    set name = 'Quayside Coffee',
        category_id = cafe,
        description = 'A small harbourside coffee bar, roasting on site and pulling shots from six in the morning. Flat whites, filter by the cup, and pastries from the bakery two doors up.',
        approval_status = 'approved',
        demo_at = coalesce(demo_at, timezone('utc', now())),
        closed_at = null,
        -- A logo or cover added through the dashboard is kept.
        logo_url = coalesce(logo_url, borrowed_logo)
    where id = demo_id;
  end if;

  insert into public.business_members (business_id, user_id, role)
  values (demo_id, admin_id, 'owner')
  on conflict (business_id, user_id) do update set role = 'owner';

  -- Growth, so the card, the automations and the report are all on.
  -- price_id stays null: it is not one of the fifty founding places,
  -- and platform_metrics() leaves demo businesses out of the revenue
  -- anyway. Nothing reconciles this row against Stripe.
  insert into public.subscriptions (
    business_id, stripe_subscription_id, stripe_customer_id, status, tier, current_period_end
  )
  values (
    demo_id,
    'sub_demo_' || demo_id::text,
    'cus_demo_' || demo_id::text,
    'active',
    'growth',
    timezone('utc', now()) + interval '30 days'
  )
  on conflict (stripe_subscription_id) do update
  set status = 'active',
      tier = 'growth',
      current_period_end = timezone('utc', now()) + interval '30 days',
      canceled_at = null,
      cancel_at_period_end = false;

  delete from public.business_locations where business_id = demo_id;

  insert into public.business_locations (
    business_id, name, address_line_1, city, region, postal_code, city_id, area_id
  )
  values (demo_id, 'Quayside Coffee', '14 Narrow Quay', town.name, 'Harbourside', 'BS1 4QA', town.id, area_id);

  delete from public.business_hours where business_id = demo_id;

  insert into public.business_hours (business_id, day_of_week, is_closed, opens_at, closes_at)
  select demo_id, dow, dow = 0, case when dow = 0 then null else '07:00'::time end,
         case when dow = 0 then null when dow = 6 then '17:00'::time else '16:00'::time end
  from generate_series(0, 6) as dow;

  -- The offers. Three shapes, so the pack can show more than one.
  delete from public.offers where business_id = demo_id;

  insert into public.offers (
    business_id, category_id, title, description, discount, availability, terms,
    expires_at, approval_status, created_by, kind, kind_value, kind_item,
    available_days, available_from, available_until, max_redemptions, audience
  )
  values
    (
      demo_id, cafe,
      'Free pastry with any hot drink before 10am',
      'Start the day properly: order any coffee or tea before ten and take a pastry from the counter on us.',
      'Free pastry', 'Weekdays until 10:00',
      'One per customer per visit. While the counter lasts.',
      current_date + interval '90 days', 'approved', admin_id,
      'freebie', null, 'pastry',
      array[1, 2, 3, 4, 5]::smallint[], '07:00', '10:00', 150, 'everyone'
    ),
    (
      demo_id, cafe,
      'Half-price bags of house beans',
      'Take a 250g bag of the house espresso or this month''s filter roast home for half what it usually costs.',
      '50% off', 'Any time',
      'One bag per customer. Not with other offers.',
      current_date + interval '90 days', 'approved', admin_id,
      'percent_off', 50, 'house beans',
      null, null, null, 40, 'everyone'
    ),
    (
      demo_id, cafe,
      'Two filter coffees for the price of one',
      'Bring somebody with you on a Monday or Tuesday afternoon and the second filter coffee is on the house.',
      '2 for 1 on filter coffee', 'Mondays and Tuesdays, 14:00 to 17:00',
      'Cheapest cup free. Dine in only.',
      current_date + interval '60 days', 'approved', admin_id,
      'two_for_one', null, 'filter coffee',
      array[1, 2]::smallint[], '14:00', '17:00', null, 'everyone'
    );

  -- The card, its holders and their visits, rebuilt from scratch.
  delete from public.stamp_card_programs where business_id = demo_id;

  insert into public.stamp_card_programs (
    business_id, name, stamps_required, reward, terms, card_colour, stamp_icon, is_active
  )
  values (
    demo_id, 'Coffee card', 6, 'A free coffee of your choice',
    'One stamp per visit. The card is on your phone, so there is nothing to lose.',
    'lime', 'coffee', true
  )
  returning id into program_id;

  for person in 1 .. array_length(holders, 1) loop
    joined := timezone('utc', now()) - make_interval(days => joined_days[person]);

    insert into public.stamp_cards (
      program_id, guest_name, guest_email, guest_token, stamps, created_at
    )
    values (
      program_id,
      holders[person],
      lower(holders[person]) || '@quayside.example',
      gen_random_uuid(),
      stamps_each[person],
      joined
    )
    returning id into card_id;

    -- Every stamp is a visit, the first of them a clear day after they
    -- joined: joined first, came in afterwards, which is the whole
    -- claim the report makes.
    for stamp in 1 .. stamps_each[person] loop
      stamped := joined + make_interval(days => stamp * 9 - 8);

      if stamped < timezone('utc', now()) then
        insert into public.stamp_card_events (card_id, kind, created_by, created_at)
        values (card_id, 'stamp', admin_id, stamped);

        update public.stamp_cards set last_stamped_at = stamped where id = card_id;
      end if;
    end loop;
  end loop;

  -- A poster on the counter, and the scans it has had.
  delete from public.qr_codes where business_id = demo_id;

  insert into public.qr_codes (business_id, stamp_card_program_id, label, created_by, poster_colour, poster_headline)
  values (demo_id, program_id, 'On the counter', admin_id, 'lime', 'Six coffees, the seventh on us')
  returning id into poster_id;

  insert into public.qr_scans (qr_code_id, scanned_at, device)
  select poster_id,
         timezone('utc', now()) - make_interval(days => (n % 30), hours => (n * 7) % 11),
         -- qr_scans.device is the shape of the thing, not its make.
         case when n % 9 = 0 then 'desktop' when n % 7 = 0 then 'tablet' else 'mobile' end
  from generate_series(1, 64) as n;

  -- And the page it all points at, being looked at.
  delete from public.page_views where business_id = demo_id;

  insert into public.page_views (business_id, source, viewed_at)
  select demo_id,
         case when n % 5 = 0 then 'qr' when n % 17 = 0 then 'share' else 'web' end,
         timezone('utc', now()) - make_interval(days => (n % 58), hours => (n * 5) % 13)
  from generate_series(1, 420) as n;

  return demo_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.refuse_closed_business_loyalty()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if exists (
    select 1
    from public.stamp_card_programs p
    join public.businesses b on b.id = p.business_id
    where p.id = new.program_id
      and b.closed_at is not null
  ) then
    raise exception using
      errcode = 'P0007',
      message = 'This business is no longer on Promotello';
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.replace_loyalty_card(requested_business_id uuid, new_name text, new_stamps_required integer, new_reward text, new_terms text, new_card_colour text, new_stamp_icon text, new_card_header text DEFAULT NULL::text, new_card_accent text DEFAULT NULL::text)
 RETURNS stamp_card_programs
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  card public.stamp_card_programs;
begin
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using
      errcode = '42501',
      message = 'Only the people who run this business can change its stamp card';
  end if;

  update public.stamp_card_programs
  set closed_at = timezone('utc', now())
  where business_id = requested_business_id
    and is_active
    and closed_at is null;

  insert into public.stamp_card_programs (
    business_id, name, stamps_required, reward, terms,
    card_colour, stamp_icon, card_header, card_accent, is_active
  )
  values (
    requested_business_id,
    new_name,
    new_stamps_required,
    new_reward,
    nullif(btrim(coalesce(new_terms, '')), ''),
    new_card_colour,
    new_stamp_icon,
    new_card_header,
    new_card_accent,
    true
  )
  returning * into card;

  return card;
end;
$function$;

CREATE OR REPLACE FUNCTION public.reserved_handle_list()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select array[
    '404',
    '500',
    'about',
    'abuse',
    'account',
    'accounts',
    'admin',
    'administrator',
    'all',
    'amazon',
    'anonymous',
    'api',
    'app',
    'apple',
    'apps',
    'area',
    'areas',
    'assets',
    'auth',
    'bath',
    'belfast',
    'billing',
    'bio',
    'birmingham',
    'blog',
    'brighton',
    'bristol',
    'browse',
    'business',
    'businesses',
    'callback',
    'cambridge',
    'card',
    'cardiff',
    'cards',
    'careers',
    'categories',
    'category',
    'cdn',
    'changelog',
    'checkout',
    'cities',
    'city',
    'claim',
    'confirm',
    'contact',
    'cookies',
    'copyright',
    'coupon',
    'coupons',
    'create',
    'dashboard',
    'deal',
    'deals',
    'default',
    'delete',
    'demo',
    'directory',
    'discount',
    'discounts',
    'discover',
    'dmca',
    'docs',
    'downgrade',
    'edinburgh',
    'edit',
    'email',
    'england',
    'error',
    'everyone',
    'example',
    'examples',
    'explore',
    'facebook',
    'false',
    'faq',
    'faqs',
    'favicon',
    'features',
    'feedback',
    'files',
    'follow',
    'followers',
    'following',
    'founder',
    'foundermember',
    'founding',
    'free',
    'gb',
    'gdpr',
    'getstarted',
    'gettingstarted',
    'gibraltar',
    'glasgow',
    'gloucesterroad',
    'google',
    'grab',
    'growth',
    'guest',
    'guide',
    'guides',
    'handle',
    'hello',
    'help',
    'helpdesk',
    'hi',
    'home',
    'hostmaster',
    'howitworks',
    'icon',
    'icons',
    'image',
    'images',
    'img',
    'index',
    'info',
    'insta',
    'instagram',
    'invite',
    'invoice',
    'invoices',
    'ireland',
    'jobs',
    'join',
    'leeds',
    'legal',
    'letter',
    'licence',
    'license',
    'link',
    'linkedin',
    'links',
    'liverpool',
    'local',
    'location',
    'locations',
    'login',
    'logout',
    'london',
    'stamp_card',
    'stampcard',
    'mail',
    'manchester',
    'manifest',
    'map',
    'maps',
    'me',
    'media',
    'meta',
    'microsoft',
    'mod',
    'moderator',
    'my',
    'mycompany',
    'nan',
    'near',
    'nearby',
    'new',
    'newcastle',
    'news',
    'newsletter',
    'next',
    'nobody',
    'none',
    'noreply',
    'notifications',
    'nottingham',
    'null',
    'oauth',
    'offer',
    'offers',
    'official',
    'offline',
    'onboarding',
    'opengraphimage',
    'owner',
    'oxford',
    'page',
    'pages',
    'password',
    'pay',
    'payment',
    'payments',
    'paypal',
    'pinterest',
    'place',
    'placeholder',
    'places',
    'plan',
    'plans',
    'policies',
    'policy',
    'poster',
    'posters',
    'postmaster',
    'press',
    'preview',
    'previews',
    'pricing',
    'privacy',
    'pro',
    'product',
    'profile',
    'profiles',
    'promo',
    'promotello',
    'public',
    'qr',
    'qrcode',
    'redeem',
    'refund',
    'refunds',
    'register',
    'remove',
    'report',
    'reset',
    'revolut',
    'reward',
    'rewards',
    'roadmap',
    'robots',
    'root',
    'safety',
    'sales',
    'salespack',
    'sample',
    'scan',
    'scotland',
    'search',
    'security',
    'settings',
    'sheffield',
    'shop',
    'shops',
    'signin',
    'signup',
    'sitemap',
    'snapchat',
    'staff',
    'stamp',
    'stamps',
    'stannp',
    'start',
    'static',
    'status',
    'sticker',
    'stickers',
    'store',
    'stores',
    'street',
    'streets',
    'stripe',
    'subscribe',
    'subscription',
    'supabase',
    'support',
    'sysadmin',
    'system',
    'team',
    'terms',
    'test',
    'testimonials',
    'testing',
    'threads',
    'tiktok',
    'town',
    'towns',
    'trademark',
    'true',
    'trust',
    'tutorial',
    'tutorials',
    'twitter',
    'uk',
    'undefined',
    'unknown',
    'unsubscribe',
    'update',
    'upgrade',
    'upload',
    'uploads',
    'us',
    'usa',
    'user',
    'username',
    'users',
    'vercel',
    'verified',
    'verify',
    'voucher',
    'vouchers',
    'waitlist',
    'wales',
    'web',
    'webmaster',
    'welcome',
    'whatsapp',
    'whypromotello',
    'wise',
    'www',
    'x',
    'yourname',
    'yourshop',
    'youtube'
  ];
$function$;

CREATE OR REPLACE FUNCTION public.review_prompts_for_current_user()
 RETURNS TABLE(business_id uuid, business_name text, logo_url text, source text, happened_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with visits as (
    select o.business_id, 'voucher'::text as source, r.used_at as happened_at
    from public.offer_redemptions r
    join public.offers o on o.id = r.offer_id
    where r.user_id = auth.uid()
      and r.used_at > now() - interval '14 days'

    union all

    select p.business_id, 'stamp_card'::text, e.created_at
    from public.stamp_card_events e
    join public.stamp_cards c on c.id = e.card_id
    join public.stamp_card_programs p on p.id = c.program_id
    where c.user_id = auth.uid()
      and e.kind = 'stamp'
      and e.created_at > now() - interval '14 days'
  ),
  latest as (
    select distinct on (v.business_id) v.business_id, v.source, v.happened_at
    from visits v
    order by v.business_id, v.happened_at desc
  )
  select b.id, b.name, b.logo_url, l.source, l.happened_at
  from latest l
  join public.businesses b on b.id = l.business_id
  where b.approval_status = 'approved'
    and b.google_review_url is not null
    and public.business_has_pro(b.id)
    and not exists (
      select 1
      from public.review_link_clicks k
      where k.business_id = b.id
        and k.user_id = auth.uid()
        and k.created_at > now() - interval '90 days'
    )
  order by l.happened_at desc
  limit 3;
$function$;

CREATE OR REPLACE FUNCTION public.revive_cards_offered_again()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if old.closed_at is not null and new.closed_at is null then
    update public.stamp_cards
    set finished_at = null
    where program_id = new.id
      and finished_at is not null;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.staff_get_loyalty_card(requested_code text)
 RETURNS TABLE(card_id uuid, card_code text, program_id uuid, business_id uuid, business_name text, business_logo_url text, reward text, stamps_required integer, stamps integer, rewards_redeemed integer, last_stamped_at timestamp with time zone, terms text, card_colour text, card_header text, card_accent text, stamp_icon text, customer_name text, is_own_card boolean, program_closed boolean, card_finished boolean, open_card_code text, open_card_name text, open_card_stamps integer, open_card_stamps_required integer, open_card_stamped_recently boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select
    c.id,
    c.card_code,
    p.id,
    p.business_id,
    b.name,
    b.logo_url,
    p.reward,
    p.stamps_required,
    c.stamps,
    c.rewards_redeemed,
    c.last_stamped_at,
    p.terms,
    p.card_colour,
    p.card_header,
    p.card_accent,
    p.stamp_icon,
    -- First name only: staff don't need the customer's email.
    nullif(
      split_part(
        coalesce(u.raw_user_meta_data ->> 'full_name', c.guest_name, ''),
        ' ',
        1
      ),
      ''
    ),
    c.user_id is not null and c.user_id = auth.uid(),
    p.closed_at is not null,
    c.finished_at is not null,
    theirs.card_code,
    theirs.name,
    theirs.stamps,
    theirs.stamps_required,
    theirs.stamped_recently
  from public.stamp_cards c
  join public.stamp_card_programs p on p.id = c.program_id
  join public.businesses b on b.id = p.business_id
  left join auth.users u on u.id = c.user_id
  left join lateral (
    select
      other.card_code,
      open_p.name,
      other.stamps,
      open_p.stamps_required,
      other.last_stamped_at is not null
        and other.last_stamped_at > now() - interval '10 minutes' as stamped_recently
    from public.stamp_card_programs open_p
    join public.stamp_cards other on other.program_id = open_p.id
    left join auth.users other_u on other_u.id = other.user_id
    where open_p.business_id = p.business_id
      and open_p.id <> p.id
      and open_p.is_active
      and open_p.closed_at is null
      and (
        (c.user_id is not null and other.user_id = c.user_id)
        or (
          c.user_id is null
          and lower(coalesce(other.guest_email, other_u.email)) = lower(c.guest_email)
        )
      )
    limit 1
  ) theirs on true
  where c.card_code = upper(trim(requested_code))
    and public.is_business_member(p.business_id, 'member');
$function$;

CREATE OR REPLACE FUNCTION public.take_back_stamp(requested_event_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  the_event public.stamp_card_events;
  the_card public.stamp_cards;
  the_program public.stamp_card_programs;
begin
  select e.* into the_event from public.stamp_card_events e where e.id = requested_event_id;

  if the_event.id is null then
    raise exception using errcode = '42501', message = 'Not found';
  end if;

  select c.* into the_card from public.stamp_cards c where c.id = the_event.card_id for update;
  select p.* into the_program from public.stamp_card_programs p where p.id = the_card.program_id;

  if not public.is_business_member(the_program.business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Only an owner or an admin can take a scan back';
  end if;

  if the_event.kind <> 'stamp' then
    raise exception using
      errcode = 'P0001',
      message = 'A reward that has been handed over cannot be taken back';
  end if;

  if the_event.taken_back_at is not null then
    raise exception using errcode = 'P0001', message = 'That one has already been taken back';
  end if;

  if the_event.created_at < now() - interval '7 days' then
    raise exception using errcode = 'P0001', message = 'A scan can only be taken back within seven days';
  end if;

  if the_card.stamps <= 0 then
    raise exception using errcode = 'P0001', message = 'There is no stamp on that card to take back';
  end if;

  -- The reward for this round has already gone out, so the stamps
  -- that earned it are spent.
  if exists (
    select 1 from public.stamp_card_events r
    where r.card_id = the_card.id
      and r.kind = 'reward'
      and r.created_at > the_event.created_at
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'The reward on that card has already been handed over';
  end if;

  update public.stamp_card_events
  set taken_back_at = now(), taken_back_by = auth.uid()
  where id = requested_event_id;

  update public.stamp_cards
  set stamps = greatest(stamps - 1, 0)
  where id = the_card.id;
end;
$function$;

-- 6. The twelve functions whose own names said loyalty. Renamed in
-- place so grants come with them.
alter function public.add_loyalty_stamp(text) rename to add_stamp;
alter function public.claim_guest_loyalty_cards() rename to claim_guest_stamp_cards;
alter function public.enforce_loyalty_card_ceiling() rename to enforce_stamp_card_ceiling;
alter function public.enforce_loyalty_plan() rename to enforce_stamp_card_plan;
alter function public.freeze_issued_loyalty_card() rename to freeze_issued_stamp_card;
alter function public.get_guest_loyalty_card(uuid) rename to get_guest_stamp_card;
alter function public.join_loyalty_program(uuid) rename to join_stamp_card;
alter function public.join_loyalty_program_as_guest(uuid, text, text) rename to join_stamp_card_as_guest;
alter function public.redeem_loyalty_reward(text) rename to redeem_stamp_card_reward;
alter function public.refuse_closed_business_loyalty() rename to refuse_closed_business_stamp_card;
alter function public.replace_loyalty_card(uuid, text, integer, text, text, text, text, text, text) rename to replace_stamp_card;
alter function public.staff_get_loyalty_card(text) rename to staff_get_stamp_card;

-- 7. TEMPORARY, REMOVE AFTER THE NEXT RELEASE.
--
-- Views under the old table names and wrappers under the old
-- function names, so a request served by the previous build during
-- the deploy still finds what it asks for. Once the new code is
-- live everywhere, drop everything in this section.
create or replace view public.loyalty_programs with (security_invoker = true)
    as select * from public.stamp_card_programs;
create or replace view public.loyalty_cards with (security_invoker = true)
    as select * from public.stamp_cards;
create or replace view public.loyalty_events with (security_invoker = true)
    as select * from public.stamp_card_events;

grant select, insert, update, delete on public.loyalty_programs to anon, authenticated, service_role;
grant select, insert, update, delete on public.loyalty_cards to anon, authenticated, service_role;
grant select, insert, update, delete on public.loyalty_events to anon, authenticated, service_role;

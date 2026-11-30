-- The cover is the first photo.
--
-- A business had two separate pictures to think about: a cover, set on
-- its own page, and photos, set on another. The cover is now simply
-- the first photo, which is one idea instead of two and one screen
-- instead of two. lib/business-photos.ts coverFor() is the only place
-- that answers the question.
--
-- So every cover a business actually uploaded has to become a photo,
-- at the front, or their page would change the day this ships. On
-- production that is one business, with no photos of its own, so it
-- goes to the front of an empty list. The limit-exempt insert below is
-- still written as if it were many, because local and staging are not
-- production and the next environment is not this one.
--
-- Covers we drew are not migrated. cover_image_url keeps them, and
-- keeps its meaning: the colour cover for a business with no photos.

-- Free goes to six. Must match FREE_PHOTO_LIMIT in
-- lib/business-photos.ts, which is where the comment on the other side
-- points. Six because the cover became a photo and a business that had
-- five photos and a cover would otherwise be over its limit the moment
-- this ran.
create or replace function public.photo_plan_limit(requested_business_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
    select case when public.business_has_pro(requested_business_id) then 25 else 6 end;
$$;

-- Moving a cover in is not the business adding a photo, so the plan
-- limit does not get a say: somebody who is over the line because of
-- this keeps what they already had on their page. Nothing is deleted
-- to make room.
alter table public.business_photos disable trigger user;

with moved as (
    insert into public.business_photos (business_id, storage_path, sort_order, caption)
    select
        b.id,
        -- cover_image_url is a public storage url; the photos table
        -- holds the path inside the bucket. Anything that does not
        -- look like one is left alone rather than guessed at, and
        -- reported by the count below.
        split_part(b.cover_image_url, '/storage/v1/object/public/business-logos/', 2),
        -- In front of whatever they already have. Their photos are
        -- pushed along by the update underneath.
        -1,
        null
    from public.businesses b
    where b.cover_image_url is not null
      and b.cover_image_url not like '%/cover-generated-%'
      and b.cover_image_url like '%/storage/v1/object/public/business-logos/%'
      and split_part(b.cover_image_url, '/storage/v1/object/public/business-logos/', 2) <> ''
      -- Not if that exact file is already one of their photos, which
      -- is how a business that set its cover from its own gallery
      -- would otherwise end up with it twice.
      and not exists (
          select 1
          from public.business_photos p
          where p.business_id = b.id
            and p.storage_path = split_part(b.cover_image_url, '/storage/v1/object/public/business-logos/', 2)
      )
    returning business_id
)
select count(*) from moved;

alter table public.business_photos enable trigger user;

-- Renumber from zero, so the moved cover is 0 and nothing is left on
-- -1. Ties and gaps are how a list comes back in a different order
-- than the one somebody dragged it into.
with ordered as (
    select
        id,
        row_number() over (
            partition by business_id
            order by sort_order, created_at, id
        ) - 1 as position
    from public.business_photos
)
update public.business_photos p
set sort_order = ordered.position
from ordered
where ordered.id = p.id
  and p.sort_order is distinct from ordered.position;

-- A cover the business uploaded is now a photo, so the column should
-- not still claim it. Cleared only where it was moved in, leaving the
-- drawn covers exactly as they were.
update public.businesses b
set cover_image_url = null
where b.cover_image_url is not null
  and b.cover_image_url not like '%/cover-generated-%'
  and exists (
      select 1
      from public.business_photos p
      where p.business_id = b.id
        and p.storage_path = split_part(b.cover_image_url, '/storage/v1/object/public/business-logos/', 2)
  );


-- The setup checklist asked whether cover_image_url was set. It is a
-- photo now, so the question becomes whether they have one. The step
-- keeps its key ("cover") so that nobody's progress resets; only the
-- words and the test change, and lib/business-lifecycle.ts carries the
-- matching label.
--
-- Regenerated from the deployed definition with that one expression
-- replaced, rather than retyped, so nothing else in it moves.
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
      exists (select 1 from public.loyalty_programs p where p.business_id = b.id and p.is_active) as has_loyalty,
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
    select c.id, 'loyalty_pitch', 2
    from candidates c
    where c.age >= interval '3 days' and c.age < interval '14 days'
      and c.never_subscribed and not c.has_loyalty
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
      'has_loyalty', c.has_loyalty,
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
      'loyalty_members', (
        select count(*) from public.loyalty_cards lc
        join public.loyalty_programs p on p.id = lc.program_id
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
        select count(*) from public.loyalty_events e
        join public.loyalty_cards lc on lc.id = e.card_id
        join public.loyalty_programs p on p.id = lc.program_id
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

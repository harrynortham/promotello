-- The demo business is built in a colour that no longer exists.
--
-- 20270325090000 replaced the six dark palette names with the eight
-- bright ones and tightened the check constraints on
-- loyalty_programs.card_colour and qr_codes.poster_colour to match. It
-- moved every stored row, but not the one function that writes new
-- ones: refresh_demo_business() still asks for 'charcoal', so building
-- or rebuilding the sales demo fails outright on
-- loyalty_programs_card_colour_check and nothing in /admin/sales can
-- stock it.
--
-- Lime, because that is the rule 20270325090000 set for itself: "any
-- dark accent becomes lime". Nothing else about the function changes.

create or replace function public.refresh_demo_business()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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
  delete from public.loyalty_programs where business_id = demo_id;

  insert into public.loyalty_programs (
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

    insert into public.loyalty_cards (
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
        insert into public.loyalty_events (card_id, kind, created_by, created_at)
        values (card_id, 'stamp', admin_id, stamped);

        update public.loyalty_cards set last_stamped_at = stamped where id = card_id;
      end if;
    end loop;
  end loop;

  -- A poster on the counter, and the scans it has had.
  delete from public.qr_codes where business_id = demo_id;

  insert into public.qr_codes (business_id, loyalty_program_id, label, created_by, poster_colour, poster_headline)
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
$$;

-- The invented places join the reserved list, and a holder keeps what
-- it holds (M6, revisited).
--
-- Scoop Theory, Tidewater Taproom and Forno Rosso are sample businesses
-- whose offers the marketing site shows, so their names want reserving
-- as much as oddsockcoffee did. They also hold those handles right now,
-- and the reserved check in set_business_handle() ran before the
-- "already yours" one -- so reserving a name refused it to the business
-- using it. That is why the rule had been to reserve a name before it
-- is issued and never after.
--
-- So the order changes: who holds it is read first, and the reserved
-- and well-known checks apply only when the asker is not the holder. A
-- business may always keep a handle it already holds. "No handle in use
-- is blocked" is true by construction now rather than true because
-- names were left off the list, and everybody else is refused exactly
-- as before.
--
-- Rebased on 20270525090000, which is the current definition -- it
-- added the release of a handle held only during setup, and basing
-- this on the older text would have silently undone it.

create or replace function public.handle_is_reserved(candidate text)
returns boolean
language sql
immutable
as $$
  select exists (
    select 1
    from unnest(public.handle_variants(candidate)) as form
    where form = any (array[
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
    'fornorosso',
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
    'loyalty',
    'loyaltycard',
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
    'oddsockcoffee',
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
    'scooptheory',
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
    'stampcard',
    'stampcards',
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
    'tidewatertaproom',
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
    ])
       -- Anything that starts with our own name, however it continues.
       or form like 'promotello%'
  );
$$;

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

  -- Who holds it, read before the reserved and well-known checks
  -- rather than after them.
  --
  -- A business may always keep a handle it already holds. Those checks
  -- used to come first, so adding a name to the reserved list refused
  -- it to the business using it -- which is why the rule has been that
  -- a name is reserved before it is issued, never after. Scoop Theory,
  -- Tidewater Taproom and Forno Rosso are the names that made that
  -- matter: the marketing site shows their offers, so they want
  -- reserving, and they hold those handles today.
  --
  -- This makes "no handle in use is blocked" true by construction
  -- instead of true by leaving names off the list. Everybody else is
  -- refused exactly as before.
  select business_id into owner_of_wanted from public.business_handles where handle = wanted;

  if owner_of_wanted is distinct from requested_business_id then
    if public.handle_is_reserved(wanted) then
      raise exception using errcode = '22023', message = 'That handle is reserved.';
    end if;


    if public.handle_needs_review(wanted) then
      raise exception using errcode = '22023',
        message = 'That name belongs to a well-known business. Get in touch and we will check it is yours.';
    end if;
  end if;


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

-- The typing check needs the same order, or it tells a business its own
-- handle is reserved while the save would accept it.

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
  if not public.is_business_member(requested_business_id, 'admin') then
    raise exception using errcode = '42501', message = 'Only an owner or admin can change the handle';
  end if;

  if wanted = '' then
    return 'empty';
  end if;

  if wanted !~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' then
    return 'shape';
  end if;

  if wanted ~ '--' or wanted !~ '[a-z]' then
    return 'shape';
  end if;

  -- Theirs already -- including a handle they held earlier and changed
  -- away from, which handle history keeps working -- is free to them
  -- whatever else is true of it. The same order as
  -- set_business_handle() above.
  select business_id into holder from public.business_handles where handle = wanted;

  if holder is not distinct from requested_business_id and holder is not null then
    return 'free';
  end if;

  if public.handle_is_reserved(wanted) then
    return 'reserved';
  end if;

  if public.handle_needs_review(wanted) then
    return 'review';
  end if;

  if holder is not null then
    return 'taken';
  end if;

  return 'free';
end;
$$;

revoke all on function public.handle_available(uuid, text) from public, anon;
grant execute on function public.handle_available(uuid, text) to authenticated;

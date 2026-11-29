-- The longer reserved list.
--
-- handle_is_reserved() held 27 names. This is the list from 25 Nov,
-- 300 of them, plus 40 well-known chains held separately: those are
-- not blocked because the name is ours, they are blocked because only
-- the real business should have them, and Phase 8 adds the approval
-- that lets one through.
--
-- Checked against every live handle before writing this. All 31 pass,
-- so nothing anybody has is taken away.
--
-- The comparison is the part worth getting right. A list of exact
-- strings stops "admin" and not "a-d-m-i-n" or "adm1n", so a candidate
-- is squashed to letters and digits and then read back through the
-- obvious digit swaps -- 0 as o, 1 as i or l, 3 as e, 5 as s. The same
-- normalisation lives in lib/reserved-handles.ts, and a unit test
-- holds the two together.

create or replace function public.normalise_handle(candidate text)
returns text
language sql
immutable
as $$
  -- Separators out, so a-d-m-i-n and admin are one name.
  select regexp_replace(lower(btrim(coalesce(candidate, ''))), '[^a-z0-9]', '', 'g');
$$;

-- The forms a candidate could be hiding in: as typed, and with digits
-- read back as the letters they stand in for.
create or replace function public.handle_variants(candidate text)
returns text[]
language sql
immutable
as $$
  with base as (select public.normalise_handle(candidate) as value)
  select array[
    value,
    translate(value, '01355', 'oiess'),
    translate(value, '01355', 'oless')
  ]
  from base;
$$;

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
    'wales',
    'web',
    'webmaster',
    'welcome',
    'whatsapp',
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

-- Held, not refused outright: a chain's own name should reach the
-- chain. Phase 8 adds the admin approval that releases one.
create or replace function public.handle_needs_review(candidate text)
returns boolean
language sql
immutable
as $$
  select exists (
    select 1
    from unnest(public.handle_variants(candidate)) as form
    where form = any (array[
    'adidas',
    'aldi',
    'argos',
    'asda',
    'bandq',
    'bbc',
    'boots',
    'burgerking',
    'caffenero',
    'coop',
    'costa',
    'dominos',
    'greggs',
    'handm',
    'ikea',
    'kfc',
    'lidl',
    'marksandspencer',
    'mcdonalds',
    'morrisons',
    'nandos',
    'next',
    'nhs',
    'nike',
    'pizzahut',
    'postoffice',
    'pret',
    'primark',
    'royalmail',
    'sainsburys',
    'screwfix',
    'starbucks',
    'subway',
    'superdrug',
    'tesco',
    'waitrose',
    'waterstones',
    'wetherspoons',
    'whsmith',
    'zara'
    ])
  );
$$;

comment on function public.handle_is_reserved(text) is
  'Names nobody can register, compared after squashing separators and undoing digit swaps.';
comment on function public.handle_needs_review(text) is
  'Well-known chains. Held for approval rather than refused for good.';

-- ---------------------------------------------------------------------------
-- The two places a handle is set
-- ---------------------------------------------------------------------------

-- Choosing one. A reserved name is refused; a chain's name is refused
-- with a different sentence, because "that is reserved" to somebody who
-- runs the actual Greggs is wrong and unhelpful.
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

  update public.business_handles
  set is_current = false
  where business_id = requested_business_id and is_current and handle <> wanted;

  insert into public.business_handles (handle, business_id, is_current)
  values (wanted, requested_business_id, true)
  on conflict (handle) do update set is_current = true;

  return wanted;
end;
$$;

revoke all on function public.set_business_handle(uuid, text) from public, anon;
grant execute on function public.set_business_handle(uuid, text) to authenticated;

-- The one given automatically from the name. A business actually
-- called Greggs gets shop-<id> rather than nothing, and can ask for
-- its own name once there is someone to ask.
create or replace function public.give_business_a_handle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate text;
begin
  candidate := public.handle_from_name(new.name);

  if candidate is null
     or length(candidate) < 3
     or public.handle_is_reserved(candidate)
     or public.handle_needs_review(candidate) then
    candidate := 'shop-' || new.public_id;
  end if;

  if exists (select 1 from public.business_handles where handle = candidate) then
    candidate := left(candidate, 23) || '-' || new.public_id;
  end if;

  insert into public.business_handles (handle, business_id)
  values (candidate, new.id)
  on conflict (handle) do nothing;

  return new;
end;
$$;

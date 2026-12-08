// The list of handles nobody can register, and the chains held for
// approval.
//
// The live rule is handle_is_reserved() and handle_needs_review() in
// the database (20270326090000). This file is where the list is
// written down and where the migration's arrays were generated from,
// and tests/unit/reserved-handles.test.ts holds the two together --
// including the thing that went wrong the first time, which is that
// both sides squash separators, so a hyphen in the list is cover that
// does not cover.
//
// Handle shape matches business_handles: a-z, 0-9, hyphens. Compared
// after normalising: lower case, separators removed, common digit
// swaps undone.

// The marketing pages' own names, now that they are served at the top
// level (20270330090000). Normalised, because that is what the
// comparison uses: a hyphen here would never match.
const MARKETING_PAGES = [
  'features', 'gettingstarted', 'howitworks', 'product', 'testimonials',
  'waitlist', 'whypromotello',
];

// Odd Sock Coffee: the shop in every screenshot on the marketing site,
// on the demo dashboard and in the product pictures. No business holds
// it, and a real one could have registered it -- during testing one
// did, which is how this was found (M6).
//
// Scoop Theory, Tidewater Taproom and Forno Rosso are deliberately NOT
// here, though the brief asked for them. They are sample businesses
// that already hold those handles, and the rule this list follows is
// that a name is reserved before it is issued, never after: reserving
// an issued handle breaks a live link, and "no handle in use would now
// be blocked" in tests/unit/reserved-handles.test.ts fails on exactly
// that. Nothing is lost by leaving them out, because a handle somebody
// holds cannot be registered by anybody else -- being taken is the
// protection.
//
// If those sample businesses are ever removed, their handles come free
// and squattable. Add them here in the same commit that removes them,
// not afterwards.
//
// Normalised, because that is what the comparison uses.
const DEMO_PLACES = ['oddsockcoffee'];

export const RESERVED_HANDLES: readonly string[] = [
  ...MARKETING_PAGES,
  'promotello', 'promo', 'team', 'staff', 'official', 'founder', 'owner', 'support', 'help',
  'helpdesk', 'admin', 'administrator', 'root', 'system', 'sysadmin', 'moderator', 'mod',
  'security', 'verified', 'trust', 'safety', 'abuse', 'legal', 'press', 'media', 'careers',
  'jobs', 'hello', 'hi', 'info', 'contact', 'billing', 'sales', 'accounts', 'noreply', 'no-reply',
  'postmaster', 'webmaster', 'hostmaster', 'mail', 'email', 'newsletter', 'notifications',
  'business', 'businesses', 'dashboard', 'login', 'logout', 'signin', 'signup', 'sign-in',
  'sign-up', 'register', 'account', 'settings', 'profile', 'profiles', 'user', 'users', 'me',
  'my', 'api', 'auth', 'oauth', 'callback', 'confirm', 'verify', 'reset', 'password', 'app',
  'apps', 'www', 'web', 'static', 'assets', 'public', 'cdn', 'img', 'images', 'image', 'files',
  'uploads', 'upload', 'favicon', 'icon', 'icons', 'robots', 'sitemap', 'manifest',
  'opengraph-image', 'next', 'vercel', 'supabase', 'home', 'index', 'new', 'edit', 'delete',
  'create', 'update', 'remove', 'error', '404', '500', 'offline', 'offers', 'offer', 'coupons',
  'coupon', 'vouchers', 'voucher', 'deals', 'deal', 'discounts', 'discount', 'stamp-card', 'stamp-cards', 'stampcard', 'stampcards',
  'loyalty', 'loyaltycard', 'loyalty-card', 'rewards', 'reward', 'stamps', 'stamp', 'card', 'cards', 'qr', 'qrcode', 'scan',
  'claim', 'redeem', 'grab', 'follow', 'following', 'followers', 'preview', 'previews', 'bio',
  'link', 'links', 'page', 'pages', 'shop', 'shops', 'store', 'stores', 'poster', 'posters',
  'sticker', 'stickers', 'letter', 'sales-pack', 'directory', 'locations', 'location', 'places',
  'place', 'map', 'maps', 'search', 'explore', 'discover', 'browse', 'categories', 'category',
  'near', 'nearby', 'local', 'street', 'streets', 'town', 'towns', 'city', 'cities', 'area',
  'areas', 'uk', 'gb', 'england', 'scotland', 'wales', 'ireland', 'usa', 'us', 'bristol',
  'gloucester-road', 'london', 'birmingham', 'manchester', 'leeds', 'liverpool', 'sheffield',
  'newcastle', 'nottingham', 'glasgow', 'edinburgh', 'cardiff', 'belfast', 'bath', 'brighton',
  'oxford', 'cambridge', 'gibraltar', 'pricing', 'plans', 'plan', 'free', 'pro', 'growth',
  'founding', 'founder-member', 'upgrade', 'downgrade', 'checkout', 'pay', 'payment', 'payments',
  'invoice', 'invoices', 'subscribe', 'subscription', 'unsubscribe', 'refund', 'refunds', 'terms',
  'privacy', 'cookies', 'gdpr', 'policy', 'policies', 'licence', 'license', 'copyright',
  'trademark', 'dmca', 'about', 'blog', 'news', 'faq', 'faqs', 'docs', 'guide', 'guides',
  'tutorial', 'tutorials', 'status', 'changelog', 'roadmap', 'feedback', 'report', 'invite',
  'join', 'welcome', 'onboarding', 'start', 'get-started', 'demo', 'example', 'examples',
  'sample', 'test', 'testing', 'null', 'undefined', 'nan', 'true', 'false', 'none', 'anonymous',
  'guest', 'everyone', 'all', 'nobody', 'unknown', 'default', 'placeholder', 'yourshop',
  'yourname', 'mycompany', 'username', 'handle', 'instagram', 'insta', 'facebook', 'meta',
  'tiktok', 'twitter', 'x', 'youtube', 'snapchat', 'whatsapp', 'linkedin', 'pinterest', 'threads',
  'google', 'apple', 'microsoft', 'amazon', 'stripe', 'paypal', 'wise', 'revolut', 'stannp',
  ...DEMO_PLACES,
];

// Well-known chains and institutions: not blocked outright, but held for manual approval
// so that only the real business can take the name.
export const REVIEW_HANDLES: readonly string[] = [
  'starbucks', 'costa', 'caffe-nero', 'pret', 'greggs', 'mcdonalds', 'kfc', 'burger-king',
  'subway', 'nandos', 'dominos', 'pizza-hut', 'wetherspoons', 'tesco', 'sainsburys', 'asda',
  'morrisons', 'aldi', 'lidl', 'waitrose', 'co-op', 'marks-and-spencer', 'boots', 'superdrug',
  'wh-smith', 'waterstones', 'primark', 'next', 'h-and-m', 'zara', 'nike', 'adidas', 'ikea',
  'argos', 'b-and-q', 'screwfix', 'royal-mail', 'post-office', 'nhs', 'bbc',
];

const FORMAT = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/; // 3 to 30 characters

const squash = (s: string) => s.replace(/[._\-\s]/g, '');
const variants = (s: string) => {
  const base = squash(s);
  const swap = (one: string) =>
    base.replace(/0/g, 'o').replace(/1/g, one).replace(/3/g, 'e').replace(/5/g, 's').replace(/\$/g, 's');
  return [base, swap('i'), swap('l')];
};

const reserved = new Set(RESERVED_HANDLES.map(squash));
const review = new Set(REVIEW_HANDLES.map(squash));

export function normaliseHandle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@/, '')
    // Accents become their plain letters before anything is thrown
    // away. Stripping first ate them: "QA Test Café & Co" suggested
    // qatestcafco, with the e missing from the middle of a word,
    // offered to the business as its own link (M12).
    //
    // NFD splits a letter from its mark, and the mark is what goes.
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // The ones no mark can reach: a slashed o, a thorn, a ligature.
    // Short, because every addition is a guess about a name we have
    // not seen, and the fallback is already safe -- an unmapped letter
    // is dropped, as it always was.
    .replace(/ı/g, 'i')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ß/g, 'ss')
    .replace(/đ|ð/g, 'd')
    .replace(/ł/g, 'l')
    .replace(/þ/g, 'th')
    .replace(/[^a-z0-9-]+/g, '');
}

export type HandleCheck =
  | { ok: true; handle: string }
  | { ok: false; handle: string; reason: 'format' | 'reserved' | 'needs_review' };

export function checkHandle(raw: string): HandleCheck {
  const handle = normaliseHandle(raw);
  if (!FORMAT.test(handle) || /^[0-9-]+$/.test(handle) || /--/.test(handle)) {
    return { ok: false, handle, reason: 'format' };
  }
  const forms = variants(handle);
  if (forms.some((f) => reserved.has(f) || f.startsWith('promotello'))) {
    return { ok: false, handle, reason: 'reserved' };
  }
  if (forms.some((f) => review.has(f))) {
    return { ok: false, handle, reason: 'needs_review' };
  }
  return { ok: true, handle };
}

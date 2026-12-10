// Where each business marketing page went when it moved to the top
// level.
//
// In its own file because three things read it: next.config.ts turns
// it into permanent redirects, a unit test checks every destination is
// a page that exists, and it is the list to look at when wondering
// where something went.
//
// /business itself goes to the home page rather than to /features.
// The home page is the business pitch now, and everything the old
// landing page said is on /features in more detail -- checked block by
// block when it was retired.
export const MARKETING_MOVES: readonly (readonly [string, string])[] = [
    ["/business", "/"],
    ["/business/about", "/about"],
    ["/business/contact", "/contact"],
    ["/business/demo", "/demo"],
    ["/business/faq", "/faq"],
    ["/business/features", "/features"],
    ["/business/getting-started", "/getting-started"],
    // The business help centre kept /help; the customer one moved
    // under it, because they are different reading for different
    // people rather than two versions of one page.
    ["/business/help", "/help"],
    ["/business/how-it-works", "/how-it-works"],
    ["/business/pricing", "/pricing"],
    ["/business/product", "/product"],
    ["/business/testimonials", "/testimonials"],
    ["/business/waitlist", "/waitlist"],
];

// Pages that moved for their own reasons, rather than in the move off
// /business. Same contract -- a permanent redirect, and a test that
// the destination is a real page -- but neither end has to be a
// marketing address.
export const MOVED_PAGES: readonly (readonly [string, string])[] = [
    // Customer help left the marketing group: it sits under /me now,
    // with the customer's own header and footer, because somebody
    // reading about their stamp card was being shown Pricing and
    // Features. The old address has been public, so it keeps working.
    ["/help/shoppers", "/me/help"],
];

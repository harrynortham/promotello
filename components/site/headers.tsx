"use client";

import { usePathname } from "next/navigation";

import { DIRECTORY_ENABLED, EVENTS_ENABLED } from "@/lib/features";

import { SiteHeader, type HeaderLink } from "./site-header";

// One header component, configured per area of the site.

// One set of links for the whole public site. The marketing pages are
// served at the top level now, so the home page and every one of them
// share a header rather than each group having its own.
//
// Three links, as the mockups draw it. Demo and Blog are a click away
// in the footer; a nav that lists everything is a nav nobody reads.
const marketingLinks: HeaderLink[] = [
    { label: "How it works", href: "/how-it-works", icon: "howItWorks" },
    { label: "Features", href: "/features", icon: "features" },
    { label: "Pricing", href: "/pricing", icon: "pricing" },
    // The directory, shown only when it is switched on
    // (lib/features.ts). Listed here rather than removed so turning it
    // back on is one constant.
    ...(DIRECTORY_ENABLED
        ? ([
              { label: "Explore", href: "/explore", icon: "explore" },
              { label: "Offers", href: "/offers", icon: "offers" },
          ] as const)
        : []),
    ...(EVENTS_ENABLED ? [{ label: "Events", href: "/events", icon: "events" as const }] : []),
];

// Signed in, the bottom of the menu points at your own pages. Only the
// avatar leads there otherwise, and nothing says a photo of you is a menu.
const yourPages = {
    text: "Your vouchers and stamp cards",
    label: "Go to your dashboard",
    href: "/dashboard",
};

// The line at the bottom of the menu for somebody signed in: their own
// dashboard, which nothing else in this header leads to.
const yourBusiness = {
    text: "Your offers, posters and stamp cards",
    label: "Go to your business dashboard",
    href: "/business/dashboard",
    // A customer reading the sales pages has no dashboard behind this.
    needsBusiness: true,
};

// The one header for the public site: the home page and every
// marketing page under it.
//
// Signed-out actions are the home page's -- sign in, then the start
// button -- because what the site asks of a visitor is the same
// wherever they landed.
export function MarketingHeader() {
    // Which pages are still on the old light look.
    //
    // This was an allow-list of restyled pages and it stopped working
    // at the blog: a post's address is a slug, so there is nothing to
    // list. Most of the site is restyled now, so the short list is the
    // other way round -- and a page drops off it by being done.
    const pathname = usePathname();
    //
    // /why-promotello is a printed A4 sheet, so it stays on paper
    // whatever happens to the rest; /waitlist has not been restyled
    // yet. /product and /testimonials were on this list and never
    // render -- both redirect.
    const stillLight = ["/waitlist", "/why-promotello"];
    const onInk = !DIRECTORY_ENABLED && !stillLight.some((path) => pathname.startsWith(path));

    return (
        <SiteHeader
            homeHref="/"
            links={marketingLinks}
            variant={onInk ? "dark" : undefined}
            collapseBelow="lg"
            marketing
            signedOutActions={[
                {
                    label: "Sign in",
                    mobileLabel: "Already registered? Sign in",
                    href: "/login?next=/business/dashboard",
                },
                // The same words as the home page hero. One wording per
                // action, and the hero is the one that sets it
                // (docs/VOICE.md).
                { label: "Claim your free page", href: "/business/register", primary: true },
            ]}
            signedInMenuFooter={yourBusiness}
        />
    );
}

// Signed-in customer areas (/dashboard, /account): keep the browse links so
// customers can get straight back to offers.
export function CustomerAppHeader() {
    return (
        <SiteHeader
            homeHref="/"
            links={marketingLinks}
            collapseBelow="lg"
            variant="app"
            signOutRedirect="/login"
            signedOutActions={[{ label: "Sign in", href: "/login", primary: true }]}
            signedInMenuFooter={yourPages}
        />
    );
}

// The business dashboard, which has its own sidebar navigation.
export function BusinessAppHeader() {
    return (
        <SiteHeader
            homeHref="/business/dashboard"
            links={[]}
            variant="app"
            accountArea="business"
            signOutRedirect="/login"
            signedOutActions={[
                { label: "Sign in", href: "/login?next=/business/dashboard", primary: true },
            ]}
        />
    );
}

// Platform admin, which has its own sidebar navigation.
export function AdminAppHeader() {
    return (
        <SiteHeader
            homeHref="/admin"
            links={[]}
            variant="app"
            signOutRedirect="/login"
            signedOutActions={[{ label: "Sign in", href: "/login", primary: true }]}
        />
    );
}

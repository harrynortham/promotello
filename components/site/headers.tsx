"use client";

import { usePathname } from "next/navigation";

import { DIRECTORY_ENABLED, EVENTS_ENABLED } from "@/lib/features";

import { SiteHeader, type HeaderLink } from "./site-header";

// One header component, configured per area of the site.

const customerLinks: HeaderLink[] = [
    // The directory, shown only when it is switched on
    // (lib/features.ts). Listed here rather than removed so turning it
    // back on is one constant.
    ...(DIRECTORY_ENABLED
        ? ([
              { label: "Explore", href: "/explore", icon: "explore" },
              { label: "Offers", href: "/offers", icon: "offers" },
              { label: "Categories", href: "/categories", icon: "categories" },
              { label: "Businesses", href: "/businesses", icon: "businesses" },
          ] as const)
        : []),
    ...(EVENTS_ENABLED ? [{ label: "Events", href: "/events", icon: "events" as const }] : []),
];

const businessLinks: HeaderLink[] = [
    { label: "How it works", href: "/business/how-it-works", icon: "howItWorks" },
    { label: "Features", href: "/business/features", icon: "features" },
    { label: "Pricing", href: "/business/pricing", icon: "pricing" },
    { label: "Demo", href: "/business/demo", icon: "demo" },
    { label: "Blog", href: "/blog", icon: "blog" },
];

// Signed in, the bottom of the menu points at your own pages. Only the
// avatar leads there otherwise, and nothing says a photo of you is a menu.
const yourPages = {
    text: "Your vouchers and stamp cards",
    label: "Go to your dashboard",
    href: "/dashboard",
};

// Public customer pages: /, /offers, /explore and so on.
export function CustomerHeader() {
    // The home page is drawn on ink while the directory is hidden, and
    // a paper strip above it reads as a different site. The other pages
    // in this group -- help, about, legal -- are still light.
    const onHome = usePathname() === "/";

    return (
        <SiteHeader
            homeHref="/"
            links={customerLinks}
            variant={onHome && !DIRECTORY_ENABLED ? "dark" : undefined}
            collapseBelow="lg"
            signedOutActions={[
                { label: "Sign up", href: "/signup" },
                { label: "Log in", href: "/login", primary: true },
            ]}
            menuFooter={{
                text: "Run a business?",
                label: "Put your offers on Promotello",
                href: "/business",
            }}
            signedInMenuFooter={yourPages}
        />
    );
}

// The same line on the business side, where somebody signed in is an
// owner reading the sales pages: their own dashboard, which nothing else
// in this header leads to.
const yourBusiness = {
    text: "Your offers, posters and stamp cards",
    label: "Go to your business dashboard",
    href: "/business/dashboard",
    // A customer reading the sales pages has no dashboard behind this.
    needsBusiness: true,
};

// Business marketing pages under /business.
export function BusinessMarketingHeader() {
    return (
        <SiteHeader
            homeHref="/business"
            links={businessLinks}
            collapseBelow="lg"
            signedOutActions={[
                {
                    label: "Sign in",
                    mobileLabel: "Already registered? Sign in",
                    href: "/login?next=/business/dashboard",
                },
                { label: "Get started", href: "/business/register", primary: true },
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
            links={customerLinks}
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

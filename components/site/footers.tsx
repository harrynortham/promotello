"use client";

import { DIRECTORY_ENABLED } from "@/lib/features";
import Image from "next/image";
import Link from "next/link";
import { FiArrowRight, FiExternalLink } from "react-icons/fi";

import { Button } from "@/components/ui/button";
import { company, companyDisclosure } from "@/lib/legal";
import { socialProfiles } from "@/lib/site";

type FooterLink = { label: string; href: string; external?: boolean };

const legalLinks: FooterLink[] = [
    { label: "Privacy policy", href: "/legal/privacy" },
    { label: "Terms of service", href: "/legal/terms" },
    { label: "Cookie policy", href: "/legal/cookies" },
];

// Businesses are the ones who pay, and the ones this platform has rules
// for, so their footer also has the refund policy and the restricted list.
const businessLegalLinks: FooterLink[] = [
    ...legalLinks.slice(0, 2),
    { label: "Refunds and cancellation", href: "/legal/refunds" },
    { label: "Restricted businesses", href: "/legal/restricted-businesses" },
    { label: "Cookie policy", href: "/legal/cookies" },
];

const socialLinks = socialProfiles;

// The marketing footer (docs/restyle/mockups/18-site-footer.html).
//
// Three columns of links, a brand block that asks for the one thing
// the site wants, and the wordmark across the foot at the size the
// mockup draws it.
//
// The customer variant is the one on "/", which talks to businesses
// now, so it carries the mockup's own links. The business variant
// keeps its longer list -- somebody reading /business/pricing has
// more to go and look at -- in the same shape.
const marketingFooters = {
    customer: {
        homeHref: "/",
        tagline: "One page for your shop, in your bio and in your window. We count who walks in.",
        groups: [
            {
                title: "Product",
                links: [
                    { label: "How it works", href: "/business/how-it-works" },
                    // There is no bio section on the features page yet,
                    // and the demo is the only place that shows a real
                    // one. The features copy is phase 7.
                    { label: "Your bio page", href: "/business/demo" },
                    { label: "Offers", href: "/business/features#offers" },
                    { label: "Stamp cards", href: "/business/features#loyalty" },
                    { label: "QR posters", href: "/business/features#posters" },
                    { label: "Pricing", href: "/business/pricing" },
                ],
            },
            {
                title: "Promotello",
                links: [
                    { label: "About", href: "/about" },
                    { label: "Blog", href: "/blog" },
                    { label: "Help", href: "/help" },
                    { label: "Contact", href: "/contact" },
                    { label: "Log in", href: "/login" },
                ],
            },
            // The mockup's four, with its shorter labels. Refunds
            // belongs here now: the page above this one is asking a
            // business to pay for something.
            {
                title: "The small print",
                links: [
                    { label: "Terms", href: "/legal/terms" },
                    { label: "Privacy", href: "/legal/privacy" },
                    { label: "Cookies", href: "/legal/cookies" },
                    { label: "Refunds", href: "/legal/refunds" },
                ],
            },
        ],
    },
    business: {
        homeHref: "/business",
        tagline: "One page for your shop, in your bio and in your window. We count who walks in.",
        groups: [
            {
                title: "Product",
                links: [
                    { label: "How it works", href: "/business/how-it-works" },
                    { label: "Features", href: "/business/features" },
                    { label: "Pricing", href: "/business/pricing" },
                    { label: "Try the demo", href: "/business/demo" },
                    { label: "One-page overview", href: "/business/why-promotello" },
                ],
            },
            {
                title: "Resources",
                links: [
                    { label: "Getting started", href: "/business/getting-started" },
                    { label: "Blog", href: "/blog" },
                    { label: "FAQs", href: "/business/faq" },
                    { label: "Help centre", href: "/business/help" },
                ],
            },
            {
                title: "Promotello",
                links: [
                    { label: "About us", href: "/business/about" },
                    ...(DIRECTORY_ENABLED
                        ? [{ label: "Explore local offers", href: "/explore", external: true }]
                        : []),
                    { label: "Contact", href: "/business/contact" },
                ],
            },
            { title: "The small print", links: businessLegalLinks },
        ],
    },
} satisfies Record<string, { homeHref: string; tagline: string; groups: { title: string; links: FooterLink[] }[] }>;

// Full footer for the public customer and business marketing pages.
export function MarketingFooter({ variant }: { variant: keyof typeof marketingFooters }) {
    const config = marketingFooters[variant];
    const instagram = socialLinks.find((social) => social.network === "instagram");

    return (
        <footer className="mt-auto bg-brand-ink px-5 pb-16 pt-6 text-brand-paper print:hidden">
            <div className="mx-auto max-w-[1120px]">
                <div className="flex flex-col gap-11 border-t-2 border-[#3A3731] pt-12">
                    <div className="flex flex-wrap gap-x-8 gap-y-10">
                        <div className="flex min-w-0 flex-[2_1_280px] flex-col items-start gap-4">
                            <Link
                                href={config.homeHref}
                                aria-label="Promotello home"
                                className="font-heading text-3xl font-extrabold leading-none tracking-[-1px]"
                            >
                                promotello<span className="text-brand-accent">.</span>
                            </Link>

                            <p className="max-w-80 text-[17px] leading-relaxed text-[#D9D4C8]">
                                {config.tagline}
                            </p>

                            <Link
                                href="/business/register"
                                className="flex min-h-[50px] items-center rounded-full bg-brand-accent px-[22px] font-heading text-[17px] font-extrabold text-brand-on-accent"
                            >
                                Claim your free page
                            </Link>

                            {instagram && (
                                <a
                                    href={instagram.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex min-h-11 items-center gap-2.5 text-base font-semibold"
                                >
                                    <svg
                                        aria-hidden="true"
                                        width="22"
                                        height="22"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <rect x="3" y="3" width="18" height="18" rx="5" />
                                        <circle cx="12" cy="12" r="4" />
                                        <path d="M17.5 6.5h.01" />
                                    </svg>
                                    @promotello
                                </a>
                            )}
                        </div>

                        {config.groups.map((group) => (
                            <nav
                                key={group.title}
                                aria-label={group.title}
                                className="flex min-w-0 flex-[1_1_150px] flex-col gap-1.5"
                            >
                                <h2 className="mb-1 text-[13px] font-semibold uppercase tracking-[1.5px] text-[#A8A39A]">
                                    {group.title}
                                </h2>

                                <ul>
                                    {group.links.map((link: FooterLink) => (
                                        <li key={link.href}>
                                            <Link
                                                href={link.href}
                                                className="flex min-h-11 items-center gap-1 text-base font-medium underline-offset-4 hover:underline"
                                            >
                                                {link.label}
                                                {link.external && (
                                                    <FiExternalLink
                                                        aria-hidden="true"
                                                        className="size-3.5"
                                                    />
                                                )}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </nav>
                        ))}
                    </div>

                    {/* The wordmark across the foot, as big as the page
                        is wide. Decoration: the real one is at the top
                        of this footer and leads home. */}
                    <div
                        aria-hidden="true"
                        className="-mx-1 overflow-hidden whitespace-nowrap font-heading font-extrabold leading-[0.8] tracking-[-0.05em] text-[#24221F]"
                        style={{ fontSize: "clamp(64px, 17.5vw, 212px)" }}
                    >
                        promotello<span className="text-brand-accent">.</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm text-[#A8A39A]">
                        <span>
                            &copy; 2026 {company.name} &middot; {companyDisclosure()}
                        </span>

                        <span className="-rotate-3 rounded-md bg-brand-paper px-2.5 py-[5px] font-heading text-[13px] font-extrabold uppercase tracking-[1px] text-brand-ink">
                            Made for the high street
                        </span>
                    </div>
                </div>
            </div>
        </footer>
    );
}

const appFooters = {
    customer: {
        homeHref: "/dashboard",
        label: "Customer",
        links: [
            { label: "My vouchers", href: "/dashboard/redemptions" },
            { label: "Loyalty cards", href: "/dashboard/loyalty" },
            { label: "Help centre", href: "/help" },
            { label: "Contact support", href: "/contact" },
        ],
        switchTo: { label: "Business area", href: "/business/dashboard" },
    },
    business: {
        homeHref: "/business/dashboard",
        label: "Business",
        links: [
            { label: "Help centre", href: "/business/help" },
            { label: "Getting started", href: "/business/getting-started" },
            { label: "Contact support", href: "/business/contact" },
        ],
        // The front of Promotello, the way a customer arrives at it —
        // not /dashboard, which is this person's own vouchers.
        switchTo: { label: "Customer area", href: "/" },
    },
    admin: {
        homeHref: "/admin",
        label: "Admin",
        links: [
            { label: "Help centre", href: "/business/help" },
            { label: "Privacy policy", href: "/legal/privacy" },
        ],
        switchTo: { label: "Customer area", href: "/" },
    },
    account: {
        homeHref: "/",
        label: "Account",
        links: [
            { label: "Help centre", href: "/help" },
            { label: "Contact support", href: "/contact" },
        ],
        switchTo: null,
    },
} satisfies Record<string, { homeHref: string; label: string; links: FooterLink[]; switchTo: FooterLink | null }>;

// Compact footer for signed-in areas.
export function AppFooter({ variant }: { variant: keyof typeof appFooters }) {
    const config = appFooters[variant];

    return (
        <footer className="mt-auto border-t border-border bg-background text-foreground print:hidden">
            <div className="mx-auto max-w-7xl px-6 py-8 sm:px-10">
                <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
                    <Link href={config.homeHref} aria-label="Promotello home" className="inline-flex w-fit shrink-0">
                        <Image
                            src="/brand/promotello-horizontal-primary.svg"
                            alt="Promotello"
                            width={150}
                            height={40}
                            className="h-auto max-w-full"
                        />
                    </Link>

                    <nav aria-label={`${config.label} support`}>
                        <ul className="flex flex-wrap gap-x-6 gap-y-3">
                            {config.links.map((link) => (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    {config.switchTo && (
                        <Button
                            render={<Link href={config.switchTo.href} />}
                            nativeButton={false}
                            variant="outline"
                            size="sm"
                            className="w-fit"
                        >
                            {config.switchTo.label}
                            <FiArrowRight aria-hidden="true" />
                        </Button>
                    )}
                </div>

                <div className="mt-7 flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                    {/* The registered-office line is one long sentence,
                        and left to itself it runs most of the way across
                        a wide screen and pushes the legal links into two
                        rows. Half the footer is as far as it goes. */}
                    <div className="space-y-1 text-xs leading-5 text-muted-foreground sm:max-w-[50%]">
                        <p>&copy; 2026 {company.name}. All rights reserved.</p>
                        <p>{companyDisclosure()}</p>
                    </div>

                    <nav aria-label={`${config.label} legal information`}>
                        <ul className="flex flex-wrap gap-x-5 gap-y-3">
                            {legalLinks.map((link) => (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                                    >
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>
            </div>
        </footer>
    );
}

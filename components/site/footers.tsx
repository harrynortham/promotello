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
// keeps its longer list -- somebody reading /pricing has
// more to go and look at -- in the same shape.
// One footer, for the whole public site
// (docs/restyle/mockups/18-site-footer.html).
//
// There were two, customer and business, from when those were two
// sites. They are one site now, and two footers meant the home page
// and /pricing listed different things -- three columns on the
// mockup, four on the page.
//
// The business footer's extras are folded in rather than dropped: the
// demo under Product, getting started and the FAQs under Promotello,
// restricted businesses with the rest of the small print.
const marketingFooter = {
    homeHref: "/",
    tagline: "One page for your shop, in your bio and in your window. We count who walks in.",
    groups: [
        {
            title: "Product",
            links: [
                { label: "How it works", href: "/how-it-works" },
                // There is no bio section on the features page yet, and
                // the demo is the only place that shows a real one.
                { label: "Your bio page", href: "/demo" },
                { label: "Offers", href: "/features#offers" },
                { label: "Stamp cards", href: "/features#loyalty" },
                { label: "QR posters", href: "/features#posters" },
                { label: "Pricing", href: "/pricing" },
            ],
        },
        {
            title: "Promotello",
            links: [
                { label: "About", href: "/about" },
                { label: "Getting started", href: "/getting-started" },
                { label: "Blog", href: "/blog" },
                { label: "FAQs", href: "/faq" },
                { label: "Help", href: "/help" },
                { label: "Contact", href: "/contact" },
                { label: "Log in", href: "/login" },
                ...(DIRECTORY_ENABLED
                    ? [{ label: "Explore local offers", href: "/explore", external: true }]
                    : []),
            ],
        },
        {
            title: "The small print",
            links: [
                { label: "Terms", href: "/legal/terms" },
                { label: "Privacy", href: "/legal/privacy" },
                { label: "Cookies", href: "/legal/cookies" },
                { label: "Refunds", href: "/legal/refunds" },
                { label: "Restricted businesses", href: "/legal/restricted-businesses" },
            ],
        },
    ],
} satisfies { homeHref: string; tagline: string; groups: { title: string; links: FooterLink[] }[] };

// Full footer for the public customer and business marketing pages.
export function MarketingFooter() {
    const config = marketingFooter;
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
                        of this footer and leads home.

                        Panel on ink on purpose -- a watermark you feel
                        rather than read -- so data-decorative marks it
                        for the contrast check to skip. It is 1.16:1 by
                        design, and the name is said properly above. */}
                    <div
                        aria-hidden="true"
                        data-decorative=""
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

// The slim line at the foot of every signed-in screen
// (docs/restyle/mockups/82-dashboard-footer-desktop.html).
//
// It had variants carrying a logo, support links and a switch between
// the two sides of the marketplace. The account menu does the
// switching now, so what is left is the thing a footer is for: who
// made this, and where the small print is.
//
// A phone shows nothing here -- the same four links are in the More
// tab (mockup 83), because a footer bar on a phone sits on top of the
// tab bar or above it, and neither reads well.
// Read once when the module loads, not on every render.
//
// next/og aside, Next refuses `new Date()` inside a Client
// Component's render: the prerendered HTML would carry whatever year
// the build happened in and never change. At module scope it is
// evaluated when the server starts, which is often enough for a year
// and stable within a render.
const YEAR = new Date().getFullYear();

const helpAndLegal = [
    { label: "Help", href: "/help" },
    { label: "Contact", href: "/contact" },
    { label: "Terms", href: "/legal/terms" },
    { label: "Privacy", href: "/legal/privacy" },
];

export function AppFooter() {
    // Drawn for the dashboard (docs/restyle/mockups/82, 83), which is
    // ink -- but it is also the footer of /dashboard, /admin, /loyalty
    // and /stamp, and those are paper. Hard-coded dark-palette greys
    // put it at 2.2:1 on every one of them, with a hover that turned
    // paper on paper and a border nobody could see.
    //
    // brand-muted and currentColor flip with the surface instead.
    return (
        <footer className="hidden flex-wrap items-center justify-between gap-x-5 border-t border-current/15 pt-1.5 text-brand-muted print:hidden lg:flex">
            <span className="inline-flex min-h-11 items-center text-sm">
                {/* The year, worked out rather than typed: a footer
                    that says last year is the cheapest way to look
                    abandoned. */}
                Promotello, {YEAR}
            </span>

            <nav aria-label="Help and legal" className="flex flex-wrap gap-x-[18px]">
                {helpAndLegal.map((link) => (
                    <Link
                        key={link.href}
                        href={link.href}
                        className="inline-flex min-h-11 items-center px-1 text-sm font-medium hover:underline"
                    >
                        {link.label}
                    </Link>
                ))}
            </nav>
        </footer>
    );
}

// The same four links for a phone, shown inside the More tab and the
// customer area's You tab (mockup 83).
export function HelpAndLegalLinks() {
    return (
        <section className="lg:hidden">
            <h2 className="font-heading text-xl font-extrabold tracking-tight">Help and legal</h2>

            <ul className="mt-3 flex flex-col">
                {helpAndLegal.map((link) => (
                    <li key={link.href}>
                        <Link
                            href={link.href}
                            className="flex min-h-12 items-center justify-between border-t border-[#3A3731] text-base font-semibold"
                        >
                            {link.label}
                            <span aria-hidden="true" className="text-[#A8A39A]">
                                ›
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>

            <p className="mt-4 text-sm text-[#A8A39A]">
                Promotello, {YEAR}
            </p>
        </section>
    );
}

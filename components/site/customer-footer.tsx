import Link from "next/link";

import { Wordmark } from "@/components/wordmark";

import { companyDisclosure } from "@/lib/legal";
import { CUSTOMER_HOME } from "@/lib/customer-menu";
import { cn } from "@/lib/utils";

// One footer for everything a customer sees: an offer's page, a place's
// page and their own area (mockup 209, drawn to go with the header in
// 206, and shown in place at the end of 203, 205, 207 and 208).
//
// An ink band under the cream page, in two versions. Which one is a
// question about the page, not about the person: an offer's page and a
// place's page carry "Run a business? Claim your free page", because a
// stranger reading one may run a shop and not know this exists. Inside
// the customer area they have already signed up, so that line would be
// selling them something they have.
//
// This was 82's slim line -- the year against four links, desktop only,
// because the tabs held the foot of a phone. It shows on a phone now,
// with room under it for the tabs (209's fourth scenario).

// Read once when the module loads, not on every render: Next refuses to
// prerender a page holding an unstable value, and this footer broke
// `npm run build` on every page carrying it the first time. The e2e
// suite runs against `npm run dev`, so nothing caught it.
// components/site/footers.tsx says the same at its own YEAR.
const YEAR = new Date().getFullYear();

// Five, in the mockup's order. Help is the customer's half of the help
// pages: /help opens the business articles with a link across, which is
// the wrong way round for somebody reading an offer. Terms and Privacy
// live under /legal, where the real pages are -- 209 draws them at
// /terms and /privacy, which have never existed.
const LINKS = [
    // The customer's own How it works (218, 219), not the business
    // page of the same name: somebody reading an offer who presses
    // this wants the thing they are in the middle of explained, not a
    // pitch for running a place.
    { href: "/me/how-it-works", label: "How it works" },
    { href: "/me/help", label: "Help" },
    { href: "/me/contact", label: "Contact" },
    { href: "/legal/terms", label: "Terms" },
    { href: "/legal/privacy", label: "Privacy" },
];

// 209 section 3: cream at rest, underlined under a cursor, and the
// Button's 3px ring held 4px off for the keyboard -- further out than a
// button's 2px, because these sit in a column with nothing around them.
const LINK =
    "inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-paper no-underline hover:underline hover:underline-offset-4 outline-none focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brand-paper";

export function CustomerFooter({ variant }: { variant: "public" | "area" }) {
    const forStrangers = variant === "public";

    return (
        <footer
            className={cn(
                "mt-auto flex flex-col bg-brand-ink font-sans text-brand-paper",
                // 209, redrawn: on a phone the band is tighter and its
                // links wrap in one row, which took about half the
                // height off it.
                "gap-2 px-4 pt-[22px] lg:gap-[18px] lg:px-7 lg:pt-[30px]",
                // 18px at the foot on a phone and 22px on a desktop,
                // except on a phone in the customer area, where the
                // tabs are fixed over it: 100px, and the home
                // indicator on top of that -- which the mockup cannot
                // draw -- so the last line is never under either.
                forStrangers
                    ? "pb-[18px] lg:pb-[22px]"
                    : "pb-[18px] max-lg:pb-[calc(100px+env(safe-area-inset-bottom))] lg:pb-[22px]",
            )}
        >
            {/* On a desktop the logo block and the links are one row,
                28px apart; on a phone they are two of the band's own
                children, 8px apart, which is how 209 draws it. */}
            <div className="max-lg:contents lg:flex lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-7">
                <div className="flex flex-col gap-1.5">
                    <Wordmark href={CUSTOMER_HOME} className="w-[120px]" />

                    <span className="text-[14.5px] leading-[1.45] text-[#A8A39A]">
                        Stamp cards and offers from the places you go.
                    </span>
                </div>

                {/* One row that wraps, at both widths. */}
                <nav
                    aria-label="Help and legal"
                    className="flex flex-wrap gap-x-[22px] lg:gap-x-[26px]"
                >
                    {LINKS.map((link) => (
                        <Link key={link.href} href={link.href} className={LINK}>
                            {link.label}
                        </Link>
                    ))}
                </nav>
            </div>

            <div aria-hidden="true" className="border-t border-[#3A3731]" />

            {/* The year and, on a public page, the one thing this footer
                offers a business. On a phone the business line comes
                first, with the year under it. */}
            <div className="max-lg:contents lg:flex lg:min-h-7 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-5">
                {forStrangers && (
                    <span className="flex min-h-11 items-center gap-1.5 text-[15px] text-[#D9D4C8] lg:order-2 lg:min-h-0">
                        Run a business?{" "}
                        <Link
                            href="/"
                            className="font-semibold text-brand-accent underline underline-offset-[3px] hover:text-[#B6DE38]"
                        >
                            Claim your free page
                        </Link>
                    </span>
                )}

                <span className="text-[14px] leading-[normal] text-[#A8A39A] lg:order-1">Promotello, {YEAR}</span>
            </div>

            {/* The registered name, number and office. UK trading
                disclosures want them on the site (lib/legal.ts), and
                these pages had them while they wore the marketing
                footer -- replacing it took them off an offer's page
                and a place's page with it. 209 does not draw this, so
                it is as quiet as it can be: the year's colour, a step
                smaller, under everything. */}
            <span className="text-[13px] leading-[1.45] text-[#A8A39A]">{companyDisclosure()}</span>
        </footer>
    );
}

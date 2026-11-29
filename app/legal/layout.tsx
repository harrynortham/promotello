import Link from "next/link";

import { MarketingFooter } from "@/components/site/footers";
import { MarketingHeader } from "@/components/site/headers";

// docs/restyle/mockups/32-legal-page.html.
//
// It had a header and footer of its own, which is how it came to be
// pointing at /business after that became a redirect. The site has
// one header and one footer now, and this uses them.
const policyLinks = [
    { label: "Privacy", href: "/legal/privacy" },
    { label: "Terms", href: "/legal/terms" },
    { label: "Cookies", href: "/legal/cookies" },
    { label: "Refunds", href: "/legal/refunds" },
    { label: "Restricted businesses", href: "/legal/restricted-businesses" },
];

export default function LegalLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col bg-brand-ink text-brand-paper">
            <MarketingHeader />

            <div className="mx-auto w-full max-w-[1120px] flex-1 px-5 pb-16 pt-8">
                <nav
                    aria-label="Breadcrumb"
                    className="flex flex-wrap items-center gap-2 text-sm text-brand-paper/60"
                >
                    <Link href="/" className="hover:text-brand-paper">
                        Promotello
                    </Link>
                    <span aria-hidden="true">/</span>
                    <span>Legal</span>
                </nav>

                {/* The policy itself, on paper. Long prose on ink is a
                    wall, and these are read in a hurry by somebody
                    checking one clause. */}
                <div className="mt-6 rounded-[28px] bg-brand-paper text-brand-ink">
                    {children}
                </div>

                <nav
                    aria-label="Other policies"
                    className="mt-8 flex flex-wrap gap-x-7 gap-y-1.5 border-t border-[#3A3731] pt-4"
                >
                    {[...policyLinks, { label: "Contact", href: "/contact" }].map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="flex min-h-11 items-center text-[15px] font-semibold text-brand-paper/70 hover:text-brand-paper"
                        >
                            {link.label}
                        </Link>
                    ))}
                </nav>
            </div>

            <MarketingFooter />
        </div>
    );
}

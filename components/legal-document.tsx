import Link from "next/link";
import type { ReactNode } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { companyLine } from "@/lib/legal";

// A legal page, drawn as docs/restyle/mockups/32-legal-page.html has
// it: one cream card on ink, 780 wide, with the title, when it was
// last updated, what is in it, and the sections themselves.
//
// Every value here is the mockup's own. The page it replaced was
// never restyled -- it still wore the theme's muted greys and ran
// the full width of the screen, which is a wall of prose to somebody
// checking one clause.
//
// The text, the dates and the company details are the pages' own and
// are not touched by this: each page hands over its sections and this
// draws them.

export type LegalSection = {
    id: string;
    title: string;
    content: ReactNode;
};

type LegalDocumentProps = {
    title: string;
    description: string;
    updatedAt: string;
    effectiveDate?: string;
    version?: string;
    summary?: string[];
    sections: LegalSection[];
    draft?: boolean;
    /** This page's own route, so the pill row can leave it out. */
    self?: string;
};

const policies = [
    { label: "Privacy", href: "/legal/privacy" },
    { label: "Terms", href: "/legal/terms" },
    { label: "Cookies", href: "/legal/cookies" },
    { label: "Refunds", href: "/legal/refunds" },
    { label: "Restricted businesses", href: "/legal/restricted-businesses" },
];

export function LegalDocument({
    title,
    description,
    updatedAt,
    effectiveDate,
    version,
    summary,
    sections,
    draft = false,
    self,
}: LegalDocumentProps) {
    return (
        <>
            {/* The breadcrumb is the document's, not the layout's:
                it names the page, and only the page knows that. */}
            <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-2 text-[15px] font-semibold leading-[normal] text-[#A8A39A]"
            >
                <Link
                    href="/legal/terms"
                    className="inline-flex min-h-11 items-center text-[#F4F0E6] underline hover:text-[#C8F53C]"
                >
                    Legal
                </Link>
                <span aria-hidden="true">/</span>
                {/* The mockup draws this as a link; every href in it
                    is #top, so that is the mockup being a flat file.
                    A breadcrumb's last crumb is where you already
                    are, so it is marked as such and not a link. */}
                <span aria-current="page" className="inline-flex min-h-11 items-center">
                    {title}
                </span>
            </nav>

        <article
            // 780 and centred, as the mockup has it. Prose reads
            // badly at 1120, which is what this was.
            className="mx-auto flex w-full max-w-[780px] flex-col gap-[22px] rounded-[28px] bg-[#F4F0E6] p-[clamp(28px,5vw,64px)] text-[#151412] [line-height:normal]"
        >
            <h1 className="m-0 font-heading text-[clamp(36px,5.4vw,56px)] font-extrabold leading-[0.98] tracking-[-1.5px]">
                {title}
            </h1>

            <p className="m-0 text-[15px] font-semibold leading-[normal] text-[#4F4A42]">
                Last updated {updatedAt}
            </p>

            {draft && (
                <Alert kind="warning">
                    <AlertDescription>
                        This policy is a draft and is not in force yet.
                    </AlertDescription>
                </Alert>
            )}

            <nav
                aria-label="On this page"
                className="flex flex-col gap-1 rounded-[16px] bg-[#E8E2D3] px-5 py-4"
            >
                <span className="text-[13px] font-semibold uppercase leading-[normal] tracking-[1.2px] text-[#4F4A42]">
                    On this page
                </span>

                {sections.map((section, index) => (
                    <Link
                        key={section.id}
                        href={`#${section.id}`}
                        className="flex min-h-11 items-center text-[16px] font-semibold leading-[normal] text-[#151412] underline"
                    >
                        {index + 1}. {section.title}
                    </Link>
                ))}
            </nav>

            <p className="m-0 text-[18px] leading-[1.6] text-[#2E2B26]">{description}</p>

            {summary && summary.length > 0 && (
                <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[18px] leading-[1.6] text-[#2E2B26]">
                    {summary.map((line) => (
                        <li key={line}>{line}</li>
                    ))}
                </ul>
            )}

            {(effectiveDate || version) && (
                <p className="m-0 text-[15px] font-semibold text-[#4F4A42]">
                    {[effectiveDate && `In force from ${effectiveDate}`, version]
                        .filter(Boolean)
                        .join(" · ")}
                </p>
            )}

            {sections.map((section, index) => (
                <section key={section.id} id={section.id} className="scroll-mt-28">
                    <h2 className="m-0 mt-2.5 font-heading text-[28px] font-extrabold leading-[1.05] tracking-[-0.6px]">
                        {index + 1}. {section.title}
                    </h2>

                    {/* The pages write their own prose, so the type
                        is set here rather than asked of each of
                        them. A long URL or a wide table in a policy
                        must not push the page sideways on a phone. */}
                    <div className="legal-prose mt-3 text-[18px] leading-[1.6] text-[#2E2B26] [overflow-wrap:anywhere] [&_table]:block [&_table]:overflow-x-auto">
                        {section.content}
                    </div>
                </section>
            ))}

            <p className="m-0 mt-2.5 border-t-2 border-[#151412] pt-4 text-[15px] text-[#4F4A42]">
                {companyLine()}
            </p>

        </article>

            {/* Outside the card, as the mockup has it, and centred
                under it. These sit on ink, so they take the page's
                own paper colour rather than the card's. */}
            <nav
                aria-label="Other legal pages"
                className="mx-auto flex w-fit flex-wrap justify-center gap-2 leading-[normal]"
            >
                {policies
                    .filter((policy) => policy.href !== self)
                    .map((policy) => (
                        <Link
                            key={policy.href}
                            href={policy.href}
                            className="flex min-h-11 items-center rounded-[999px] border-[1.5px] border-[#4A463F] px-4 text-[15px] font-semibold leading-[normal] no-underline hover:text-[#C8F53C]"
                        >
                            {policy.label}
                        </Link>
                    ))}
            </nav>
        </>
    );
}

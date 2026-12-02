import Link from "next/link";
import { inkOn } from "@/lib/bio-sections";

// The offer box on a place's page (mockups 142 and 143). One of the
// two places colour appears; everything else on the page sits on the
// cream.
//
// Its own component rather than a change to components/offer-card.tsx,
// which nine other screens draw -- the offers listing, explore,
// categories, the preview, the dashboard. Restyling here would restyle
// all of them.

const PAPER = "#F4F0E6";

export function PlaceOfferBox({
    accent,
    label,
    title,
    terms,
    href,
    action = "Grab it",
    slim = false,
}: {
    accent: string;
    // "On right now · ends Sunday", from the offer's real dates.
    label: string;
    title: string;
    terms?: string | null;
    href: string;
    action?: string;
    // The second and later offers, with the button beside the words.
    slim?: boolean;
}) {
    const ink = inkOn(accent);
    const quiet = ink === "#151412" ? "#151412" : PAPER;

    const button = (
        <Link
            href={href}
            className="flex min-h-[50px] flex-1 items-center justify-center gap-1.5 self-stretch rounded-full px-5 font-heading text-base font-extrabold no-underline"
            style={{ background: ink, color: ink === "#151412" ? PAPER : "#151412" }}
        >
            {action}
        </Link>
    );

    if (slim) {
        return (
            <section
                className="flex flex-wrap items-center gap-3 rounded-[22px] p-5"
                style={{ background: accent, color: ink }}
            >
                <span className="flex min-w-[160px] flex-1 flex-col gap-1.5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px]" style={{ color: quiet }}>
                        {label}
                    </span>
                    <span className="font-heading text-[19px] font-extrabold leading-[1.1]">{title}</span>
                    {terms && (
                        <span className="text-[15px] leading-[1.45]" style={{ color: quiet }}>
                            {terms}
                        </span>
                    )}
                </span>

                <span className="flex min-w-[120px] flex-none">{button}</span>
            </section>
        );
    }

    return (
        <section
            className="flex flex-col gap-2.5 rounded-[22px] p-5"
            style={{ background: accent, color: ink }}
        >
            <span className="text-[12px] font-semibold uppercase tracking-[1.4px]" style={{ color: quiet }}>
                {label}
            </span>
            <span className="font-heading text-[26px] font-extrabold leading-[1.08]">{title}</span>
            {terms && (
                <span className="text-[15px] leading-[1.45]" style={{ color: quiet }}>
                    {terms}
                </span>
            )}
            <div className="mt-1 flex">{button}</div>
        </section>
    );
}

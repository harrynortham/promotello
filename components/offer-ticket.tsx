import Link from "next/link";

import { Pill, TearLine, Ticket } from "@/components/brand-shapes";

// An offer, as a ticket (docs/restyle/mockups/05-shop-page-example.html).
//
// The first one on a page is the loud one: ink, with the action in the
// accent. The rest are quiet, on the deeper paper, so a shop with four
// offers has one thing to look at rather than four things shouting.
//
// The tear line sits above the action, always. That is what makes it
// read as a ticket rather than as a card with a dashed rule in it.

export function OfferTicket({
    href,
    discount,
    title,
    detail,
    when,
    loud = false,
    accent,
    onAccentInk,
}: {
    href: string;
    discount: string;
    title: string;
    detail?: string | null;
    // "Ends Sunday", or when it can be used. The tilted label.
    when?: string | null;
    loud?: boolean;
    accent: string;
    onAccentInk: string;
}) {
    return (
        <Ticket
            className={loud ? "bg-brand-ink text-brand-paper" : "bg-[#E8E2D3] text-brand-ink"}
        >
            <div className="flex flex-col gap-4 px-7 py-6">
                {when && (
                    <span
                        className="self-start rounded-full border-2 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em]"
                        style={{
                            transform: "rotate(-3deg)",
                            borderColor: loud ? accent : "currentColor",
                            color: loud ? accent : undefined,
                        }}
                    >
                        {when}
                    </span>
                )}

                <div className="flex flex-col gap-1">
                    <h3
                        className={`font-heading font-extrabold tracking-tight ${
                            loud ? "text-[2.1rem] leading-none" : "text-xl leading-tight"
                        }`}
                    >
                        {discount}
                    </h3>
                    <p className={`text-[15px] leading-6 ${loud ? "text-brand-paper/80" : "text-brand-ink/70"}`}>
                        {title}
                    </p>
                    {detail && (
                        <p className={`text-sm leading-6 ${loud ? "text-brand-paper/65" : "text-brand-ink/60"}`}>
                            {detail}
                        </p>
                    )}
                </div>

                <TearLine className={loud ? "border-brand-paper/30" : "border-brand-ink/25"} />

                <Link href={href} className="block">
                    <Pill
                        className="w-full font-heading text-lg font-extrabold"
                        tone="accent"
                        style={{ backgroundColor: accent, color: onAccentInk }}
                    >
                        Grab it
                    </Pill>
                </Link>
            </div>
        </Ticket>
    );
}

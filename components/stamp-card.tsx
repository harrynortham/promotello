import Link from "next/link";
import type { ReactNode } from "react";

import { StampCard as TheCard } from "@/components/cards/stamp-card";
import { cardTheme, rewardHeading } from "@/lib/stamp-card-design";
import { cardFaceLine } from "@/lib/stamp-card-state";
import { initialsOf } from "@/lib/shop-initials";
import { cn } from "@/lib/utils";

// A customer's stamp card: the one on /dashboard/stamp-cards, the one
// they open to use, the preview a business sees while setting theirs
// up, and the picture on a poster. Both sides render this, so what the
// business builds is what the customer gets.
//
// The drawing is components/cards/stamp-card.tsx now -- the one design
// (mockup 214, drawn in place by 132 to 134). This is what the fifteen
// screens that already ask for a card by these names get, and it says
// how each of their props becomes one of the card's.
//
// Two things moved with the redraw, because 132 draws them that way:
// the panel beside the QR is gone -- the card says "Show it when you
// pay" over the QR and the code under it -- and the terms are a link
// that opens them, not a paragraph at the bottom of the card.

export function StampCard({
    businessName,
    businessHref,
    stampsRequired,
    reward,
    stamps,
    rewardsRedeemed = 0,
    active = true,
    terms,
    code,
    qr,
    headline = "reward",
    colour,
    header,
    accent,
    stampIcon,
    landedAt,
    note,
    href,
    lastOne = false,
    finished = false,
    newCardHref,
    className = "",
    id,
}: {
    businessName: string;
    businessHref?: string;
    // A logo on the card. The band draws the place's initials, as 132
    // does; a stored image is not part of that drawing.
    logoUrl?: string | null;
    stampsRequired: number;
    reward: string;
    stamps: number;
    rewardsRedeemed?: number;
    active?: boolean;
    // Opened from the Terms link (134). A string is the old shape and
    // is no longer drawn on the card itself.
    terms?: ReactNode;
    code?: string;
    // Side by side with the QR before; over it now.
    scanTitle?: string;
    scanHint?: string;
    qrSize?: string;
    narrow?: boolean;
    qr?: ReactNode;
    headline?: "reward" | "progress";
    colour?: string | null;
    header?: string | null;
    accent?: string | null;
    stampIcon?: string | null;
    landedAt?: number;
    note?: ReactNode;
    href?: string;
    lastOne?: boolean;
    finished?: boolean;
    newCardHref?: string;
    className?: string;
    id?: string;
}) {
    const collected = Math.min(stamps, stampsRequired);
    const rewardReady = stamps >= stampsRequired && !finished;
    const theme = cardTheme({ colour, header, accent });

    // What the band's label says on the right, which is where the card
    // says how it stands (214).
    const status = finished
        ? "Finished"
        : rewardReady
          ? "Reward ready"
          : `${collected} of ${stampsRequired}`;

    // Which of the card's two lines goes on top. "reward" is the
    // card's own screen (132): what you get, with how far along
    // underneath. "progress" is a list of several (214's third use),
    // where how close each one is matters more than what each gives.
    const sentence = cardFaceLine(stamps, stampsRequired, businessName);
    const count = `${collected} of ${stampsRequired} stamps`;
    const top = headline === "progress" ? sentence : rewardHeading(reward);

    // A finished card is a record: what happened to it, not what to
    // do next. The band says "Finished"; this says why it is.
    const line = [
        finished ? "You claimed the reward on this one." : headline === "progress" ? count : sentence,
        rewardsRedeemed > 0 ? `${rewardsRedeemed} redeemed` : null,
        active ? null : "paused by the business",
        lastOne ? "Last one: this card won't restart." : null,
    ]
        .filter(Boolean)
        .join(" · ");

    return (
        <div
            id={id}
            className={cn(
                "relative",
                // Spent, and it looks it -- the same as a used voucher
                // in the wallet next door. 214 draws no finished card;
                // this is the one thing a list of them needs, so the
                // one still being collected is the one that catches
                // the eye.
                className,
            )}
        >
            {/* A card in a list is a thing to open, and a stamp card
                has no obvious place to put a "view" link without
                taking space from the stamps. So the card itself is the
                link, laid over it rather than around it: the links on
                the card stay links of their own, which nesting would
                not allow. */}
            {href && (
                <Link
                    href={href}
                    className="absolute inset-0 z-10 rounded-[22px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-accent-text"
                >
                    <span className="sr-only">Open your {businessName} card</span>
                </Link>
            )}

            <TheCard
                // No QR, no full card: an example on the dashboard is
                // not a card anybody scans, and a finished one has
                // nothing left to show.
                size={qr && !finished ? "full" : "light"}
                use="list"
                state={finished ? "closed" : rewardReady ? "full" : stamps > 0 ? "going" : "new"}
                colour={theme.header}
                place={{ name: businessName, initials: initialsOf(businessName), href: businessHref }}
                status={status}
                headline={top}
                line={line}
                stamps={stamps}
                required={stampsRequired}
                icon={stampIcon}
                landedAt={landedAt}
                muted={finished}
                code={code}
                qr={qr}
                terms={terms}
                viewPage={
                    businessHref ? (
                        <Link
                            href={businessHref}
                            className="relative z-20 underline underline-offset-[3px]"
                        >
                            View page
                        </Link>
                    ) : undefined
                }
                note={
                    <>
                        {note}
                        {newCardHref && (
                            <Link
                                href={newCardHref}
                                className="relative z-20 w-fit text-[14px] font-semibold underline underline-offset-4"
                            >
                                Your new card here
                            </Link>
                        )}
                    </>
                }
            />
        </div>
    );
}

import Link from "next/link";
import type { ReactNode } from "react";

import { StampCard as TheCard } from "@/components/cards/stamp-card";
import { cardTheme, rewardHeading } from "@/lib/stamp-card-design";
import { cardFaceLine, cardPageLine } from "@/lib/stamp-card-state";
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
    action,
    qrNote,
    qrScale,
    facts,
    footLinks = true,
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
    // What the card asks for, drawn inside its body (76): "Show it
    // when you pay" on a full one, "Open my card" on one on the go.
    action?: ReactNode;
    // Under the code, and under a rule at the card's foot (224).
    qrNote?: ReactNode;
    qrScale?: "card" | "page";
    facts?: ReactNode[];
    // Terms and View page inside the card (132). A card's own page
    // draws them under it instead, as buttons and a row that opens
    // (224), so it turns these off.
    footLinks?: boolean;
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

    // A full card leads with what they have won rather than with how
    // many stamps are on it: 76 draws "Your free coffee is waiting"
    // over "Card full. Show this when you pay." The count is in the
    // band, where it says "Reward ready".
    const top = headline === "progress" && !rewardReady ? sentence : rewardHeading(reward);

    // A card's own page says it differently: the reward is the line
    // above, so this one is only how far along they are (224).
    const page = cardPageLine(collected, stampsRequired);

    // What to do with it, under the stamps (76). A finished card is a
    // record instead: what happened to it, not what to do next.
    const doing =
        headline === "progress"
            ? rewardReady
                ? "Card full. Show this when you pay."
                : "Show your card when you pay."
            : page;

    const line = [
        finished ? "You claimed the reward on this one." : doing,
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
                    // With a button on the card saying the same words
                    // and going to the same place, this would be read
                    // out twice and tabbed through twice. It stays a
                    // tap target and leaves the announcing to the
                    // button.
                    aria-hidden={action ? true : undefined}
                    tabIndex={action ? -1 : undefined}
                    className="absolute inset-0 z-10 rounded-[22px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-accent-text"
                >
                    {action ? null : <span className="sr-only">Open your {businessName} card</span>}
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
                terms={footLinks ? terms : undefined}
                qrNote={qrNote}
                qrScale={qrScale}
                facts={facts}
                viewPage={
                    footLinks && businessHref ? (
                        <Link
                            href={businessHref}
                            className="relative z-20 underline underline-offset-[3px]"
                        >
                            View page
                        </Link>
                    ) : undefined
                }
                // Above the overlay link, like the other links on
                // the card: the overlay covers the whole card, so
                // without this a press on the button lands on it
                // instead and the button is never pressed.
                action={action ? <span className="relative z-20 block">{action}</span> : undefined}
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

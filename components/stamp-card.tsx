import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { FiArrowRight, FiCheck, FiGift } from "react-icons/fi";

import { StampCardStamps } from "@/components/stamp-card-stamps";
import { BRAND_INK } from "@/lib/brand";
import { cardTheme, readableAccent, rewardHeading, rewardWording, tint } from "@/lib/stamp-card-design";
import { cardFaceLine } from "@/lib/stamp-card-state";
import { storedImage } from "@/lib/images";
import { cn } from "@/lib/utils";

// A customer's stamp card: the one on /dashboard/stamp-cards, and the preview
// a business sees while setting theirs up. Both render this, so what the
// business builds is what the customer gets.
export function StampCard({
    businessName,
    businessHref,
    logoUrl,
    stampsRequired,
    reward,
    stamps,
    rewardsRedeemed = 0,
    active = true,
    terms,
    code,
    scanTitle = "Show this to staff",
    scanHint = "They can scan it or type the code.",
    // Big enough for a phone held over it. A poster asks for more: it
    // is read from the other side of a window.
    // Big enough for a phone held over it. A poster asks for more: it
    // is read from the other side of a window.
    qrSize,
    // The card is somewhere narrow — a phone frame on the preview page,
    // not the width of a dashboard. It stays stacked rather than going
    // side by side, because sm: asks how wide the WINDOW is, and the
    // window being wide says nothing about the box the card is in.
    //
    // Tried as a container query first. @container sets
    // container-type: inline-size, which makes the card's width stop
    // depending on its contents — and inside the shrink-to-fit parent
    // on the sales pack it collapsed the card to two pixels. A prop
    // says the same thing without changing how any other card is laid
    // out.
    narrow = false,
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
    // A link on the name, on the customer's own card.
    businessHref?: string;
    logoUrl?: string | null;
    stampsRequired: number;
    reward: string;
    stamps: number;
    rewardsRedeemed?: number;
    active?: boolean;
    terms?: string | null;
    // The customer's own card code. Empty on a poster, where the card
    // is a picture of one nobody holds yet.
    code?: string;
    // What the panel beside the QR says. A card in somebody's phone is
    // shown to staff; the same card on a wall is scanned to get one.
    scanTitle?: string;
    scanHint?: string;
    qrSize?: string;
    narrow?: boolean;
    qr: ReactNode;
    /**
     * Which of the card's two lines goes on top. "reward" is the
     * card's own screen (mockups 132 and 133): what you get, with
     * how far along underneath. "progress" is a list of several
     * (mockup 76), where how close each one is matters more than
     * what each one gives you.
     */
    headline?: "reward" | "progress";
    // The business's chosen look, from its stamp card programme.
    colour?: string | null;
    // Their own two colours, where colour is "custom".
    header?: string | null;
    accent?: string | null;
    stampIcon?: string | null;
    // The stamp that has just been added, which arrives rather than
    // simply being there. Nothing animates without it.
    landedAt?: number;
    // Said beside the count, where somebody watching the stamps land is
    // already looking. Nothing else on the card moves to make room.
    note?: ReactNode;
    // Where the whole card goes when it is pressed. The business's
    // name is still its own link; everything else is the card.
    href?: string;
    // The business has stopped handing this card out. It fills once,
    // pays out once, and is then finished for good — so say so while
    // there is still something to collect.
    lastOne?: boolean;
    finished?: boolean;
    // The card they hold now, where there is one.
    newCardHref?: string;
    className?: string;
    id?: string;
}) {
    const wording = rewardWording(reward);
    const rewardReady = stamps >= stampsRequired && !finished;
    const theme = cardTheme({ colour, header, accent });
    const rewardTint = tint(theme.stamp, 0.1);

    return (
        <article
            id={id}
            className={cn(
                // Mockups 132 and 133, redrawn: 26px corners and an
                // off-white body, not white with a border.
                // The card carries its own ink: it is drawn on dashboard
                // pages whose text is cream, and inheriting that put a
                // cream heading on a cream card.
                "relative overflow-hidden rounded-[26px] bg-[#FBF8F1] text-[#151412]",
                className,
                // The same lift every pressable card in the app has.
                href && "transition duration-200 hover:-translate-y-0.5 hover:shadow-lg",
                // Spent, and it looks it — the same as a used voucher
                // in the wallet next door.
                finished && "opacity-90 hover:opacity-100",
            )}
        >
            {/* A card in a list is a thing to open, and a stamp card
                has no obvious place to put a "view" link without
                taking space from the stamps. So the card itself is
                the link, laid over it rather than around it: the
                business's name underneath stays a link of its own,
                which nesting would not allow. */}
            {href && (
                <Link
                    href={href}
                    className="absolute inset-0 z-10 rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-accent-text"
                >
                    <span className="sr-only">Open your {businessName} card</span>
                </Link>
            )}
            {/* The ink follows the band: the six named colours all
                carry white, and a business's own might not. The colour
                drains out of a finished card: it is history, and the
                one still being collected should be the one that
                catches the eye in a list of them. */}
            <div
                className={cn(
                    // The band: 14px over 18px, which is what the
                    // drawing measures. A narrow card keeps a little
                    // less at the sides.
                    "flex items-center gap-3 py-3.5",
                    narrow ? "px-4" : "px-[18px]",
                    finished && "grayscale",
                )}
                style={{ backgroundColor: theme.header, color: theme.ink }}
            >
                {storedImage(logoUrl) ? (
                    <Image
                        src={storedImage(logoUrl)!}
                        alt=""
                        width={40}
                        height={40}
                        className={cn("rounded-full object-cover", narrow ? "size-8" : "size-10")}
                    />
                ) : (
                    <span
                        className={cn(
                            "flex shrink-0 items-center justify-center rounded-full font-heading font-extrabold tracking-[-0.5px]",
                            narrow ? "size-8 text-[13px]" : "size-10 text-[16px]",
                        )}
                        style={{ backgroundColor: BRAND_INK, color: theme.header }}
                    >
                        {businessName.charAt(0).toUpperCase()}
                    </span>
                )}

                <div className="min-w-0">
                    {businessHref ? (
                        <a
                            href={businessHref}
                            className={cn(
                                "relative z-20 block w-fit max-w-full truncate font-heading font-extrabold tracking-[-0.4px] hover:underline",
                                narrow && "text-sm",
                            )}
                        >
                            {businessName}
                        </a>
                    ) : (
                        <p
                            className={cn(
                                "truncate font-heading font-extrabold tracking-[-0.4px]",
                                narrow ? "text-[15px]" : "text-[19px]",
                            )}
                        >
                            {businessName}
                        </p>
                    )}

                </div>

                {/* What the thing is, which the band says and the body
                    does not need to repeat (mockup 132). */}
                <span
                    className={cn(
                        "ml-auto shrink-0 font-semibold uppercase tracking-[1.2px]",
                        narrow ? "text-[9px]" : "text-[11px]",
                    )}
                >
                    Stamp card
                </span>
            </div>

            {/* 18 at the sides and the top, 6 at the foot, which is
                what the drawing measures: the footer row carries its
                own space. */}
            <div
                className={cn(
                    "flex flex-col",
                    narrow ? "gap-2.5 p-4 pb-1.5" : "gap-3.5 px-[18px] pb-1.5 pt-[18px]",
                )}
            >
                {/* The reward, as the business wrote it. This is the
                    first thing on the card in mockups 132 and 133 --
                    "Your 10th coffee's free" -- where the band used to
                    carry "8 stamps for a free coffee" in small grey
                    text and the card never said what it was for. */}
                <h3
                    className={cn(
                        "m-0 font-heading font-extrabold",
                        narrow
                            ? "text-[19px] leading-[19px] tracking-[-0.5px]"
                            : "text-[30px] leading-[30px] tracking-[-0.9px]",
                    )}
                >
                    {headline === "progress"
                        ? cardFaceLine(stamps, stampsRequired, businessName)
                        : rewardHeading(reward)}
                </h3>

                {finished && (
                    <p className="flex items-center gap-2 rounded-xl bg-brand-ink/5 px-3 py-2 text-sm font-semibold text-brand-ink/70">
                        <FiCheck aria-hidden="true" />
                        Finished: you claimed the reward on this one
                    </p>
                )}

                {rewardReady && (
                    <p
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold"
                        // The accent as it reads rather than as it is: a
                        // pale gold or a teal is picked to carry white
                        // on a stamp, and disappears as words.
                        style={{ backgroundColor: rewardTint, color: readableAccent(theme.stamp, rewardTint) }}
                    >
                        <FiGift aria-hidden="true" />
                        Reward ready: ask staff to redeem it
                    </p>
                )}

                <div className={finished ? "grayscale" : undefined}>
                    <StampCardStamps
                        // Smaller on a narrow card: at full size five
                        // across filled the whole width and the stamps
                        // became the card rather than part of it.
                        size={narrow ? "sm" : undefined}
                        balanced={narrow}
                        stamps={stamps}
                        required={stampsRequired}
                        colour={colour}
                        header={header}
                        accent={accent}
                        icon={stampIcon}
                        landedAt={landedAt}
                    />
                </div>

                <div
                    className={cn(
                        "flex flex-wrap items-center gap-x-3 gap-y-2",
                        narrow ? "mt-2" : "mt-3",
                    )}
                >
                    {/* Mockup 132's sentence, not a count: the stamps
                        are drawn right above it and saying "3 of 8"
                        under eight circles is counting them twice. */}
                    <p className={cn("text-[#3B3833]", narrow ? "text-xs" : "text-[14px] font-medium")}>
                        {/* A finished card is a record: how many it
                            took, not what to do next. */}
                        {headline === "progress" || finished
                            ? `${Math.min(stamps, stampsRequired)} of ${stampsRequired} stamps`
                            : cardFaceLine(stamps, stampsRequired, businessName)}
                        {rewardsRedeemed > 0 && ` · ${rewardsRedeemed} redeemed`}
                        {!active && " · paused by the business"}
                    </p>
                    {note}
                </div>

                {/* The ending, said while there is still something to
                    collect rather than sprung at the till. */}
                {lastOne && (
                    <p className="mt-2 text-xs text-brand-ink/55">
                        Last one: this card won&apos;t restart.
                    </p>
                )}

                {/* No QR to show, so no panel to show it in: an example
                    card on the dashboard is not a card anybody scans,
                    and the empty white square read as a loading
                    failure.

                    A finished card has nothing to show anybody: no code
                    to scan, no stamp to collect. It stays in the list
                    as what it is, something they finished. */}
                {!finished && qr && (
                <div className={cn(
                    "flex flex-col items-center rounded-xl bg-brand-paper text-center",
                    narrow ? "mt-4 gap-2 p-3" : "mt-6 gap-4 p-5",
                    // Side by side once there is room for it. On a card
                    // in a phone frame there is not, and the panel used
                    // to squash "Show this to staff" into a
                    // two-character column.
                    !narrow && "sm:flex-row sm:gap-5 sm:p-4 sm:text-left",
                )}>
                    <div
                        className={cn(
                            "shrink-0 rounded-xl bg-white p-2 [&_svg]:h-full [&_svg]:w-full",
                            qrSize ?? (narrow ? "size-24" : "size-52 sm:size-32"),
                        )}
                    >
                        {qr}
                    </div>

                    <div className="min-w-0">
                        <p className={cn("font-medium", narrow ? "text-xs" : "text-sm")}>
                            {scanTitle}
                        </p>
                        {code && (
                            <p
                                className={cn(
                                    "font-mono font-semibold tracking-[0.2em]",
                                    narrow ? "mt-1 text-sm" : "mt-2 text-lg",
                                )}
                            >
                                {code}
                            </p>
                        )}
                        <p
                            className={cn(
                                "text-brand-ink/70",
                                narrow ? "text-[11px]" : "text-xs",
                                code ? "mt-1" : "mt-2",
                            )}
                        >
                            {scanHint}
                        </p>
                    </div>
                </div>
                )}

                {/* Above the overlay link, where the whole card is one:
                    this goes somewhere else. */}
                {newCardHref && (
                    <Link
                        href={newCardHref}
                        className="relative z-20 mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-accent-text underline-offset-4 hover:underline"
                    >
                        Your new card here
                        <FiArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                )}

                {terms?.trim() && (
                    <p className="mt-4 text-xs leading-5 text-brand-ink/65">{terms.trim()}</p>
                )}
            </div>
        </article>
    );
}

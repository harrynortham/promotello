import Link from "next/link";
import { FiCreditCard } from "react-icons/fi";

import { StampCard } from "@/components/stamp-card";
import type { CustomerStampCardCard } from "./cards";

// The stamp cards page, drawn in mockups 76, 159 and 160. The tile is
// the shared StampCard -- 76 draws the card itself, not a row
// standing in for it -- so there is one of it here, on the home page
// and on the card's own screen.

export function CardsHeader({ subtitle, title = "Stamp cards" }: { subtitle: string; title?: string }) {
    return (
        <div className="flex max-w-[560px] flex-col gap-1.5">
            <h1 className="m-0 font-heading text-[38px] font-extrabold leading-[0.96] tracking-[-1.2px]">
                {title}
            </h1>

            <p className="m-0 text-[16px] text-[#4F4A42]">{subtitle}</p>
        </div>
    );
}

export function CardTile({
    card,
    finished = false,
}: {
    card: CustomerStampCardCard;
    finished?: boolean;
}) {
    return (
        <li>
            <StampCard
                businessName={card.business?.name ?? "Your card"}
                logoUrl={card.business?.logo_url ?? null}
                // The name opens the place. 76 draws the whole tile as
                // one link, but a card is how most people find the
                // place again, and the component already lifts this
                // above the overlay the way it does the new-card link.
                businessHref={
                    card.business?.slug ? `/@${card.business.slug}` : undefined
                }
                stampsRequired={card.stampsRequired}
                reward={card.reward}
                stamps={card.stamps}
                colour={card.cardColour}
                header={card.cardHeader}
                accent={card.cardAccent}
                stampIcon={card.stampIcon}
                qr={false}
                headline={finished ? "reward" : "progress"}
                finished={finished}
                // A card whose place has closed it says so, and points
                // at its replacement. 76 draws neither because it
                // draws three healthy cards, but a closed one is a
                // real state and losing the way through to the new
                // card loses the only way a person finds it.
                lastOne={card.closed && !card.finished && !card.rewardReady}
                newCardHref={
                    card.newCardProgramId ? `/stamp-card/${card.newCardProgramId}` : undefined
                }
                href={`/stamp-card/${card.programId}`}
            />

            {card.rewardReady && !finished && (
                <Link
                    href={`/stamp-card/${card.programId}`}
                    // Three of these on a page say the same four
                    // words, so the label says which card it opens.
                    aria-label={`Show your ${card.business?.name ?? "card"} card when you pay`}
                    className="mt-2.5 inline-flex min-h-12 items-center rounded-full bg-[#151412] px-5 font-heading text-[16px] font-extrabold text-[#F4F0E6]"
                >
                    Show it when you pay
                </Link>
            )}
        </li>
    );
}

// 76's panel, and 160's. Same words in both.
export function HowYouGetAStamp() {
    return (
        <section className="flex max-w-[560px] flex-col gap-2.5 rounded-[22px] bg-[#E8E2D3] p-[18px]">
            <span className="font-heading text-[19px] font-extrabold">How you get a stamp</span>

            <span className="text-[15px] leading-[1.45] text-[#151412]">
                Open the card when you pay and show the code. Staff scan it and the stamp lands
                straight away.
            </span>
        </section>
    );
}

export function SpottedAPoster() {
    return (
        <section className="flex max-w-[560px] flex-col gap-2.5 rounded-[22px] bg-[#E8E2D3] p-[18px]">
            <span className="font-heading text-[19px] font-extrabold">Spotted a poster?</span>

            <span className="text-[15px] leading-[1.45] text-[#151412]">
                Point your phone&apos;s camera at its QR code. The card opens, and one tap adds
                it.
            </span>
        </section>
    );
}

// The dashed panel from 159 and 160.
export function NothingPanel({
    title,
    line,
    actions,
}: {
    title: string;
    line: string;
    actions: { label: string; href: string; quiet?: boolean }[];
}) {
    return (
        <div className="flex max-w-[560px] flex-col items-start gap-3.5 rounded-[22px] border-2 border-dashed border-[#151412] px-5 py-[26px]">
            <span
                aria-hidden="true"
                className="flex size-14 items-center justify-center rounded-full bg-[#151412] text-[#F4F0E6]"
            >
                <FiCreditCard className="size-6" />
            </span>

            <h2 className="m-0 font-heading text-[26px] font-extrabold leading-none tracking-[-0.6px]">
                {title}
            </h2>

            <p className="m-0 text-[16px] leading-[1.5] text-[#4F4A42]">{line}</p>

            {actions.map((action) => (
                <Link
                    key={action.href}
                    href={action.href}
                    className={
                        action.quiet
                            ? "inline-flex min-h-[52px] w-full items-center justify-center rounded-full border-2 border-[#151412] px-3 font-heading text-[16px] font-extrabold text-[#151412]"
                            : "inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#151412] px-3 font-heading text-[16px] font-extrabold text-[#F4F0E6]"
                    }
                >
                    {action.label}
                </Link>
            ))}
        </div>
    );
}

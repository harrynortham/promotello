import Link from "next/link";

// The pieces of the customer area's home page, drawn in mockups 75
// (phone) and 81 (desktop). Every value here is measured off them.

export function Greeting({ greeting, summary }: { greeting: string; summary: string }) {
    return (
        <div className="flex flex-col gap-1.5">
            <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[0.94] tracking-[-1.4px] sm:text-[64px] sm:tracking-[-2px]">
                {greeting}
            </h1>

            <p className="m-0 text-[18px] text-[#4F4A42]">{summary}</p>
        </div>
    );
}

// "It's on the house". A whole card filled, waiting to be handed
// over -- the loudest thing on the page, and the only lime panel.
export function RewardReady({
    reward,
    placeName,
    href,
    alsoReady,
}: {
    reward: string;
    placeName: string;
    href: string;
    alsoReady: number;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <Link
                href={href}
                className="flex flex-col gap-2.5 rounded-[22px] bg-[#C8F53C] px-[26px] py-5 text-[#151412]"
            >
                <span className="-rotate-3 self-start rounded-md bg-[#151412] px-[9px] py-1 font-heading text-[12px] font-extrabold uppercase tracking-[1px] text-[#C8F53C]">
                    It&apos;s on the house
                </span>

                <span className="font-heading text-[30px] font-extrabold leading-[0.96] tracking-[-0.8px]">
                    {reward}
                </span>

                <span className="text-[15px] font-semibold">{placeName} · card full</span>

                <span className="self-stretch rounded-full bg-[#151412] p-3 text-center font-heading text-[16px] font-extrabold text-[#F4F0E6]">
                    Show it when you pay
                </span>
            </Link>

            {/* Several at once: the mockup draws one, and three lime
                panels stacked would be three shouts. The rest are a
                tap away on the cards page. */}
            {alsoReady > 0 && (
                <Link
                    href="/dashboard/stamp-cards/ready"
                    className="inline-flex min-h-11 items-center text-[14px] font-semibold underline underline-offset-4"
                >
                    And {alsoReady} more ready
                </Link>
            )}
        </div>
    );
}

export function SectionHead({
    title,
    seeAll,
    seeAllHref,
}: {
    title: string;
    seeAll?: string;
    seeAllHref?: string;
}) {
    return (
        <div className="mt-1.5 flex items-baseline justify-between gap-2.5">
            <h2 className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">
                {title}
            </h2>

            {seeAll && seeAllHref && (
                <Link
                    href={seeAllHref}
                    className="inline-flex min-h-11 items-center text-[14px] font-semibold"
                >
                    {seeAll}
                </Link>
            )}
        </div>
    );
}

// A voucher they have already grabbed: ink, with the lime button
// that is the whole point of it.
export function GrabbedOffer({
    placeName,
    title,
    when,
    href,
}: {
    placeName: string;
    title: string;
    when: string | null;
    href: string;
}) {
    return (
        <li>
            <Link
                href={href}
                className="flex flex-col gap-2 rounded-[20px] bg-[#151412] px-6 py-[18px] text-[#F4F0E6]"
            >
                <span className="text-[13px] font-semibold uppercase tracking-[1px] text-[#D9D4C8]">
                    {placeName}
                </span>

                <span className="font-heading text-[23px] font-extrabold leading-[1.02] tracking-[-0.5px]">
                    {title}
                </span>

                {when && <span className="text-[14px]">{when}</span>}

                <span className="self-stretch rounded-full bg-[#C8F53C] p-3 text-center font-heading text-[16px] font-extrabold text-[#151412]">
                    Show when you pay
                </span>
            </Link>
        </li>
    );
}

export function FollowRow({
    title,
    detail,
    href,
}: {
    title: string;
    detail: string;
    href: string | null;
}) {
    return (
        <li className="flex min-h-[60px] items-center gap-3 border-t border-[#CFC8B8] py-1.5">
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[16px] font-semibold [overflow-wrap:anywhere]">{title}</span>
                <span className="text-[13px] text-[#4F4A42]">{detail}</span>
            </span>

            {href && (
                <Link
                    href={href}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-full border-2 border-[#151412] px-3.5 text-[14px] font-semibold"
                >
                    Look
                </Link>
            )}
        </li>
    );
}

// Nothing in a section yet. Quieter than the cards it replaces: a
// line and a way on, not a panel competing with the real ones.
export function NothingYet({
    line,
    action,
    href,
}: {
    line: string;
    action?: string;
    href?: string;
}) {
    return (
        <div className="flex flex-col items-start gap-3 rounded-[20px] border-2 border-dashed border-[#CFC8B8] px-6 py-5">
            <p className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">{line}</p>

            {action && href && (
                <Link
                    href={href}
                    className="inline-flex min-h-11 items-center rounded-full border-2 border-[#151412] px-4 text-[14px] font-semibold"
                >
                    {action}
                </Link>
            )}
        </div>
    );
}

// "How was your visit?" -- asked once, a few days after a stamp or a
// voucher, and only by businesses that want Google reviews.
//
// The mockups do not draw this and I removed it with the old layout.
// It is a working feature with a test behind it, so taking it out was
// a mistake rather than a tidy-up. Drawn in the home page's own style
// now: a cream card rather than the ink tickets, because it is asking
// a favour rather than offering one.
export function ReviewPrompt({
    businessName,
    source,
    visited,
    href,
}: {
    businessName: string;
    source: "voucher" | "stamp_card";
    visited: string;
    href: string;
}) {
    return (
        <li className="flex flex-col gap-3 rounded-[20px] border-2 border-[#151412] bg-white px-6 py-[18px]">
            <span className="flex flex-col gap-0.5">
                <span className="font-heading text-[19px] font-extrabold tracking-[-0.4px]">
                    How was your visit to {businessName}?
                </span>

                <span className="text-[14px] text-[#4F4A42]">
                    {source === "stamp_card" ? "You got a stamp" : "You used an offer"} {visited}.
                    A quick Google review helps them.
                </span>
            </span>

            <a
                href={href}
                className="inline-flex min-h-[50px] w-fit items-center rounded-full bg-[#151412] px-6 font-heading text-[16px] font-extrabold text-[#F4F0E6]"
            >
                Leave a Google review
            </a>
        </li>
    );
}

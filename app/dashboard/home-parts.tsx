import Link from "next/link";

import { Button } from "@/components/ui/button";

// The pieces of the customer area's home page, drawn in mockups 227
// (phone) and 228 (desktop). Every value here is measured off them.
//
// What used to be here and is not any more: RewardReady (the lime
// panel 75 drew, which 227 replaces with the card itself under
// "Ready to use"), FollowRow (a row of text, now the bordered place
// row the Places page draws) and NothingYet (a dashed box per empty
// section -- 227 draws no section at all when there is nothing in
// it).

export function Greeting({ greeting, summary }: { greeting: string; summary: string }) {
    return (
        <div className="flex flex-col gap-1">
            <h1 className="m-0 font-heading text-[38px] font-extrabold leading-[0.96] tracking-[-1.2px] lg:text-[64px] lg:leading-[0.94] lg:tracking-[-2.2px]">
                {greeting}
            </h1>

            <p className="m-0 text-[16px] text-[#4F4A42] lg:text-[18px]">{summary}</p>
        </div>
    );
}

// A section's heading and the way to the rest of it. On a phone the
// link says "See all", because there is no room for more; the full
// wording is what a screen reader hears either way.
export function SectionHead({
    title,
    seeAll,
    href,
}: {
    title: string;
    seeAll: string;
    href: string;
}) {
    return (
        <div className="mt-1.5 flex items-baseline justify-between gap-2.5 lg:mt-2.5">
            <h2 className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.5px] lg:text-[28px]">
                {title}
            </h2>

            <Link
                href={href}
                aria-label={seeAll}
                className="inline-flex min-h-11 items-center whitespace-nowrap text-[15px] font-semibold text-[#151412] underline underline-offset-[3px]"
            >
                <span className="lg:hidden">See all</span>
                <span className="hidden lg:inline">{seeAll}</span>
            </Link>
        </div>
    );
}

// 227 does not draw this one. Nothing else in the product asks for
// a review, so it stays, under the three sections it draws.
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

            <Button variant="ink" size="sm" className="w-fit" render={<a href={href} />} nativeButton={false}>
                Leave a Google review
            </Button>
        </li>
    );
}

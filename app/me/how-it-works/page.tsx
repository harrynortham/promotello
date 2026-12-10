import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { OfferCard } from "@/components/cards/offer-card";
import { StampCard } from "@/components/cards/stamp-card";
import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";
import { Button } from "@/components/ui/button";
import { CARD_PALETTE } from "@/lib/card-design";
import { initialsOf } from "@/lib/shop-initials";
import { createClient } from "@/utils/supabase/server";

// How it works, for the person holding the phone (mockups 218 and
// 219). /me is the short overview and this is the long one: the three
// things in order, each in three steps, then the five questions.
//
// There is nothing about running a place on it except the one line in
// the footer, and the footer's "How it works" points here rather than
// at the business page of the same name.
export const metadata: Metadata = {
    title: "How Promotello works",
    description:
        "Grab an offer, collect stamps, follow the places you go. Free for customers, nothing to download, and it all lives on your phone.",
    alternates: { canonical: "/me/how-it-works" },
};

const SECTIONS = [
    {
        eyebrow: "Offers",
        heading: "Grab it, show it, done.",
        lead: "A place puts something on: a free coffee, two for one, a fiver off.",
        steps: [
            {
                title: "Find one",
                line: "On a poster in the place, on their page, or in their Instagram bio.",
            },
            {
                title: "Grab it",
                line: "One tap. It's kept for you until you use it or it ends.",
            },
            {
                title: "Show it when you pay",
                line: "They scan the code on your phone. That's it used.",
            },
        ],
    },
    {
        eyebrow: "Stamp cards",
        heading: "A stamp every visit.",
        lead: "Like the paper card in your wallet, but it can't get lost or go through the wash.",
        steps: [
            {
                title: "Start a card",
                line: "Scan the poster in the place, or tap Start my card on its page.",
            },
            {
                title: "Show it each visit",
                line: "They scan it and you get a stamp. You can see how many you've got.",
            },
            {
                title: "Fill it and it's yours",
                line: "The last stamp is the reward. Show the card when you pay.",
            },
        ],
    },
    {
        eyebrow: "Places",
        heading: "Follow the ones you like.",
        lead: "Follow a place and we'll tell you when it has a new offer, or when a reward of yours is ready.",
        steps: [
            {
                title: "Tap Follow on a place's page",
                line: "It's added to Places, with what it has on right now.",
            },
            {
                title: "Hear when something's new",
                line: "It shows under What's new, and by email if you want that.",
            },
            {
                title: "Stop any time",
                line: "Unfollow a place, or turn the emails off in Your account.",
            },
        ],
    },
] as const;

const ANSWERS = [
    { question: "Does it cost anything?", answer: "No. It's free for customers, always." },
    {
        question: "Do I need an app?",
        answer:
            "No. It opens in your phone's browser. Sign in with Google or a code we email you, so there's no password either.",
    },
    {
        question: "What if I change my phone?",
        answer: "Sign in on the new one. Your stamp cards and offers come with you.",
    },
    {
        question: "Will you email me a lot?",
        answer:
            "Only about places you follow, and you choose which emails you get in Your account.",
    },
    {
        question: "An offer says it's ended. Why?",
        // "Each offer has an end date" in the mockup. An offer can run
        // until the business stops it (20270404090000), so the page
        // would be promising a rule the product does not enforce.
        answer:
            "Some offers have an end date, and some are limited to one each. The place sets that, not us.",
    },
] as const;

const H2 = "m-0 font-heading text-[30px] font-extrabold leading-[0.98] tracking-[-1px] lg:text-[40px]";
const EYEBROW =
    "text-[12px] font-semibold uppercase leading-[normal] tracking-[1.2px] text-[#4F4A42]";
const LEAD = "m-0 mb-1 text-[16px] leading-[1.5] text-[#4F4A42]";

function Steps({ steps }: { steps: readonly { title: string; line: string }[] }) {
    return (
        <ol className="m-0 flex list-none flex-col border-b border-[#CFC8B8] p-0">
            {steps.map((step, index) => (
                <li
                    key={step.title}
                    className="flex items-start gap-[14px] border-t border-[#CFC8B8] py-[14px]"
                >
                    <span
                        aria-hidden="true"
                        className="flex size-8 flex-none items-center justify-center rounded-[50%] bg-[#151412] font-heading text-[15px] font-extrabold text-brand-paper"
                    >
                        {index + 1}
                    </span>

                    <span className="flex flex-col gap-[3px] leading-[normal]">
                        <strong className="font-heading text-[18px] font-extrabold leading-[1.1] tracking-[-0.3px] lg:text-[19px]">
                            {step.title}
                        </strong>

                        <span className="text-[15.5px] leading-[1.5] text-[#4F4A42]">
                            {step.line}
                        </span>
                    </span>
                </li>
            ))}
        </ol>
    );
}

export default function HowItWorksForCustomersPage() {
    return (
        <div className="flex min-h-dvh flex-col bg-brand-paper text-brand-ink">
            <Suspense fallback={<div className="h-16 bg-brand-ink lg:h-[76px]" />}>
                <CustomerHeader />
            </Suspense>

            <main className="flex-1 px-4 pb-9 pt-6 lg:px-12 lg:pb-[72px] lg:pt-14">
                <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-10 lg:gap-[72px]">
                    <div className="flex max-w-[760px] flex-col gap-2.5">
                        <h1 className="m-0 font-heading text-[44px] font-extrabold leading-[0.92] tracking-[-1.6px] lg:text-[72px] lg:tracking-[-2.6px]">
                            How it works.
                        </h1>

                        <p className="m-0 text-[17px] leading-[1.5] text-[#4F4A42] lg:text-[19px]">
                            Offers and stamp cards from the places you go, kept on your phone.
                            Free, and nothing to download.
                        </p>
                    </div>

                    {SECTIONS.map((section, index) => (
                        <section
                            key={section.eyebrow}
                            // Offers has its picture on the right and
                            // stamp cards on the left: row-reverse,
                            // which keeps the words first for anybody
                            // reading rather than looking (219).
                            className={`flex flex-wrap items-center gap-[22px] lg:gap-x-[72px] lg:gap-y-7 ${
                                index === 1 ? "lg:flex-row-reverse" : ""
                            }`}
                        >
                            <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3">
                                <span className={EYEBROW}>{section.eyebrow}</span>
                                <h2 className={H2}>{section.heading}</h2>
                                <p className={LEAD}>{section.lead}</p>
                                <Steps steps={section.steps} />
                            </div>

                            {index < 2 && (
                                <div
                                    aria-hidden="true"
                                    // w-full as well as the basis: on a
                                    // phone the text's 420px basis wraps
                                    // this onto its own line, and without
                                    // a width of its own the card inside
                                    // it -- which is width:100% -- came
                                    // out at nothing.
                                    className="box-border w-full min-w-0 flex-[0_1_380px] px-2.5 py-1 lg:px-1.5 lg:py-2.5"
                                >
                                    <div className={index === 0 ? "rotate-[2deg]" : "rotate-[-2deg]"}>
                                        {index === 0 ? (
                                            <OfferCard
                                                use="picture"
                                                colour={CARD_PALETTE.tangerine}
                                                place={{
                                                    name: "Odd Sock Coffee",
                                                    initials: initialsOf("Odd Sock Coffee"),
                                                }}
                                                headline="Free flat white with any breakfast"
                                                line="Pop in before 11, weekdays."
                                                code="P5WV6U"
                                            />
                                        ) : (
                                            <StampCard
                                                use="picture"
                                                colour={CARD_PALETTE.mint}
                                                place={{
                                                    name: "Sharp Barbers",
                                                    initials: initialsOf("Sharp Barbers"),
                                                }}
                                                headline="One more and your next cut is half price"
                                                stamps={4}
                                                required={5}
                                                icon="scissors"
                                                line="4 of 5 stamps"
                                            />
                                        )}
                                    </div>
                                </div>
                            )}
                        </section>
                    ))}

                    <section className="flex flex-col gap-3.5">
                        <h2 className={H2}>Good to know</h2>

                        <div className="grid grid-cols-1 border-b border-[#CFC8B8] lg:grid-cols-2 lg:gap-x-14">
                            {ANSWERS.map((answer) => (
                                <div
                                    key={answer.question}
                                    className="flex flex-col gap-[5px] border-t border-[#CFC8B8] py-4"
                                >
                                    <h3 className="m-0 font-heading text-[18px] font-extrabold leading-[normal] tracking-[-0.3px]">
                                        {answer.question}
                                    </h3>

                                    <p className="m-0 text-[15.5px] leading-[1.5] text-[#4F4A42]">
                                        {answer.answer}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <Suspense fallback={<div className="min-h-[136px] rounded-[24px] bg-[#E8E2D3]" />}>
                        <Closing />
                    </Suspense>
                </div>
            </main>

            <Suspense fallback={null}>
                <CustomerFooter variant="public" />
            </Suspense>
        </div>
    );
}

// The only part of the page that depends on who is reading it, so it
// is the only part behind its own boundary: the rest prerenders.
async function Closing() {
    await connection();

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    return (
        <section className="flex flex-wrap items-center justify-between gap-[18px] rounded-[24px] bg-[#E8E2D3] px-5 py-6 lg:px-10 lg:py-9">
            <div className="flex min-w-0 flex-col gap-1.5">
                <h2 className="m-0 font-heading text-[24px] font-extrabold leading-none tracking-[-0.7px] lg:text-[30px]">
                    {user ? "Yours are waiting." : "Got one to grab?"}
                </h2>

                <p className="m-0 text-[16px] leading-[1.45] text-[#4F4A42]">
                    {user
                        ? "Everything you've grabbed and collected is in one place."
                        : "Sign in and it's kept for you. New here? Signing in sets you up."}
                </p>
            </div>

            <Button
                variant="ink"
                size="lg"
                render={<Link href={user ? "/dashboard" : "/login?next=/dashboard"} />}
                nativeButton={false}
            >
                {user ? "Go to my offers and stamp cards" : "Sign in"}
            </Button>
        </section>
    );
}

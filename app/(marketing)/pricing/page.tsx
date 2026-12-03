import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
    FOUNDING_MEMBER_LIMIT,
    FOUNDING_TRIAL_DAYS,
    FREE_LIVE_OFFER_LIMIT,
    TRIAL_DAYS,
    foundingOffer,
    freeFor,
    plans,
} from "@/lib/billing";

import { PlanSwitch, type PlanCard } from "./plan-switch";

// docs/restyle/mockups/23-pricing.html.
//
// Every number here comes from lib/billing.ts and
// lib/founding-places.ts. The mockup has prices typed into it and
// [square brackets] where it did not know the answer; what filled them
// is what the code does:
//
//   - No card is taken to start a trial
//     (payment_method_collection: "if_required"), and a trial that
//     ends without one cancels back to Free rather than charging
//     (missing_payment_method: "cancel").
//   - What Free keeps and what it pauses is lib/plan-loss.ts, which is
//     the same list the downgrade email sends.
//
// One line of the mockup is wrong rather than missing: "Everyone after
// pays £24 and gets 30 days free" sits under the founding block and
// reads as though founding members get 30 days too. They get 90.

const offerWord = FREE_LIVE_OFFER_LIMIT === 1 ? "one live offer" : `${FREE_LIVE_OFFER_LIMIT} live offers`;

export const metadata: Metadata = {
    title: "Business Pricing",
    description: `Start free with ${offerWord}, go Pro for unlimited offers and stamp cards at ${plans.pro_monthly.price}/month, or Growth for automated marketing at ${plans.growth_monthly.price}/month, each with a ${TRIAL_DAYS}-day free trial. Founding members pay ${plans.pro_founding_monthly.price}/month and get ${freeFor(FOUNDING_TRIAL_DAYS)} free.`,
};

// What each plan actually is, from app/llms.txt/route.ts, which is
// where the plans are described once.
const planCards: PlanCard[] = [
    {
        name: "Free",
        monthly: "£0",
        yearly: "£0",
        note: "for good",
        trial: "Stays free",
        points: [
            "Your page at promotello.com/@yourshop",
            `${offerWord.charAt(0).toUpperCase()}${offerWord.slice(1)} at a time`,
            "A QR poster for your window",
            "Vouchers your staff scan on their own phone",
        ],
        cta: "Claim your free page",
    },
    {
        name: "Pro",
        monthly: plans.pro_monthly.price,
        yearly: plans.pro_yearly.price,
        trial: `${freeFor(TRIAL_DAYS)} free to try`,
        points: [
            "Everything in Free",
            "As many offers as you like",
            "A stamp card that brings people back",
            "Posters with scan counts, followers, review prompts, team accounts",
        ],
        cta: "Start Pro free",
        featured: true,
    },
    {
        name: "Growth",
        monthly: plans.growth_monthly.price,
        yearly: plans.growth_yearly.price,
        trial: `${freeFor(TRIAL_DAYS)} free to try`,
        points: [
            "Everything in Pro",
            "Welcome, birthday, win-back and nearly-there messages",
            "Offers that only work in the hours you set",
            "A monthly report in plain words",
        ],
        cta: "Start Growth free",
    },
];

// Each of these is true of the product, and the two the mockup left
// blank are answered from the code rather than from what sounds right.
const questions = [
    {
        question: "Is Free really free?",
        answer: `Yes. Your page and ${offerWord} stay free, with no trial clock on them and nothing to cancel.`,
    },
    {
        question: "What happens when a trial ends?",
        answer: `Starting a trial takes no card. If you have not added one by the last day, the plan simply ends and you go back to Free — nothing is charged. Add a card any time before then and it carries on.`,
    },
    {
        question: "Can I cancel?",
        answer: "Any time, from Billing in your dashboard, and your plan runs to the end of the period you have paid for. Dropping to Free keeps your newest offer live and pauses the rest rather than deleting them, and they come back the moment you do. Stamp cards already in people's phones keep working; you just cannot take on new members until you are back on Pro.",
    },
    {
        question: "What's a founding business?",
        answer: `One of ${foundingOffer()}.`,
    },
    {
        question: "Do my customers pay, or need an app?",
        answer: "No and no. They use their phone's browser, and it is free for them.",
    },
    {
        question: "Is there a contract?",
        answer: "No. Monthly plans run month to month and yearly ones are paid up front; either way you can stop at the end of what you have paid for. Our refunds policy says where you stand if something goes wrong.",
    },
];

function Section({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return <section className={`py-10 sm:py-14 ${className}`}>{children}</section>;
}

function FoundingBanner() {

    return (
        <div className="mt-9 flex flex-wrap items-center justify-between gap-6 rounded-[28px] bg-brand-accent p-7 text-brand-ink sm:p-10">
            <div className="min-w-0 flex-[2_1_320px]">
                <p className="text-sm font-semibold uppercase tracking-[1.5px]">Founding businesses</p>

                <h2 className="mt-3 font-heading text-3xl font-extrabold leading-tight tracking-tight">
                    The first {FOUNDING_MEMBER_LIMIT} businesses get Pro for{" "}
                    {plans.pro_founding_monthly.price} a month, for life.
                </h2>

                <p className="mt-3 max-w-xl leading-7">
                    And the first {freeFor(FOUNDING_TRIAL_DAYS)} are on us. Everyone after pays{" "}
                    {plans.pro_monthly.price} with {freeFor(TRIAL_DAYS)} free.
                </p>
            </div>

            {/* How big the scheme is, not how much of it is gone.
                This counted down from 50 as places were taken, which
                tells a stranger how many businesses have signed up --
                our own number, not theirs, and not one we want on a
                page that is trying to sell them something. The first
                50 is still what the heading promises, and that is
                what this says. */}
            <div className="rounded-[22px] bg-brand-ink px-7 py-5 text-center text-brand-paper">
                <p className="font-heading text-5xl font-extrabold leading-none tracking-tight">
                    {FOUNDING_MEMBER_LIMIT}
                </p>

                <p className="mt-1.5 text-sm text-brand-paper/70">founding places</p>
            </div>
        </div>
    );
}

export default function PricingPage() {
    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto w-full max-w-[1328px] px-6 pb-16 pt-6">
                <Section>
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        Pricing
                    </span>

                    <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        Free to be found.{" "}
                        <span className="text-brand-accent">Pro when it pays.</span>
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        Your page and {offerWord} cost nothing, for as long as you like. Pay when
                        you want regulars, not before.
                    </p>

                    <Suspense fallback={<div className="mt-9 h-44 rounded-[28px] bg-brand-accent/20" />}>
                        <FoundingBanner />
                    </Suspense>
                </Section>

                <Section>
                    <PlanSwitch
                        plans={planCards}
                        yearlyLabel={`Yearly, ${plans.pro_yearly.note?.toLowerCase()}`}
                    />
                </Section>

                <Section>
                    <div className="flex flex-wrap items-center gap-x-12 gap-y-8 rounded-[28px] bg-brand-paper p-7 text-brand-ink sm:p-10 lg:p-12">
                        <div className="min-w-0 flex-[3_1_340px]">
                            <p className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-ink/60">
                                The deal
                            </p>

                            <h2 className="mt-3 font-heading text-4xl font-extrabold leading-[1.05] tracking-tight">
                                If we sent you nobody, tell me.
                            </h2>

                            <p className="mt-4 max-w-xl text-[17px] leading-7 text-brand-ink/70">
                                Your dashboard shows how many customers Promotello sent you. If that
                                number is zero after a month, tell me and we&apos;ll sort it out.
                            </p>

                            <p className="mt-4 text-sm font-semibold">Harry, founder</p>
                        </div>

                        <dl className="flex min-w-0 flex-[2_1_240px] gap-4">
                            {[
                                { value: 14, label: "walked in" },
                                { value: 6, label: "came back" },
                            ].map((tile) => (
                                <div
                                    key={tile.label}
                                    className="flex-1 rounded-[18px] bg-[#E8E2D3] px-5 py-4"
                                >
                                    <dt className="sr-only">{tile.label}</dt>
                                    <dd>
                                        <span className="block font-heading text-4xl font-extrabold tracking-tight">
                                            {tile.value}
                                        </span>
                                        <span className="mt-1 block text-sm text-brand-ink/65">
                                            {tile.label}
                                        </span>
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </Section>

                <Section>
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Fair questions.
                    </h2>

                    <dl className="mt-9 grid gap-5 sm:grid-cols-2">
                        {questions.map((item) => (
                            <div key={item.question} className="rounded-[22px] bg-[#24221F] p-7">
                                <dt className="font-heading text-xl font-extrabold tracking-tight">
                                    {item.question}
                                </dt>
                                <dd className="mt-3 leading-7 text-[#D9D4C8]">
                                    {item.answer}
                                    {item.question === "Is there a contract?" && (
                                        <>
                                            {" "}
                                            <Link
                                                href="/legal/refunds"
                                                className="font-semibold text-brand-accent underline underline-offset-4"
                                            >
                                                Refunds and cancellation
                                            </Link>
                                            .
                                        </>
                                    )}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </Section>

                <Section>
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-[28px] bg-brand-accent p-7 text-brand-ink sm:p-10 lg:p-12">
                        <h2 className="min-w-0 flex-[1_1_320px] font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            Start free. Decide later.
                        </h2>

                        <Link
                            href="/business/register"
                            className="flex min-h-[60px] items-center rounded-full bg-brand-ink px-8 font-heading text-lg font-extrabold text-brand-accent"
                        >
                            Claim your free page
                        </Link>
                    </div>
                </Section>
            </div>
        </main>
    );
}

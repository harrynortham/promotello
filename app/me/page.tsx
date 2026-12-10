import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";
import { Button } from "@/components/ui/button";
import { firstNameOf } from "@/lib/person-name";
import { createClient } from "@/utils/supabase/server";

import { MePictures } from "./pictures";
import { CARD_PALETTE } from "@/lib/card-design";

// The customer's own page: what Promotello is, for the person holding
// the phone rather than the person running the place (mockups 196 to
// 199 -- signed out and signed in, on a phone and on a desktop).
//
// It is where the logo in the customer header goes, for everyone, so
// somebody who taps it from an offer, a place's page or their own area
// lands on something that explains the thing they are in the middle of.
//
// Signed out and signed in read the same, deliberately: the same
// headline, the same four things you get, the same three steps. Only
// the button changes, and the line under it. There is nothing about
// running a place anywhere on it except the one line in the footer.
export const metadata: Metadata = {
    title: "Offers and stamp cards from the places you go",
    description:
        "Free for customers, and nothing to download. Grab an offer from a place you like, collect stamps on your phone, and show them when you pay.",
    alternates: { canonical: "/me" },
};

// The dots are the places' own eight, so they come from the palette
// rather than being written out again (lib/card-design.ts).
const WHAT_YOU_GET = [
    {
        dot: CARD_PALETTE.lime,
        title: "Offers",
        text: "Grab an offer from a place you like and it's kept here until you use it.",
    },
    {
        dot: CARD_PALETTE.mint,
        title: "Stamp cards",
        text: "Collect stamps on your phone. No paper card to lose.",
    },
    {
        dot: CARD_PALETTE.sunshine,
        title: "Your places",
        text: "Follow the places you go, and see what they've got on.",
    },
    {
        dot: CARD_PALETTE.bubblegum,
        title: "What's new",
        text: "We tell you when one of your places has a new offer, or a reward is ready.",
    },
];

const STEPS = [
    {
        title: "Spot it",
        text: "Scan the QR code on a poster, or tap the link on a place's Instagram.",
    },
    {
        title: "Grab it",
        text: "One tap adds the offer or starts the stamp card. Sign in with Google or a code we email you, so there's no password.",
    },
    {
        title: "Show it when you pay",
        text: "Staff scan it on their phone. Your stamp is added, or your offer is used.",
    },
];

const ANSWERS = [
    { question: "Does it cost anything?", answer: "No. It's free for customers." },
    {
        question: "Do I need an app?",
        answer:
            "No. It opens in your phone's browser, and your cards are there whenever you sign in.",
    },
    {
        question: "What does a place see about me?",
        answer:
            "Your first name, and the stamps and offers you've used with them. They don't get your email address.",
    },
    {
        question: "I've lost my phone. Are my stamps gone?",
        answer: "No. Sign in on any phone with the same email and they're all there.",
    },
];

const HEADING = "font-heading font-extrabold text-[30px] leading-[0.98] tracking-[-1px] lg:text-[40px]";
const SUB_HEADING = "mt-1 font-heading font-extrabold text-[22px] leading-[1.05] tracking-[-0.5px]";
const BODY = "text-[15.5px] leading-[1.5] text-brand-muted";

export default function MePage() {
    return (
        <div className="flex min-h-dvh flex-col bg-brand-paper text-brand-ink">
            <Suspense fallback={<div className="h-16 bg-brand-ink lg:h-[76px]" />}>
                <CustomerHeader />
            </Suspense>

            <main className="flex-1 px-4 pb-9 pt-6 lg:px-12 lg:pb-[72px] lg:pt-14">
                <div className="mx-auto flex max-w-[1040px] flex-col gap-9 lg:gap-[72px]">
                    {/* The headline and the pictures sit side by side
                        where there is room, and stack where there is
                        not. 520 and 400 are the mockup's two bases. */}
                    <div className="flex flex-col gap-9 lg:flex-row lg:flex-wrap lg:items-center lg:gap-14">
                        <section className="flex min-w-0 flex-col gap-5 lg:flex-[1_1_520px] lg:gap-[26px]">
                            <div className="flex flex-col gap-3">
                                <h1 className="font-heading text-[42px] font-extrabold leading-[0.93] tracking-[-1.4px] lg:text-[72px] lg:tracking-[-2.6px]">
                                    Offers and stamp cards from the places you go.
                                </h1>
                                <p className="max-w-[520px] text-[17px] leading-[1.45] text-brand-muted lg:text-[20px]">
                                    Free for customers, and nothing to download. Here&apos;s what you get.
                                </p>
                            </div>

                            <Suspense fallback={<ActionWaiting />}>
                                <Action />
                            </Suspense>
                        </section>

                        <div className="min-w-0 lg:flex-[0_1_400px]">
                            <MePictures />
                        </div>
                    </div>

                    <section className="flex flex-col gap-5">
                        <h2 className={HEADING}>What you get</h2>

                        <ul className="m-0 flex list-none flex-wrap gap-3 p-0 lg:gap-4">
                            {WHAT_YOU_GET.map((item) => (
                                <li
                                    key={item.title}
                                    className="box-border flex min-w-0 flex-[1_1_100%] flex-col gap-2 rounded-3xl bg-[#FBF8F1] p-5 lg:flex-[1_1_220px]"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="size-[14px] rounded-[50%]"
                                        style={{ background: item.dot }}
                                    />
                                    <h3 className={SUB_HEADING}>{item.title}</h3>
                                    <p className={BODY}>{item.text}</p>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="flex flex-col gap-5">
                        <h2 className={HEADING}>How it works</h2>

                        <ol className="m-0 flex list-none flex-wrap gap-[22px] p-0 lg:gap-8">
                            {STEPS.map((step, index) => (
                                <li
                                    key={step.title}
                                    className="flex min-w-0 flex-[1_1_240px] flex-col gap-2 border-t border-[#CFC8B8] pt-[18px]"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex size-10 items-center justify-center rounded-[50%] bg-brand-ink font-heading text-[18px] font-extrabold text-brand-paper"
                                    >
                                        {index + 1}
                                    </span>
                                    <h3 className={SUB_HEADING}>{step.title}</h3>
                                    <p className={BODY}>{step.text}</p>
                                </li>
                            ))}
                        </ol>

                        {/* This page is the short version; the long
                            one is its own page (218, 219). */}
                        <Link
                            href="/me/how-it-works"
                            className="inline-flex min-h-11 w-fit items-center text-[15.5px] font-semibold leading-[normal] text-brand-ink underline underline-offset-[3px]"
                        >
                            More on how it works
                        </Link>
                    </section>

                    <section className="flex flex-col gap-2">
                        <h2 className={`${HEADING} mb-2`}>Quick answers</h2>

                        {ANSWERS.map((row) => (
                            <div
                                key={row.question}
                                className="flex flex-col gap-1 border-t border-[#CFC8B8] py-4"
                            >
                                <h3 className="font-heading text-[19px] font-extrabold leading-[normal] tracking-[-0.3px]">
                                    {row.question}
                                </h3>
                                <p className={`${BODY} max-w-[640px]`}>{row.answer}</p>
                            </div>
                        ))}

                        {/* The rule the last answer closes against. */}
                        <div aria-hidden="true" className="border-t border-[#CFC8B8]" />
                    </section>
                </div>
            </main>

            <CustomerFooter variant="public" />
        </div>
    );
}

// The button, and the line under it: the only part of this page that
// has to know who is reading it.
//
// On its own behind a Suspense boundary so the rest of the page is
// prerendered. Reading the session in the page itself held the whole
// route back -- Next says so out loud when cacheComponents is on -- and
// this way the headline, the pictures and the answers are there at once.
const ACTION = "flex flex-col items-stretch gap-2.5 lg:items-start";

async function Action() {
    await connection();

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    const firstName = firstNameOf(user);

    return (
            <div className={ACTION}>
                {/* The one thing the page asks for, and it
                    is on cream, so it is the ink variant.
                    Signing in comes back to the customer
                    area rather than to this page: there is
                    nothing to come back for here. */}
                <Button
                    variant="ink"
                    size="lg"
                    render={
                        <Link href={user ? "/dashboard" : "/login?next=/dashboard"} />
                    }
                    nativeButton={false}
                >
                    {user ? "Go to my offers and stamp cards" : "Sign in"}
                </Button>

                <span className="text-[15px] leading-[normal] text-brand-muted">
                    {user
                        ? firstName
                            ? `You're signed in as ${firstName}.`
                            : // No name on the account, and an email
                              // address is not what somebody is called.
                              "You're signed in."
                        : "New here? Signing in sets up your account. No password to remember."}
                </span>
            </div>
    );
}

// The shape of it while we find out, holding exactly the height the
// words will take -- 60px of button, then two lines on a phone and one
// on a desktop -- so nothing below it moves when they arrive. The same
// answer the bar gives to the same question (mockup 206, scenario 5):
// a plain shape, rather than a Sign in button that may be about to be
// wrong.
function ActionWaiting() {
    return (
        <div aria-hidden="true" className={ACTION}>
            <span className="h-[60px] rounded-[999px] bg-brand-ink/10 lg:w-[220px]" />
            <span className="flex h-[38px] flex-col justify-center gap-2 lg:h-[19px]">
                <span className="h-[11px] max-w-[320px] rounded-[999px] bg-brand-ink/10" />
                <span className="h-[11px] w-2/3 max-w-[220px] rounded-[999px] bg-brand-ink/10 lg:hidden" />
            </span>
        </div>
    );
}

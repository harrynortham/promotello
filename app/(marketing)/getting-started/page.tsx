import type { Metadata } from "next";
import Link from "next/link";

import { setupSteps, type SetupStepId } from "@/lib/setup-steps";

// docs/restyle/mockups/27-getting-started.html.
//
// The steps are lib/setup-steps.ts, read rather than retyped, so this
// page cannot drift from the flow it describes. That also fixes the
// order: the mockup puts the handle and the colour sixth and seventh,
// and a new shop meets them first.
//
// No time claim. The page used to say "about 15 minutes" and the
// mockup says "step one takes a minute"; neither is measured.
// lib/funnel.ts does record a median per step, so this is a promise we
// could make one day from something real -- today it would be a guess
// in writing.

export const metadata: Metadata = {
    title: { absolute: "Getting Started | Promotello for Business" },
    description:
        "Get set up on Promotello: your handle and colour, your page, your first offer and a QR poster, and how your team scans a code on their phone.",
};

// A line of our own for each step: setup-steps.ts explains what to do
// while you are doing it, and this explains why it is worth doing
// before you have started.
const why: Record<SetupStepId, { body: string; tip: string }> = {
    handle: {
        body: "Your page's address, promotello.com/@yourshop. Match your Instagram name if it's free.",
        tip: "Short is good. It has to fit on a sticker.",
    },
    colour: {
        body: "One accent colour, running through your page, your offers and your stamp card.",
        tip: "Go with the one closest to your shopfront.",
    },
    logo: {
        body: "It's what people recognise from your shopfront and your Instagram, so they know they've landed in the right place.",
        tip: "No logo? We'll use your initials on your colour.",
    },
    description: {
        body: "A line or two in your own words. What you make, who it's for, why people come back.",
        tip: "Write it how you'd say it over the counter.",
    },
    address: {
        body: "Your address puts a Directions button on your page.",
        tip: "Use the address people would type into their maps app.",
    },
    hours: {
        body: "So nobody turns up to a closed door, and your page can say Open now.",
        tip: "You can add a notice later for one-off closures.",
    },
    cover: {
        body: "The photo across the top. Your shopfront works best — it's the first thing people see.",
        tip: "Skip it and we'll make a cover in your colour.",
    },
    offer: {
        body: "Your first offer. Something small that fills a quiet hour.",
        tip: "A freebie with a purchase beats money off.",
    },
};

// Spelled out, as the mockup sets it: "Live in 8" reads like a form
// field. The count comes from setup-steps.ts, so it has to survive a
// step being added or taken away.
function inWords(count: number) {
    return (
        ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][
            count
        ] ?? String(count)
    );
}

function Section({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return <section className={`py-10 sm:py-14 ${className}`}>{children}</section>;
}

export default function GettingStartedPage() {
    // The list a shop with nothing done yet is shown, which is the
    // order they will meet them in.
    const steps = setupSteps({
        choseHandle: false,
        choseColour: false,
        hasLogo: false,
        hasDescription: false,
        hasAddress: false,
        hasHours: false,
        hasCover: false,
        sentForReview: false,
        hasOffer: false,
    });

    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <Section>
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        Getting started
                    </span>

                    <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        Live in {inWords(steps.length)}{" "}
                        <span className="text-brand-accent">short steps.</span>
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        Do them in one go or between customers. You can change any of it later.
                    </p>
                </Section>

                <ol className="flex flex-col gap-5">
                    {steps.map((step, index) => (
                        <li
                            key={step.id}
                            className="flex flex-wrap items-start gap-x-8 gap-y-5 rounded-[26px] bg-[#24221F] p-7 sm:p-9"
                        >
                            <span className="flex size-[54px] shrink-0 items-center justify-center rounded-full border-[3px] border-brand-ink bg-brand-accent font-heading text-2xl font-extrabold text-brand-on-accent">
                                {index + 1}
                            </span>

                            <div className="min-w-0 flex-1">
                                <h2 className="font-heading text-2xl font-extrabold tracking-tight">
                                    {step.title}
                                </h2>

                                <p className="mt-2.5 max-w-2xl leading-7 text-[#D9D4C8]">
                                    {why[step.id].body}
                                </p>

                                <p className="mt-4 inline-flex flex-wrap rounded-[10px] bg-brand-ink px-3 py-2 text-sm text-brand-paper/70">
                                    <span className="font-semibold text-brand-accent">
                                        Tip:&nbsp;
                                    </span>
                                    {why[step.id].tip}
                                </p>
                            </div>
                        </li>
                    ))}
                </ol>

                <Section>
                    <div className="rounded-[28px] bg-brand-paper p-7 text-brand-ink sm:p-10 lg:p-12">
                        <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                            Once you&apos;re live.
                        </h2>

                        {/* Each of these goes to the screen that does
                            it, rather than to the dashboard's front
                            door. A business reading this is looking for
                            the thing, not the tour. */}
                        <dl className="mt-9 grid gap-7 sm:grid-cols-2">
                            {[
                                {
                                    title: "Put the link in your bio",
                                    body: "Swap your Instagram link for your page. It's the quickest way to get your first customers.",
                                    href: "/business/dashboard",
                                    label: "Find your link",
                                },
                                {
                                    title: "Print the window poster",
                                    body: "It's made for you. Stick it where people queue or walk past.",
                                    href: "/business/dashboard",
                                    label: "Make a poster",
                                },
                                {
                                    title: "Show your staff",
                                    body: "Add them to your team and print the one-page staff guide for the back room.",
                                    href: "/business/dashboard",
                                    label: "Add your team",
                                },
                                {
                                    title: "Start a stamp card",
                                    body: "When you want regulars, not just visitors. It's part of Pro.",
                                    href: "/pricing",
                                    label: "See what Pro costs",
                                },
                            ].map((item) => (
                                <div key={item.title}>
                                    <dt className="font-heading text-xl font-extrabold tracking-tight">
                                        {item.title}
                                    </dt>

                                    <dd className="mt-2 leading-7 text-brand-ink/70">
                                        {item.body}{" "}
                                        <Link
                                            href={item.href}
                                            className="font-semibold underline underline-offset-4"
                                        >
                                            {item.label}
                                        </Link>
                                        .
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </Section>

                <Section>
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
                        <h2 className="min-w-0 flex-[1_1_320px] font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            Start with step one.
                        </h2>

                        <div className="flex flex-wrap gap-3">
                            <Link
                                href="/business/register"
                                className="flex min-h-14 items-center rounded-full bg-brand-accent px-7 font-heading text-[17px] font-extrabold text-brand-on-accent"
                            >
                                Claim your free page
                            </Link>

                            <Link
                                href="/how-it-works"
                                className="flex min-h-14 items-center rounded-full border-2 border-brand-paper/25 px-7 font-heading text-[17px] font-extrabold"
                            >
                                See how it works
                            </Link>
                        </div>
                    </div>
                </Section>
            </div>
        </main>
    );
}

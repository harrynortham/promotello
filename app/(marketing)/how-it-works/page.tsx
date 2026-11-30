import type { Metadata } from "next";
import Link from "next/link";

import { Pill, Sticker, TearLine, Ticket } from "@/components/brand-shapes";
import { FREE_LIVE_OFFER_LIMIT } from "@/lib/billing";
import { qrSvg } from "@/lib/qr";

// docs/restyle/mockups/21-how-it-works.html.
//
// The page's job is the four moves a customer makes, drawn rather than
// described: a page behind a code, an offer grabbed, a voucher shown,
// a stamp card filling. Everything here is built from the shapes in
// components/brand-shapes.tsx.
//
// The mockup was drawn without the repo to hand, so what it says each
// plan includes is checked against lib/billing.ts, lib/automations.ts
// and app/llms.txt/route.ts rather than copied. What it got wrong is
// noted where it is corrected.

export const metadata: Metadata = {
    title: { absolute: "How It Works | Promotello for Business" },
    description:
        "One page for your place, in your bio and in your window. Customers find you, grab an offer, show it when they pay and come back — and you see every step.",
};

function Section({
    children,
    className = "",
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return <section className={`py-10 sm:py-14 ${className}`}>{children}</section>;
}

function Panel({
    children,
    className = "",
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={`rounded-[28px] p-7 sm:p-10 lg:p-14 ${className}`}>{children}</div>
    );
}

// Each of the four moves is a card: the number inline with the title,
// the words, then the drawing at the foot. They alternate ink and
// paper down the grid, two across.
function Step({
    number,
    title,
    body,
    dark,
    children,
}: {
    number: number;
    title: string;
    body: string;
    dark: boolean;
    children: React.ReactNode;
}) {
    return (
        <li
            className={`flex min-w-0 flex-[1_1_440px] flex-col gap-4 rounded-[26px] p-7 sm:p-8 ${
                dark ? "bg-[#24221F] text-brand-paper" : "bg-brand-paper text-brand-ink"
            }`}
        >
            <div className="flex items-center gap-3.5">
                <span className="flex size-[54px] shrink-0 items-center justify-center rounded-full border-[3px] border-brand-ink bg-brand-accent font-heading text-2xl font-extrabold text-brand-on-accent">
                    {number}
                </span>

                <h3 className="font-heading text-3xl font-extrabold leading-none tracking-tight">
                    {title}
                </h3>
            </div>

            <p className={`text-[17px] leading-6 ${dark ? "text-[#D9D4C8]" : "text-brand-ink/70"}`}>
                {body}
            </p>

            <div className="mt-auto pt-1.5">{children}</div>
        </li>
    );
}

export default async function HowItWorksPage() {
    const posterQr = await qrSvg("https://www.promotello.com/demo");

    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <Section>
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        How it works
                    </span>

                    {/* Two-tone, as the mockup sets it: the turn in the
                        sentence is where the colour changes. */}
                    <h1 className="mt-6 max-w-4xl font-heading text-6xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl">
                        From a scroll <span className="text-brand-accent">to a regular.</span>
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        You set it up once. After that your customers do the work on their own
                        phone: they find you, grab an offer, pop in and come back. You see every
                        step.
                    </p>

                    <div className="mt-8 flex flex-wrap gap-3">
                        <Link
                            href="/business/register"
                            className="flex min-h-14 items-center rounded-full bg-brand-accent px-7 font-heading text-[17px] font-extrabold text-brand-on-accent"
                        >
                            Claim your free page
                        </Link>

                        <Link
                            href="/features"
                            className="flex min-h-14 items-center px-2 font-semibold underline underline-offset-4"
                        >
                            See everything you get
                        </Link>
                    </div>
                </Section>

                <Section>
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Four moves, start to finish.
                    </h2>

                    <ol className="mt-9 flex flex-wrap gap-5">
                        <Step
                            number={1}
                            title="They find you"
                            body="The link in your Instagram bio, a poster in your window, a code on the tables. They all open the same page: yours."
                            dark
                        >
                            <div
                                role="img"
                                aria-label="A bio link and a window poster"
                                className="flex flex-wrap items-center gap-4"
                            >
                                <span
                                    className="rounded-[14px] bg-brand-ink px-5 py-3.5 font-heading text-xl font-extrabold text-brand-accent"
                                    style={{ transform: "rotate(-2deg)" }}
                                >
                                    promotello.com/@yourshop
                                </span>

                                <span
                                    className="flex flex-col items-center gap-1 rounded-[14px] bg-brand-paper p-3 text-brand-ink"
                                    style={{ transform: "rotate(4deg)" }}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="size-16 [&>svg]:size-full"
                                        dangerouslySetInnerHTML={{ __html: posterQr }}
                                    />

                                    <span className="text-[10px] font-semibold uppercase tracking-[1px]">
                                        Scan me
                                    </span>
                                </span>
                            </div>
                        </Step>

                        <Step
                            number={2}
                            title="They grab your offer"
                            body="One tap on their phone. Nothing to download, nothing to print, no account to faff with at the door."
                            dark={false}
                        >
                            <Ticket className="w-full max-w-[300px] bg-brand-ink text-brand-paper">
                                <div className="p-5">
                                    <p className="font-heading text-lg font-extrabold leading-tight">
                                        Free flat white with any breakfast
                                    </p>

                                    <TearLine className="my-4" />

                                    <Pill className="font-heading text-sm font-extrabold">
                                        Grab it
                                    </Pill>

                                </div>
                            </Ticket>
                        </Step>

                        <Step
                            number={3}
                            title="They show it when they pay"
                            body="Your staff scan the code on their own phone and it's done. There's no till to plug in and no kit to buy."
                            dark
                        >
                            <div className="flex items-center gap-4 rounded-[18px] bg-brand-paper p-4 text-brand-ink">
                                <span
                                    aria-hidden="true"
                                    className="size-16 shrink-0 [&>svg]:size-full"
                                    dangerouslySetInnerHTML={{ __html: posterQr }}
                                />

                                <div className="min-w-0">
                                    <Sticker tilt={-3}>It&apos;s yours</Sticker>

                                    <p className="mt-2 font-heading text-xl font-extrabold tracking-[0.12em]">
                                        ODD 4F7K
                                    </p>

                                    <p className="mt-1 text-xs text-brand-ink/60">
                                        Staff scan it on their own phone
                                    </p>
                                </div>
                            </div>
                        </Step>

                        <Step
                            number={4}
                            title="They come back"
                            body="A stamp card on their phone gives them a reason to return, and followers hear the moment you drop something new."
                            dark={false}
                        >
                            <div className="rounded-[18px] bg-[#E8E2D3] p-5">
                                <p className="text-sm font-semibold">
                                    3 more and the next one&apos;s on the house
                                </p>

                                <div className="mt-3 flex flex-wrap gap-2.5" aria-hidden="true">
                                    {Array.from({ length: 8 }, (_, index) => (
                                        <span
                                            key={index}
                                            className={`size-7 rounded-full ${
                                                index < 5
                                                    ? "bg-brand-ink"
                                                    : "border-2 border-dashed border-brand-ink/30"
                                            }`}
                                        />
                                    ))}
                                </div>
                            </div>
                        </Step>
                    </ol>
                </Section>

                <Section>
                    <Panel className="bg-brand-accent text-brand-ink">
                        <h2 className="max-w-3xl font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            And you see the whole way through.
                        </h2>

                        <p className="mt-5 max-w-2xl text-lg leading-8">
                            Linktree counts clicks. A loyalty app counts stamps. Promotello counts
                            who walked in, because it sees both ends.
                        </p>

                        <dl className="mt-9 grid gap-4 sm:grid-cols-4">
                            {[
                                { value: 38, label: "found your page" },
                                { value: 21, label: "grabbed an offer" },
                                { value: 14, label: "walked in" },
                                { value: 6, label: "came back" },
                            ].map((tile) => (
                                <div key={tile.label} className="rounded-[18px] bg-brand-ink/10 p-5">
                                    <dt className="sr-only">{tile.label}</dt>
                                    <dd>
                                        <span className="block font-heading text-4xl font-extrabold tracking-tight">
                                            {tile.value}
                                        </span>
                                        <span className="mt-1 block text-sm">{tile.label}</span>
                                    </dd>
                                </div>
                            ))}
                        </dl>

                        {/* The mockup promises "a daily summary and a
                            monthly report" to everybody. The daily
                            summary is a notification setting on any
                            plan; the monthly report is Growth, which
                            claim_monthly_reports enforces. */}
                        <p className="mt-6 text-sm">
                            Example numbers. Yours are on your dashboard, with a daily summary by
                            email if you want one, and a monthly report on Growth.
                        </p>
                    </Panel>
                </Section>

                <Section>
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Everything in the box.
                    </h2>

                    <p className="mt-4 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        Start on Free with your page and{" "}
                        {FREE_LIVE_OFFER_LIMIT === 1
                            ? "one live offer"
                            : `${FREE_LIVE_OFFER_LIMIT} live offers`}
                        . Go Pro when you want regulars, not just visitors.
                    </p>

                    {/* Each plan label is from app/llms.txt/route.ts,
                        which is where the plans are described once.
                        The mockup marks only the stamp card. */}
                    <ul className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {[
                            {
                                title: "Your page",
                                body: "One address, promotello.com/@yourshop, with your offer, hours, menu, booking and socials. Put things in the order you want and see what gets tapped.",
                            },
                            {
                                title: "Offers",
                                body: "A freebie, money off or two for one. You choose the days, the hours, how many can be grabbed and when it ends.",
                            },
                            {
                                title: "QR posters",
                                body: "Print-ready posters for the window, the counter and the tables. Every scan is counted, so you know which one earns its spot.",
                                plan: "Scan counts on Pro",
                            },
                            {
                                title: "Stamp card",
                                body: "A card on their phone that never gets lost in a coat pocket. You pick the reward and how many stamps it takes.",
                                plan: "Pro",
                            },
                            {
                                title: "Followers",
                                body: "Customers follow your place and hear when a new offer goes live. Your own list, not an algorithm's.",
                                plan: "Pro",
                            },
                            {
                                title: "Team",
                                body: "Add your staff so anyone behind the counter can scan a code. There's a one-page staff guide to print for the back room.",
                                plan: "Pro",
                            },
                            {
                                // The mockup said "a thank-you after a
                                // visit, a prompt to leave a review, a
                                // treat on their birthday". Two of
                                // those are wrong: the welcome reward
                                // goes out on a follow, not a visit,
                                // and review prompts are a Pro feature
                                // rather than an automation. These are
                                // the four in lib/automations.ts.
                                title: "Automations",
                                body: "A reward sent for you at the right moment: when somebody follows you, on their birthday, or when they have not been in for a while.",
                                plan: "Growth",
                            },
                            {
                                title: "Bring a friend",
                                body: "A customer who brings somebody new gets a reward, once that friend has been in and you have scanned them.",
                                plan: "Pro",
                            },
                            {
                                title: "Reports",
                                body: "Who found you, who came in and who came back, in plain words. A daily summary by email if you want one, and a monthly report on Growth.",
                            },
                        ].map((feature) => (
                            <li
                                key={feature.title}
                                className="rounded-[22px] bg-[#24221F] p-7"
                            >
                                <div className="flex flex-wrap items-center gap-3">
                                    <h3 className="font-heading text-xl font-extrabold tracking-tight">
                                        {feature.title}
                                    </h3>

                                    {feature.plan && (
                                        <span className="rounded-full border border-brand-accent/40 px-2.5 py-0.5 text-xs font-semibold text-brand-accent">
                                            {feature.plan}
                                        </span>
                                    )}
                                </div>

                                <p className="mt-2.5 leading-7 text-[#D9D4C8]">{feature.body}</p>
                            </li>
                        ))}
                    </ul>
                </Section>

                <Section>
                    <Panel className="bg-brand-paper text-brand-ink">
                        <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                            What you don&apos;t need.
                        </h2>

                        <dl className="mt-9 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
                            {[
                                {
                                    title: "An app",
                                    body: "Customers use their phone's browser. You do too.",
                                },
                                {
                                    title: "A new till",
                                    body: "Nothing plugs into your till. A phone is the scanner.",
                                },
                                {
                                    title: "A designer",
                                    body: "Add a logo and a colour. The page and posters are made for you.",
                                },
                                {
                                    title: "A spare afternoon",
                                    body: "Setup is a handful of short steps. Do them between customers.",
                                },
                            ].map((item) => (
                                <div key={item.title}>
                                    <dt className="font-heading text-xl font-extrabold tracking-tight">
                                        {item.title}
                                    </dt>
                                    <dd className="mt-2 leading-7 text-brand-ink/70">{item.body}</dd>
                                </div>
                            ))}
                        </dl>
                    </Panel>
                </Section>

                <Section>
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
                        <div className="min-w-0 flex-[1_1_340px]">
                            <h2 className="font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                                Your street&apos;s already looking.
                            </h2>

                            <p className="mt-4 max-w-xl text-lg leading-8 text-[#D9D4C8]">
                                Make a login, add your place, drop your first offer. That&apos;s the
                                lot.
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-3">
                            <Link
                                href="/business/register"
                                className="flex min-h-14 items-center rounded-full bg-brand-accent px-7 font-heading text-[17px] font-extrabold text-brand-on-accent"
                            >
                                Claim your free page
                            </Link>

                            <Link
                                href="/pricing"
                                className="flex min-h-14 items-center rounded-full border-2 border-brand-paper/25 px-7 font-heading text-[17px] font-extrabold"
                            >
                                See pricing
                            </Link>
                        </div>
                    </div>
                </Section>
            </div>
        </main>
    );
}

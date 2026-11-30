import type { Metadata } from "next";
import Link from "next/link";

import { FREE_LIVE_OFFER_LIMIT } from "@/lib/billing";

// How it works (docs/restyle/mockups/126 desktop, 127 phone).
//
// The two mockups carry identical markup and copy. Diffing them line
// by line, the only differences are the page's own padding and gap
// and the hero's top padding, so the four parts reflow on flex-wrap
// alone and there is no separate phone layout to build.
//
// Four parts, alternating dark and paper, each saying what you do and
// what they do. Every value here is the mockup's own: nothing is
// rounded to the nearest token, and where a token is close but not
// equal the mockup's number wins.
//
// The drawings are decorative and marked aria-hidden, as the mockup
// marks them. The QR is the mockup's fixed pattern rather than
// lib/qr.ts, which generates a real scannable code for a real
// business: this one is a picture of a poster, and a working code on
// a marketing page would go somewhere nobody chose.

const QR_PATH = "M0 0h7v1h-7zM8 0h5v1h-5zM14 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM10 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM20 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM12 2h1v1h-1zM14 2h1v1h-1zM16 2h3v1h-3zM20 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM12 3h1v1h-1zM14 3h1v1h-1zM16 3h3v1h-3zM20 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h3v1h-3zM14 4h1v1h-1zM16 4h3v1h-3zM20 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM14 5h1v1h-1zM20 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM11 6h2v1h-2zM14 6h7v1h-7zM8 7h1v1h-1zM10 7h1v1h-1zM0 8h2v1h-2zM8 8h1v1h-1zM10 8h5v1h-5zM17 8h1v1h-1zM0 9h5v1h-5zM8 9h1v1h-1zM11 9h1v1h-1zM16 9h2v1h-2zM19 9h1v1h-1zM1 10h2v1h-2zM5 10h3v1h-3zM10 10h1v1h-1zM14 10h1v1h-1zM16 10h2v1h-2zM1 11h1v1h-1zM4 11h4v1h-4zM9 11h3v1h-3zM13 11h2v1h-2zM17 11h1v1h-1zM1 12h4v1h-4zM6 12h2v1h-2zM10 12h1v1h-1zM14 12h1v1h-1zM16 12h2v1h-2zM9 13h1v1h-1zM14 13h1v1h-1zM18 13h3v1h-3zM0 14h7v1h-7zM9 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM18 14h2v1h-2zM0 15h1v1h-1zM6 15h1v1h-1zM8 15h1v1h-1zM11 15h1v1h-1zM15 15h3v1h-3zM19 15h2v1h-2zM0 16h1v1h-1zM2 16h3v1h-3zM6 16h1v1h-1zM8 16h2v1h-2zM11 16h2v1h-2zM16 16h1v1h-1zM18 16h1v1h-1zM20 16h1v1h-1zM0 17h1v1h-1zM2 17h3v1h-3zM6 17h1v1h-1zM8 17h5v1h-5zM14 17h1v1h-1zM16 17h5v1h-5zM0 18h1v1h-1zM2 18h3v1h-3zM6 18h1v1h-1zM10 18h1v1h-1zM14 18h1v1h-1zM18 18h3v1h-3zM0 19h1v1h-1zM6 19h1v1h-1zM9 19h7v1h-7zM19 19h1v1h-1zM0 20h7v1h-7zM8 20h8v1h-8z";

// The striped awning over a place's name, which is a repeating
// gradient and so the one thing Tailwind cannot say.
const AWNING = {
    background: "repeating-linear-gradient(90deg,#151412 0 12px,#F4F0E6 12px 24px)",
};

export const metadata: Metadata = {
    title: "How it works",
    description:
        "One link for your Instagram bio, offers people show when they pay, QR posters for your window and a stamp card that brings regulars back.",
    alternates: { canonical: "/how-it-works" },
};

type Tone = "dark" | "paper";

// The two palettes the four parts alternate between. Written out once
// rather than guessed at each use.
const TONES = {
    dark: {
        section: "bg-[#24221F] text-brand-paper",
        quiet: "text-[#A8A39A]",
        pill: "bg-brand-paper text-brand-ink",
        body: "text-[#D9D4C8]",
        rule: "border-[#3A3731]",
        item: "text-brand-paper",
        bullet: "bg-brand-accent text-brand-ink",
        well: "bg-brand-ink",
    },
    paper: {
        section: "bg-brand-paper text-brand-ink",
        quiet: "text-[#4F4A42]",
        pill: "bg-brand-ink text-brand-accent",
        body: "text-[#2E2B26]",
        rule: "border-[#CFC8B8]",
        item: "text-brand-ink",
        bullet: "bg-brand-ink text-brand-paper",
        well: "bg-[#E8E2D3]",
    },
} as const;

function Eyebrow({ className = "", children }: { className?: string; children: React.ReactNode }) {
    return (
        <span className={`text-[12px] font-semibold uppercase tracking-[1.5px] ${className}`}>
            {children}
        </span>
    );
}

// One of the two columns under a part: a heading and two numbered
// things, each on its own rule.
function Column({
    tone,
    title,
    items,
}: {
    tone: Tone;
    title: string;
    items: string[];
}) {
    const t = TONES[tone];

    return (
        <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
            <Eyebrow className={t.quiet}>{title}</Eyebrow>

            <ul className="list-none p-0">
                {items.map((item, index) => (
                    <li
                        key={item}
                        className={`flex items-start gap-2.5 border-t py-2.5 text-[16px] leading-[1.4] ${t.rule} ${t.item}`}
                    >
                        <span
                            aria-hidden="true"
                            className={`flex size-6 flex-none items-center justify-center rounded-full text-[12px] font-semibold ${t.bullet}`}
                        >
                            {index + 1}
                        </span>

                        {item}
                    </li>
                ))}

                <li className={`border-t ${t.rule}`} />
            </ul>
        </div>
    );
}

function Part({
    tone,
    number,
    eyebrow,
    pill,
    title,
    body,
    youDo,
    theyDo,
    art,
}: {
    tone: Tone;
    number: string;
    eyebrow: string;
    pill: string;
    title: string;
    body: string;
    youDo: string[];
    theyDo: string[];
    art: React.ReactNode;
}) {
    const t = TONES[tone];

    return (
        <section
            className={`mx-auto box-border flex w-full max-w-[1040px] flex-wrap items-stretch gap-7 rounded-[30px] p-[clamp(20px,3vw,36px)] ${t.section}`}
        >
            <div className="flex min-w-0 flex-[1.5_1_380px] flex-col gap-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                    <span className={`font-heading text-[15px] font-extrabold ${t.quiet}`}>
                        {number}
                    </span>

                    <Eyebrow className={t.quiet}>{eyebrow}</Eyebrow>

                    <span
                        className={`rounded-full px-[9px] py-[3px] text-[11px] font-semibold uppercase tracking-[1px] ${t.pill}`}
                    >
                        {pill}
                    </span>
                </div>

                <h2 className="font-heading text-[clamp(32px,4.4vw,48px)] font-extrabold leading-[0.96] tracking-[-1.4px]">
                    {title}
                </h2>

                <p className={`max-w-[520px] text-[18px] leading-[1.5] ${t.body}`}>{body}</p>

                <div className="mt-1.5 flex flex-wrap gap-5">
                    <Column tone={tone} title="What you do" items={youDo} />
                    <Column tone={tone} title="What they do" items={theyDo} />
                </div>
            </div>

            <div
                aria-hidden="true"
                className={`flex min-h-[320px] min-w-0 flex-[1_1_260px] items-center justify-center overflow-hidden rounded-[22px] ${t.well}`}
            >
                {art}
            </div>
        </section>
    );
}

// The four drawings, at the sizes the mockup gives them. They are not
// shared with the home page's versions: those are smaller, and a
// component that is nearly right in two places is worse than two that
// are each exactly right.

function PhoneArt() {
    return (
        <div className="mt-[70px]">
            <div className="box-border flex w-[220px] flex-col gap-[7px] rounded-[26px] border-[5px] border-[#3A3731] bg-brand-paper p-[11px] text-brand-ink">
                <div className="flex flex-col rounded-[12px] border-2 border-brand-ink bg-brand-accent">
                    <div className="h-[13px] rounded-t-[9px] border-b-2 border-brand-ink" style={AWNING} />

                    <span className="px-1.5 pb-[11px] pt-[9px] text-center font-heading text-[17px] font-extrabold tracking-[-0.4px]">
                        Odd Sock Coffee
                    </span>
                </div>

                <div className="flex flex-col gap-[7px] rounded-[12px] bg-brand-ink px-[13px] py-[11px] text-brand-paper">
                    <span className="font-heading text-[14px] font-extrabold leading-[1.05]">
                        Free flat white with any breakfast
                    </span>

                    <span className="self-start rounded-full bg-brand-accent px-2.5 py-[5px] font-heading text-[11px] font-extrabold text-brand-ink">
                        Grab it
                    </span>
                </div>

                {["Menu", "Opening hours", "Find us"].map((label) => (
                    <span
                        key={label}
                        className="rounded-[9px] border-2 border-brand-ink px-2.5 py-[7px] text-[12px] font-semibold"
                    >
                        {label}
                    </span>
                ))}
            </div>
        </div>
    );
}

function Qr({ size }: { size: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 21 21" fill="#151412" aria-hidden="true">
            <path d={QR_PATH} />
        </svg>
    );
}

function VoucherArt() {
    return (
        <div className="-rotate-[4deg]">
            <div className="box-border flex w-[210px] flex-col items-center gap-2.5 rounded-[20px] bg-brand-ink p-4 text-brand-paper shadow-[0_10px_26px_rgba(0,0,0,0.35)]">
                <Eyebrow className="self-start text-[10px] tracking-[1px] text-[#D9D4C8]">
                    Odd Sock Coffee
                </Eyebrow>

                <span className="self-start font-heading text-[17px] font-extrabold leading-[1.02]">
                    Free flat white with any breakfast
                </span>

                <span className="flex rounded-[12px] bg-brand-accent p-[7px]">
                    <span className="flex rounded-[6px] bg-white p-[5px]">
                        <Qr size={82} />
                    </span>
                </span>

                <span className="text-[12px] font-semibold">Show this when you pay</span>
            </div>
        </div>
    );
}

function PosterArt() {
    return (
        <div className="mt-[30px] rotate-[4deg]">
            <div className="box-border flex w-[190px] flex-col gap-2 rounded-[6px] bg-brand-paper p-3.5 text-brand-ink shadow-[0_10px_26px_rgba(0,0,0,0.4)] aspect-[210/297]">
                <span className="self-start rounded-[4px] bg-brand-ink px-1.5 py-[3px] font-heading text-[9px] font-extrabold text-brand-accent">
                    Odd Sock Coffee
                </span>

                <span className="font-heading text-[21px] font-extrabold leading-[0.95] tracking-[-0.6px]">
                    Free flat white with any breakfast
                </span>

                <div className="mt-auto flex items-end gap-2">
                    <span className="flex rounded-[9px] bg-brand-accent p-[5px]">
                        <span className="flex rounded-[6px] bg-white p-[5px]">
                            <Qr size={52} />
                        </span>
                    </span>

                    <span className="pb-[3px] font-heading text-[11px] font-extrabold leading-[1.05]">
                        Scan to grab it
                    </span>
                </div>
            </div>
        </div>
    );
}

function StampArt() {
    // Five of eight, so "3 more" counts the circles above it.
    const given = 5;
    const total = 8;

    return (
        <div className="-rotate-[4deg]">
            <div className="box-border flex w-[240px] flex-col gap-[9px] rounded-[18px] border-[3px] border-brand-ink bg-brand-accent p-3.5 text-brand-ink shadow-[0_10px_26px_rgba(0,0,0,0.4)]">
                <span className="font-heading text-[15px] font-extrabold">Odd Sock Coffee</span>

                <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: total }).map((_, index) => (
                        <span
                            key={index}
                            className={`box-border aspect-square rounded-full border-[3px] border-brand-ink ${
                                index < given ? "bg-brand-ink" : "bg-transparent"
                            }`}
                        />
                    ))}
                </div>

                <span className="text-[12px] font-semibold">
                    {total - given} more and the next one is on the house
                </span>
            </div>
        </div>
    );
}

function Section({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return (
        <section className={`mx-auto box-border w-full max-w-[1040px] ${className}`}>
            {children}
        </section>
    );
}

export default function HowItWorksPage() {
    // The pill on Offers. One live offer at a time on Free, from the
    // code: the mockup writes "1 live at a time" and that stops being
    // true the moment the limit moves.
    const offersPill = `Free · ${FREE_LIVE_OFFER_LIMIT} live at a time`;

    const week = [
        { label: "Found you", value: "86", width: "100%" },
        { label: "Grabbed an offer", value: "15", width: "17%" },
        { label: "Walked in", value: "12", width: "14%" },
        { label: "Came back", value: "5", width: "8%" },
    ];

    const without = [
        { title: "No app", body: "Customers tap or scan and it opens in their browser." },
        { title: "No new hardware", body: "Staff scan with the phone they already have." },
        { title: "No designer", body: "Your page and posters are made in your colour." },
        {
            title: "No spare afternoon",
            body: "Your page is live as soon as you pick a handle. The rest can wait until you have a minute.",
        },
    ];

    return (
        <main className="flex flex-col gap-7 bg-brand-ink px-5 pb-10 pt-4 text-brand-paper sm:gap-9 sm:px-[clamp(20px,5vw,64px)] sm:pb-14 sm:pt-5">
            {/* Hero */}
            <Section className="flex flex-col gap-5 pb-3 pt-5 sm:pt-11">
                <Eyebrow className="text-[13px] text-[#A8A39A]">How it works</Eyebrow>

                <h1 className="font-heading text-[clamp(48px,8vw,96px)] font-extrabold leading-[0.9] tracking-[-3px]">
                    From a scroll to <span className="text-brand-accent">a regular.</span>
                </h1>

                <p className="max-w-[620px] text-[19px] leading-[1.5] text-[#D9D4C8]">
                    Four parts that work together. Your bio link and your posters bring people to
                    you, an offer gets them through the door, and a stamp card brings them back.
                </p>

                <ul className="flex list-none flex-wrap gap-2 p-0">
                    {[
                        { label: "1 Bio link", href: "#bio-link" },
                        { label: "2 Offers", href: "#offers" },
                        { label: "3 QR posters", href: "#qr-posters" },
                        { label: "4 Stamp card", href: "#stamp-card" },
                    ].map((pill) => (
                        <li key={pill.href}>
                            <Link
                                href={pill.href}
                                className="inline-flex min-h-[44px] items-center rounded-full border-2 border-[#4A463F] px-4 text-[15px] font-semibold text-brand-paper hover:bg-brand-paper/10"
                            >
                                {pill.label}
                            </Link>
                        </li>
                    ))}
                </ul>
            </Section>

            <div id="bio-link" className="scroll-mt-24">
                <Part
                    tone="dark"
                    number="01"
                    eyebrow="For your followers"
                    pill="Free"
                    title="Your Instagram bio link"
                    body="One address with everything people ask you for. Change it once and it changes everywhere."
                    youDo={[
                        "Claim your handle and pick your colour.",
                        "Paste the link into your Instagram bio.",
                    ]}
                    theyDo={[
                        "Tap the link in your bio.",
                        "See your offer, menu, hours and how to find you.",
                    ]}
                    art={<PhoneArt />}
                />
            </div>

            <div id="offers" className="scroll-mt-24">
                <Part
                    tone="paper"
                    number="02"
                    eyebrow="The reason to come in"
                    pill={offersPill}
                    title="Offers"
                    body="Something small is plenty: a free side, a second coffee, money off on a quiet day. You choose the days, the hours and how many."
                    youDo={[
                        "Drop an offer in a minute.",
                        "Scan the code on their phone when they pay.",
                    ]}
                    theyDo={["Tap Grab it. Nothing to download or print.", "Show it when they pay."]}
                    art={<VoucherArt />}
                />
            </div>

            <div id="qr-posters" className="scroll-mt-24">
                <Part
                    tone="dark"
                    number="03"
                    eyebrow="For people walking past"
                    pill="Free"
                    title="QR posters"
                    body="Print-ready posters for your window, your counter and your tables. The code never changes, so the poster outlives the offer."
                    youDo={[
                        "Pick a poster and print it on your own printer.",
                        "Point it at a new offer whenever you like.",
                    ]}
                    theyDo={[
                        "Scan it with their phone camera.",
                        "Land on your offer, your stamp card or your page.",
                    ]}
                    art={<PosterArt />}
                />
            </div>

            <div id="stamp-card" className="scroll-mt-24">
                <Part
                    tone="paper"
                    number="04"
                    eyebrow="For your regulars"
                    pill="On Pro"
                    title="Stamp card"
                    body="A stamp card that lives in their phone, not a coat pocket. You choose the reward and how many stamps it takes."
                    youDo={[
                        "Set the reward and the number of stamps.",
                        "Scan their card when they pay. One tap gives a stamp.",
                    ]}
                    theyDo={[
                        "Join in one tap from your page or a poster.",
                        "Watch the stamps fill up and come back for the reward.",
                    ]}
                    art={<StampArt />}
                />
            </div>

            {/* And you see the whole way through */}
            <Section className="mt-7 flex flex-wrap gap-4">
                <div className="flex min-w-0 flex-[1_1_340px] flex-col justify-center gap-3">
                    <h2 className="font-heading text-[clamp(34px,5vw,56px)] font-extrabold leading-[0.96] tracking-[-1.6px]">
                        And you see the whole way through.
                    </h2>

                    <p className="max-w-[440px] text-[18px] leading-[1.5] text-[#D9D4C8]">
                        Every tap, scan and stamp is counted, so you know which part is bringing
                        people in.
                    </p>
                </div>

                <div className="flex min-w-0 flex-[1.2_1_436px] flex-col gap-1.5 rounded-[28px] bg-[#24221F] p-7">
                    <span className="self-start rounded-full bg-brand-paper px-[9px] py-[3px] text-[11px] font-semibold uppercase tracking-[1px] text-brand-ink">
                        An example week
                    </span>

                    <ul className="mt-2 list-none p-0">
                        {week.map((row) => (
                            <li
                                key={row.label}
                                className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 py-2"
                            >
                                <span className="flex-[0_0_150px] text-[16px] font-semibold">
                                    {row.label}
                                </span>

                                <span className="flex min-w-0 flex-[1_1_200px] items-center gap-2.5">
                                    <span
                                        aria-hidden="true"
                                        className="h-[18px] rounded-r-[4px] bg-brand-accent"
                                        style={{ width: row.width }}
                                    />

                                    <span className="font-heading text-[22px] font-extrabold">
                                        {row.value}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>

                    <span className="text-[13px] text-[#A8A39A]">
                        Your real numbers are on your dashboard.
                    </span>
                </div>
            </Section>

            {/* What you don't need */}
            <Section className="mt-7 flex flex-col gap-5">
                <h2 className="font-heading text-[clamp(34px,5vw,56px)] font-extrabold leading-[0.96] tracking-[-1.6px]">
                    What you don&apos;t need.
                </h2>

                <ul className="flex list-none flex-wrap gap-3 p-0">
                    {without.map((one) => (
                        <li
                            key={one.title}
                            className="flex min-w-0 flex-[1_1_250px] flex-col gap-1.5 rounded-[20px] border-2 border-[#3A3731] p-[18px]"
                        >
                            <span className="font-heading text-[20px] font-extrabold">{one.title}</span>

                            <span className="text-[15px] leading-[1.45] text-[#D9D4C8]">
                                {one.body}
                            </span>
                        </li>
                    ))}
                </ul>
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
                                body: "One address, promotello.com/@yourplace, with your offer, hours, menu, booking and socials. Put things in the order you want and see what gets tapped.",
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
                                body: "Add your staff so anyone on your team can scan a code. There's a one-page staff guide to print for the back room.",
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

            {/* The last word */}
            <Section className="mt-3 flex flex-wrap items-center justify-between gap-5 rounded-[28px] bg-brand-accent p-9 text-brand-ink">
                <h2 className="font-heading text-[clamp(34px,5vw,56px)] font-extrabold leading-[0.96] tracking-[-1.6px]">
                    Your street is already walking past.
                </h2>

                <div className="flex flex-wrap gap-2.5">
                    <Link
                        href="/business/register"
                        className="box-border inline-flex min-h-[56px] items-center justify-center rounded-full bg-brand-ink px-[26px] font-heading text-[18px] font-extrabold text-brand-paper"
                    >
                        Claim your free page
                    </Link>

                    <Link
                        href="/pricing"
                        className="box-border inline-flex min-h-[56px] items-center rounded-full border-2 border-brand-ink px-6 font-heading text-[18px] font-extrabold text-brand-ink"
                    >
                        See pricing
                    </Link>
                </div>
            </Section>
        </main>
    );
}

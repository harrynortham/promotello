"use client";

import { useState, type ReactNode } from "react";
import { FiArrowRight, FiCamera } from "react-icons/fi";

import { PagePicture } from "@/app/(marketing)/features/product-pictures";
import { TearLine } from "@/components/brand-shapes";
import { Charts } from "@/app/(business)/business/(business-dashboard)/[businessId]/how-its-going/how-its-going";
import { paths } from "@/components/business-sidebar-nav";
import { Button } from "@/components/ui/button";
import { RegisterLink } from "@/components/register-link";

const business = "Odd Sock Coffee";

// The dashboard's own tabs, in its own order and under its own names,
// so somebody who signs up after the demo looks for what they already
// saw. Five tabs and a row of pills inside them, which is what
// lib/dashboard-nav.ts gives a real owner; the icons are the rail's
// own, imported rather than matched by eye.
const tabs = [
    {
        id: "today",
        label: "Home",
        screens: [{ id: "overview", label: "Home" }],
    },
    {
        id: "offers",
        label: "Offers",
        screens: [
            { id: "offers", label: "Offers" },
            { id: "redemptions", label: "Used and stamped" },
        ],
    },
    {
        id: "customers",
        label: "Customers",
        screens: [
            { id: "customers", label: "Customers" },
            { id: "stamp_card", label: "Stamp card" },
            { id: "autopilot", label: "On autopilot" },
            { id: "results", label: "How it's going" },
        ],
    },
    {
        id: "page",
        label: "My page",
        screens: [
            { id: "customer", label: "Your page" },
            { id: "profile", label: "Business profile" },
            { id: "posters", label: "QR posters" },
            { id: "photos", label: "Photos" },
        ],
    },
    {
        id: "more",
        label: "More",
        screens: [{ id: "more", label: "More" }],
    },
] as const;

type ScreenId = (typeof tabs)[number]["screens"][number]["id"];

// The redemptions page lists what staff have marked used at the till.
const redemptions = [
    { offer: "Free pastry with any coffee before 10am", code: "HG7K2Q4M8P", when: "Today, 9:12am", status: "Used" },
    { offer: "Two flat whites for £5 on Mondays", code: "HG4R8T1X5N", when: "Today, 8:47am", status: "Used" },
    { offer: "Free pastry with any coffee before 10am", code: "HG9B3L6W2K", when: "Yesterday, 4:02pm", status: "Ready" },
];

type TabId = (typeof tabs)[number]["id"];

const offers = [
    {
        title: "A free pastry with any coffee, before 10am",
        discount: "Free pastry",
        claims: 64,
        used: 51,
        status: "Live now",
        ends: "Ends 31 Dec",
    },
    {
        title: "Two flat whites for £5, Mondays",
        discount: "2 for £5",
        claims: 38,
        used: 29,
        status: "Live now",
        ends: "Ends 31 Dec",
    },
];

const posters = [
    { name: "Front window", scans: 214 },
    { name: "By the counter", scans: 131 },
    { name: "Table cards", scans: 58 },
];

// Every dashboard page opens the same way: the name of the screen,
// one line saying what it is for, and the thing you came to press on
// the right. The demo drew its own "Panel" instead, which is a shape
// the dashboard does not have.
function Screen({
    title,
    description,
    action,
    children,
}: {
    title: string;
    description: string;
    action?: ReactNode;
    children: ReactNode;
}) {
    return (
        <>
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h2 className="font-heading text-[clamp(30px,4.2vw,44px)] font-extrabold leading-[1] tracking-[-1.4px]">
                        {title}
                    </h2>

                    <p className="mt-1.5 text-[15px] text-brand-paper/70">{description}</p>
                </div>

                {action}
            </div>

            <div className="mt-6 flex flex-col gap-[18px]">{children}</div>
        </>
    );
}

// The dark slab the dashboard builds its pages out of.
function Slab({
    title,
    children,
    className = "",
}: {
    title?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section
            className={`flex min-w-0 flex-col gap-3 rounded-3xl bg-[#24221F] p-[26px] ${className}`}
        >
            {title && <h3 className="font-heading text-[22px] font-extrabold">{title}</h3>}
            {children}
        </section>
    );
}

// A row of choices, as every filter in the dashboard is drawn.
function Pills({ label, items }: { label?: string; items: readonly string[] }) {
    return (
        <div className="flex flex-wrap items-center gap-2">
            {label && (
                <span className="text-xs font-semibold uppercase tracking-[1.2px] text-brand-paper/60">
                    {label}
                </span>
            )}

            {items.map((item, index) => (
                <span
                    key={item}
                    className={`inline-flex min-h-11 items-center rounded-full border-2 px-4 text-[15px] font-semibold ${
                        index === 0
                            ? "border-brand-paper bg-brand-paper text-brand-ink"
                            : "border-[#4A463F] text-brand-paper"
                    }`}
                >
                    {item}
                </span>
            ))}
        </div>
    );
}

// The two buttons a page puts beside its title.
function Press({ children, tone = "quiet" }: { children: ReactNode; tone?: "loud" | "quiet" }) {
    return (
        <span
            className={`inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full px-5 text-[15px] font-extrabold ${
                tone === "loud"
                    ? "bg-brand-accent text-brand-on-accent"
                    : "border-2 border-brand-paper text-brand-paper"
            }`}
        >
            {children}
        </span>
    );
}

function Overview() {
    // Home, as the dashboard draws it: the day's line, the two things
    // you press, then "So far" and "Just now" on their dark slabs.
    // Both were written while this sat on cream, so the words were
    // ink -- which on the ink surface is ink on ink.
    const justNow = [
        ["Sam stamped Ellie's stamp card", "2 min ago"],
        ["Voucher used: Free pastry with any coffee", "14 min ago"],
        ["New follower from your window poster", "38 min ago"],
        ["Voucher used: Free flat white with any breakfast", "1 hr ago"],
    ];

    return (
        <Screen
            title={business}
            description="Thursday. Doors open. Let's get some people in."
            action={
                <div className="flex flex-wrap gap-2.5">
                    <Press>
                        <FiCamera aria-hidden="true" className="size-4" />
                        Scan a code
                    </Press>

                    <Press tone="loud">Drop an offer</Press>
                </div>
            }
        >
            <div className="flex flex-wrap items-start gap-[18px]">
                <Slab title="So far" className="flex-[2_1_300px]">
                    <dl className="flex flex-wrap gap-3">
                        {[
                            ["186", "people follow you"],
                            ["94", "hold a stamp card"],
                            ["312", "looked at your page"],
                            ["21", "tapped through to reviews"],
                        ].map(([value, label]) => (
                            <div key={label} className="min-w-0 flex-[1_1_180px]">
                                <dt className="sr-only">{label}</dt>

                                <dd>
                                    <span className="block font-heading text-4xl font-extrabold tracking-tight">
                                        {value}
                                    </span>

                                    <span className="mt-1 block text-sm text-brand-paper/60">
                                        {label}
                                    </span>
                                </dd>
                            </div>
                        ))}
                    </dl>
                </Slab>

                <Slab title="Just now" className="flex-[3_1_340px]">
                    <ul className="flex flex-col divide-y divide-brand-paper/10 text-[15px]">
                        {justNow.map(([text, when]) => (
                            <li
                                key={text}
                                className="flex items-center justify-between gap-4 py-2.5"
                            >
                                <span className="min-w-0">{text}</span>

                                <span className="shrink-0 text-brand-paper/60">{when}</span>
                            </li>
                        ))}
                    </ul>
                </Slab>
            </div>
        </Screen>
    );
}

function DemoStampCard({ stampQr }: { stampQr: string }) {
    return (
        <Screen
            title="Stamp card"
            description="Reward the people who keep coming back."
            action={<Press tone="loud">Change the deal</Press>}
        >
            <Slab className="flex-row flex-wrap items-center gap-8">
                <div className="min-w-0 flex-[3_1_320px]">
                    <h3 className="font-heading text-[30px] font-extrabold leading-[1.1] tracking-[-0.8px]">
                        94 people are collecting
                    </h3>

                    <p className="mt-2 text-[15px] leading-7 text-brand-paper/70">
                        Eight stamps, then a free coffee. Twelve cards are one stamp from
                        full &mdash; those are the people most likely to walk in this week.
                    </p>

                    <div className="mt-5 flex flex-wrap gap-2">
                        <Press tone="loud">Print the staff guide</Press>
                        <Press>Change the look</Press>
                    </div>
                </div>

                <div className="min-w-0 flex-[2_1_240px]">
                    <div
                        aria-hidden="true"
                        className="mx-auto w-full max-w-[220px] [&_svg]:h-auto [&_svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: stampQr }}
                    />

                    <p className="mt-2 text-center text-sm text-brand-paper/60">
                        The code your staff scan
                    </p>
                </div>
            </Slab>

            <div className="flex flex-wrap items-start gap-[18px]">
                <div className="min-w-0 flex-[3_1_340px] rounded-3xl bg-brand-paper p-[26px] text-brand-ink">
                    <h3 className="font-heading text-[22px] font-extrabold">How it works</h3>

                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-7">
                        <li>Customers add your card from your page or a poster.</li>
                        <li>They show it when they pay.</li>
                        <li>You scan it from Home to add a stamp.</li>
                        <li>When it is full they get the reward and the card starts again.</li>
                    </ol>
                </div>

                <Slab title="For whoever's serving" className="flex-[2_1_260px]">
                    <p className="text-[15px] leading-7 text-brand-paper/70">
                        One sheet that shows how to stamp a card. Print it once and stick it up
                        out back.
                    </p>
                </Slab>
            </div>
        </Screen>
    );
}

function Posters({ posterQr }: { posterQr: string }) {
    return (
        <Screen
            title="QR posters"
            description="Every poster in your place, and how many people scanned it."
            action={<Press tone="loud">Make a poster</Press>}
        >
            <div className="flex flex-wrap items-start gap-[18px]">
                <Slab title="Where they are" className="flex-[2_1_280px]">
                    <ul className="flex flex-col divide-y divide-brand-paper/10 text-[15px]">
                        {posters.map(({ name, scans }) => (
                            <li
                                key={name}
                                className="flex items-center justify-between gap-4 py-3"
                            >
                                <span>{name}</span>

                                <span className="shrink-0 font-heading text-xl font-extrabold">
                                    {scans}
                                    <span className="ml-1.5 text-sm font-semibold text-brand-paper/60">
                                        scans
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>

                    <p className="text-[15px] leading-7 text-brand-paper/70">
                        Each poster counts its own scans, so you can see which spot in the room
                        is doing the work.
                    </p>
                </Slab>

                <Slab title="Front window" className="flex-[3_1_320px] items-center">
                    <div
                        aria-hidden="true"
                        className="w-full max-w-[260px] rounded-2xl bg-brand-paper p-5 [&_svg]:h-auto [&_svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: posterQr }}
                    />

                    <p className="text-center text-sm text-brand-paper/60">
                        A4, ready to print. Your colour, your name and the code.
                    </p>
                </Slab>
            </div>
        </Screen>
    );
}

function BusinessProfile() {
    const field = (label: string, value: string, wide = false) => (
        <div key={label} className={wide ? "w-full" : "min-w-0 flex-1"}>
            <span className="block text-sm font-semibold">{label}</span>

            <span className="mt-1.5 block rounded-xl bg-brand-paper px-4 py-3 text-[15px] text-brand-ink">
                {value}
            </span>
        </div>
    );

    return (
        <Screen
            title="Business profile"
            description="The facts about your place. They feed your page, your posters and your stamp card."
            action={<Press>View my page</Press>}
        >
            <div className="flex flex-wrap items-start gap-[18px]">
                <div className="flex min-w-0 flex-[3_1_380px] flex-col gap-[18px]">
                    <Slab title="The basics">
                        <div className="flex flex-wrap gap-4">
                            {field("Business name", business)}
                            {field("Category", "Cafés & coffee")}
                        </div>

                        {field("Tell us in a few words what you do", "Coffee and pastries", true)}
                        {field(
                            "Description",
                            "A small place on the corner. We roast our own and the pastries come out at eight.",
                            true,
                        )}
                    </Slab>

                    <Slab title="Your link">
                        {field("Your link", "oddsockcoffee", true)}

                        <p className="text-sm text-brand-paper/60">
                            The address in your Instagram bio and behind every poster.
                        </p>
                    </Slab>

                    <Slab title="Your colour">
                        <p className="text-sm text-brand-paper/60">
                            Used on your offers, your stamp card and your posters.
                        </p>

                        <div className="flex flex-wrap gap-2">
                            {[
                                ["Lime", "#C8F53C"],
                                ["Coral", "#FF593F"],
                                ["Sunshine", "#FFC53D"],
                                ["Mint", "#5BE1C5"],
                                ["Sky", "#4DA3FF"],
                            ].map(([name, hex], index) => (
                                <span
                                    key={name}
                                    className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-[15px] font-semibold ${
                                        index === 0 ? "border-brand-paper" : "border-[#4A463F]"
                                    }`}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="size-3.5 rounded-full"
                                        style={{ background: hex }}
                                    />
                                    {name}
                                </span>
                            ))}
                        </div>
                    </Slab>
                </div>

                <div className="flex min-w-0 flex-[2_1_260px] flex-col gap-3">
                    <p className="text-xs font-semibold uppercase tracking-[1.2px] text-brand-paper/60">
                        Your setup
                    </p>

                    <Slab>
                        <h3 className="font-heading text-[22px] font-extrabold">
                            <span className="text-brand-accent">8 of 8</span> done. Nicely.
                        </h3>

                        <ul className="flex flex-col gap-2.5 text-[15px]">
                            {[
                                "Logo",
                                "What you're known for",
                                "Where to find you",
                                "When you're open",
                                "A photo",
                                "Handle",
                                "Colour",
                                "First offer",
                            ].map((step) => (
                                <li key={step} className="flex items-center gap-2.5">
                                    <span
                                        aria-hidden="true"
                                        className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-accent text-[12px] font-extrabold text-brand-on-accent"
                                    >
                                        ✓
                                    </span>
                                    {step}
                                </li>
                            ))}
                        </ul>
                    </Slab>

                    <p className="text-[15px] leading-7 text-brand-paper/70">
                        Each finished step makes your page more useful to someone deciding
                        whether to walk in.
                    </p>
                </div>
            </div>
        </Screen>
    );
}

function Redemptions() {
    return (
        <Screen
            title="Used and stamped"
            description="Every offer used, stamp given and reward handed over."
            action={<Press>Download as a spreadsheet</Press>}
        >
            <div className="rounded-3xl bg-brand-paper p-[26px] text-brand-ink">
                <span className="block font-heading text-5xl font-extrabold tracking-tight">
                    38
                </span>

                <span className="mt-1 block text-[15px] font-semibold">offers used</span>
            </div>

            <Pills label="When" items={["Today", "This week", "This month", "Pick dates"]} />
            <Pills label="What" items={["Everything", "Offers", "Stamps", "Rewards"]} />

            <div className="flex flex-wrap items-start gap-[18px]">
                <Slab title="Today" className="flex-[3_1_380px]">
                    <ul className="flex flex-col divide-y divide-brand-paper/10 text-[15px]">
                        {redemptions.map(({ offer, code, when }) => (
                            <li
                                key={code}
                                className="flex items-center justify-between gap-4 py-2.5"
                            >
                                <span className="min-w-0">
                                    {offer}
                                    <span className="block font-mono text-sm text-brand-paper/60">
                                        {code}
                                    </span>
                                </span>

                                <span className="shrink-0 text-brand-paper/60">{when}</span>
                            </li>
                        ))}
                    </ul>
                </Slab>

                <Slab title="Something look wrong?" className="flex-[2_1_260px]">
                    <p className="text-[15px] leading-7 text-brand-paper/70">
                        If a scan was a mistake, take it back within seven days. A voucher goes
                        back to unused and a stamp comes off the card. A reward already handed
                        over stays &mdash; it is in the customer&apos;s hand.
                    </p>
                </Slab>
            </div>
        </Screen>
    );
}

function Offers() {
    return (
        <Screen
            title="Offers"
            description="One good offer beats five nobody remembers."
            action={<Press tone="loud">+ Drop an offer</Press>}
        >
            <Pills label="Show" items={["Live (2)", "Coming up (1)", "Ended (6)", "Drafts (0)"]} />

            <div className="flex flex-wrap items-start gap-[18px]">
                <div className="flex min-w-0 flex-[3_1_380px] flex-col gap-4">
                    {offers.map((offer) => (
                        <article
                            key={offer.discount}
                            className="rounded-3xl bg-brand-paper p-[26px] text-brand-ink"
                        >
                            <div className="flex flex-wrap items-center gap-3">
                                <span className="inline-flex items-center rounded-full bg-brand-accent px-3 py-1 text-xs font-extrabold uppercase tracking-[1px] text-brand-on-accent">
                                    {offer.status}
                                </span>

                                <span className="text-sm font-semibold">{offer.ends}</span>
                            </div>

                            <h4 className="mt-3 font-heading text-[26px] font-extrabold leading-[1.1] tracking-[-0.6px]">
                                {offer.discount}
                            </h4>

                            <p className="mt-1 text-[15px] text-brand-ink/70">{offer.title}</p>

                            <TearLine className="my-5" />

                            <dl className="flex flex-wrap gap-10">
                                {[
                                    [offer.claims, "grabbed it"],
                                    [offer.used, "used it"],
                                ].map(([value, label]) => (
                                    <div key={label}>
                                        <dt className="sr-only">{label}</dt>

                                        <dd>
                                            <span className="block font-heading text-3xl font-extrabold tracking-tight">
                                                {value}
                                            </span>

                                            <span className="text-sm text-brand-ink/60">
                                                {label}
                                            </span>
                                        </dd>
                                    </div>
                                ))}
                            </dl>

                            <div className="mt-5 flex flex-wrap gap-2">
                                {["Edit", "Share it", "Make a poster", "Pause"].map(
                                    (action, index) => (
                                        <span
                                            key={action}
                                            className={`inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold ${
                                                index === 0
                                                    ? "bg-brand-ink text-brand-paper"
                                                    : "border-2 border-brand-ink"
                                            }`}
                                        >
                                            {action}
                                        </span>
                                    ),
                                )}
                            </div>
                        </article>
                    ))}

                    <Slab title="Coming up">
                        <p className="text-[15px] leading-7 text-brand-paper/70">
                            Half-price pastries starts on Saturday. An offer can wait for the
                            day you want it.
                        </p>
                    </Slab>
                </div>

                <div className="flex min-w-0 flex-[2_1_260px] flex-col gap-[18px]">
                    <p className="text-xs font-semibold uppercase tracking-[1.2px] text-brand-paper/60">
                        Worth knowing
                    </p>

                    <Slab title="What worked best">
                        <p className="text-[15px] leading-7 text-brand-paper/70">
                            Free pastry with any coffee brought 71 people in. That is more than
                            your last three offers together.
                        </p>
                    </Slab>

                    <Slab title="Your quietest day">
                        <p className="text-[15px] leading-7 text-brand-paper/70">
                            Tuesday afternoons. An offer that only runs then is the cheapest way
                            to fill it.
                        </p>
                    </Slab>
                </div>
            </div>
        </Screen>
    );
}

// "Your page" is the first screen under My page: the link, then what
// is on the page and in what order, with the page itself beside it.
// The real screen's own charts, from
// how-its-going/how-its-going.tsx, with a busy month's numbers in
// them. The demo used to draw PeriodSummary here, which is a
// different component on a different page.
function HowItsGoing() {
    return (
        <Screen
            title="How it's going"
            description="Linktree counts clicks. This counts who walked in."
        >
            <Pills
                label="Show"
                items={["This month", "This week", "Last 3 months", "Since you joined"]}
            />

            <div className="rounded-3xl bg-brand-accent p-[26px] text-brand-on-accent">
                <div className="flex flex-wrap items-center gap-5">
                    <span className="font-heading text-6xl font-extrabold leading-none tracking-tight">
                        183
                    </span>

                    <div className="min-w-0 flex-1">
                        <p className="font-heading text-[26px] font-extrabold leading-[1.1]">
                            people walked in because of Promotello this month.
                        </p>

                        <p className="mt-1 text-[15px] font-semibold">
                            That&apos;s offers used and stamps given.
                        </p>
                    </div>
                </div>
            </div>

            <Charts
                steps={[
                    { label: "Looked at your page", value: 1284 },
                    { label: "Tapped something", value: 612 },
                    { label: "Grabbed an offer", value: 241 },
                    { label: "Used it", value: 183 },
                ]}
                stepsCaption="Of 1,284 people who opened your page this month, 183 walked in."
                turnUp="14 in every 100 who look at your page turn up."
                found={[
                    { label: "Your window poster", value: 486 },
                    { label: "Instagram", value: 402 },
                    { label: "Promotello", value: 268 },
                    { label: "A share", value: 128 },
                ]}
                foundCaption="Where the 1,284 looks came from."
                foundNote="Your window poster is doing more than Instagram this month."
                byDay={{ 0: 96, 1: 70, 2: 38, 3: 46, 4: 52, 5: 58, 6: 84 }}
                daysCaption="Visits by day of the week, this month."
                enoughDays
            />

            <div className="flex flex-wrap items-start gap-[18px]">
                <Slab className="flex-[1_1_260px]">
                    <span className="block font-heading text-4xl font-extrabold tracking-tight">
                        67
                    </span>

                    <span className="block font-semibold">came back for more</span>

                    <span className="block text-sm text-brand-paper/60">
                        Used a second offer or stamp
                    </span>
                </Slab>

                <Slab title="Offer by offer" className="flex-[2_1_340px]">
                    <ul className="flex flex-col divide-y divide-brand-paper/10 text-[15px]">
                        {[
                            ["Free pastry with any coffee", "71 used"],
                            ["Two flat whites for £5", "64 used"],
                            ["10% off beans to take home", "48 used"],
                        ].map(([offer, used]) => (
                            <li
                                key={offer}
                                className="flex items-center justify-between gap-4 py-2.5"
                            >
                                <span className="min-w-0">{offer}</span>

                                <span className="shrink-0 font-semibold text-brand-paper/70">
                                    {used}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Slab>
            </div>
        </Screen>
    );
}

function Customers() {
    return (
        <Screen
            title="Customers"
            description="Who follows you, who holds a card, and who has gone quiet."
            action={<Press>Download as a spreadsheet</Press>}
        >
            <Pills label="Show" items={["Everyone (186)", "Holds a card (94)", "Gone quiet (23)"]} />

            <Slab>
                <ul className="flex flex-col divide-y divide-brand-paper/10 text-[15px]">
                    {[
                        ["Ellie M.", "7 of 8 stamps", "In last week"],
                        ["Sam T.", "Follows you", "In on Tuesday"],
                        ["Priya R.", "3 of 8 stamps", "In last month"],
                        ["Dan K.", "Card full, reward waiting", "In yesterday"],
                        ["Jo A.", "Follows you", "Not since October"],
                    ].map(([who, what, when]) => (
                        <li key={who} className="flex items-center justify-between gap-4 py-3">
                            <span className="min-w-0">
                                <span className="block font-semibold">{who}</span>

                                <span className="block text-sm text-brand-paper/60">{what}</span>
                            </span>

                            <span className="shrink-0 text-brand-paper/60">{when}</span>
                        </li>
                    ))}
                </ul>
            </Slab>
        </Screen>
    );
}

function Autopilot() {
    return (
        <Screen
            title="On autopilot"
            description="Messages that send themselves, so you don't have to remember."
            action={<Press tone="loud">Turn one on</Press>}
        >
            <div className="flex flex-wrap items-start gap-[18px]">
                {[
                    ["Welcome new followers", "When someone follows you", "On", "41 sent"],
                    ["A welcome to the card", "When someone starts your stamp card", "On", "28 sent"],
                    ["One stamp to go", "When they are one short", "On", "12 sent"],
                    ["Birthday", "On the day, if they told you", "Off", "—"],
                    ["Win-back", "When somebody has not been in for a while", "Off", "—"],
                ].map(([title, when, state, sent]) => (
                    <Slab key={title} className="flex-[1_1_300px]">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h3 className="font-heading text-[20px] font-extrabold">{title}</h3>

                            <span
                                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[1px] ${
                                    state === "On"
                                        ? "bg-brand-accent text-brand-on-accent"
                                        : "border-2 border-[#4A463F] text-brand-paper/60"
                                }`}
                            >
                                {state}
                            </span>
                        </div>

                        <p className="text-[15px] leading-7 text-brand-paper/70">{when}</p>

                        <p className="text-sm text-brand-paper/60">{sent}</p>
                    </Slab>
                ))}
            </div>
        </Screen>
    );
}

function Photos() {
    return (
        <Screen
            title="Photos"
            description="What your place looks like. The first one is the picture people see first."
            action={<Press tone="loud">Add photos</Press>}
        >
            <Slab>
                <div className="flex flex-wrap gap-3">
                    {["The counter", "Out front", "The window seat", "Saturday"].map(
                        (label, index) => (
                            <figure
                                key={label}
                                className="min-w-0 flex-[1_1_200px]"
                            >
                                <div
                                    aria-hidden="true"
                                    className={`flex h-32 items-center justify-center rounded-2xl ${
                                        index === 0 ? "bg-brand-accent" : "bg-brand-paper/10"
                                    }`}
                                >
                                    {index === 0 && (
                                        <span className="text-xs font-extrabold uppercase tracking-[1px] text-brand-on-accent">
                                            Shown first
                                        </span>
                                    )}
                                </div>

                                <figcaption className="mt-2 text-sm text-brand-paper/60">
                                    {label}
                                </figcaption>
                            </figure>
                        ),
                    )}
                </div>
            </Slab>
        </Screen>
    );
}

function YourPage() {
    const rows = [
        ["Your offers", "Always first when one is live", true],
        ["A notice", "One line for when something changes", false],
        ["Your stamp card", "", true],
        ["Book with us", "Needs a booking link", false],
        ["See the menu", "", true],
        ["Call us", "", true],
        ["Your website", "Needs a web address", false],
        ["Leave us a review", "", true],
    ] as const;

    return (
        <Screen
            title="Your page"
            description="One address for your Instagram bio, your posters and your tables. Everything below is what people find on it."
            action={<Press>View my page</Press>}
        >
            <div className="flex flex-wrap items-start gap-[18px]">
                <div className="flex min-w-0 flex-[3_1_380px] flex-col gap-[18px]">
                    <Slab title="Your link">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="min-w-0 flex-1 rounded-xl bg-brand-paper px-4 py-3 text-[15px] text-brand-ink">
                                promotello.com/@oddsockcoffee
                            </span>

                            <Press>Copy</Press>
                            <Press>Open it</Press>
                        </div>

                        <p className="text-sm text-brand-paper/60">
                            The address itself, your colour and your contact details are in
                            Business profile.
                        </p>
                    </Slab>

                    <Slab title="What's on it, and in what order">
                        <p className="text-[15px] leading-7 text-brand-paper/70">
                            Use the arrows or drag to change the order. Switch off anything you
                            don&apos;t want. It saves as you go.
                        </p>

                        <ul className="flex flex-col divide-y divide-brand-paper/10">
                            {rows.map(([label, note, on]) => (
                                <li
                                    key={label}
                                    className="flex items-center justify-between gap-4 py-3"
                                >
                                    <span className={`min-w-0 ${on ? "" : "text-brand-paper/50"}`}>
                                        <span className="block font-semibold">{label}</span>

                                        {note && (
                                            <span className="block text-sm text-brand-paper/50">
                                                {note}
                                            </span>
                                        )}
                                    </span>

                                    <span
                                        aria-hidden="true"
                                        className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${
                                            on ? "bg-brand-accent" : "bg-brand-paper/15"
                                        }`}
                                    >
                                        <span
                                            className={`size-5 rounded-full ${
                                                on
                                                    ? "ml-auto bg-brand-ink"
                                                    : "bg-brand-paper/60"
                                            }`}
                                        />
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Slab>
                </div>

                <div className="flex min-w-0 flex-[2_1_280px] flex-col gap-3">
                    <p className="text-xs font-semibold uppercase tracking-[1.2px] text-brand-paper/60">
                        Your page, live
                    </p>

                    <PagePicture upright />
                </div>
            </div>
        </Screen>
    );
}

export function DemoDashboard({ posterQr, stampQr }: { posterQr: string; stampQr: string }) {
    const [tab, setTab] = useState<TabId>("today");
    const [screen, setScreen] = useState<ScreenId>("overview");

    const here = tabs.find((t) => t.id === tab)!;

    const open = (next: (typeof tabs)[number]) => {
        setTab(next.id);
        setScreen(next.screens[0].id);
    };

    return (
        <main className="bg-brand-ink p-5 text-brand-paper">
            <div className="mx-auto mb-5 flex max-w-[1400px] flex-col gap-3 rounded-3xl bg-[#24221F] px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                <p>
                    <strong>Demo:</strong> you&apos;re looking around a caf&eacute;&apos;s
                    dashboard with made-up data. Press the tabs to explore.
                </p>

                <Button variant="primary"
                    render={<RegisterLink />}
                    nativeButton={false}
                    size="sm"
                    className="shrink-0"
                >
                    Start free with your business
                    <FiArrowRight aria-hidden="true" />
                </Button>
            </div>

            <div className="mx-auto flex max-w-[1400px] flex-wrap items-start gap-6">
                {/* The rail, as components/business-sidebar-nav.tsx
                    draws it: the same width, the same dark card, the
                    same cream pill on the tab you are on. */}
                <nav
                    aria-label="Demo sections"
                    className="hidden w-[232px] shrink-0 flex-col gap-1.5 self-stretch rounded-3xl bg-[#24221F] p-3 lg:flex"
                >
                    <div className="flex flex-col gap-0.5 px-2.5 pb-4 pt-1">
                        <span className="font-heading text-[22px] font-extrabold tracking-[-0.5px]">
                            promotello<span className="text-brand-accent">.</span>
                        </span>

                        <span className="truncate text-sm text-[#A8A39A]">{business}</span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        {tabs.map((item) => {
                            const icon = paths[item.id];
                            const on = item.id === tab;

                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    aria-current={on ? "page" : undefined}
                                    onClick={() => open(item)}
                                    className={`flex min-h-12 items-center gap-3 rounded-[14px] px-3.5 text-base font-semibold transition-colors ${
                                        on
                                            ? "bg-brand-paper text-brand-ink"
                                            : "text-brand-paper hover:bg-brand-paper/10"
                                    }`}
                                >
                                    <svg
                                        aria-hidden="true"
                                        width="22"
                                        height="22"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth={icon.width}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d={icon.d} />
                                    </svg>
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#3A3731] px-2.5 pb-1 pt-3.5 text-sm">
                        <span className="text-[#A8A39A]">Pro plan</span>
                    </div>
                </nav>

                <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-6">
                    {/* On a phone the rail is a scrolling row, which is
                        what the real one becomes at the foot of the
                        screen. */}
                    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {tabs.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                aria-current={item.id === tab ? "page" : undefined}
                                onClick={() => open(item)}
                                className={`inline-flex min-h-11 flex-none items-center rounded-full border-2 px-[18px] text-[15px] font-semibold ${
                                    item.id === tab
                                        ? "border-brand-paper bg-brand-paper text-brand-ink"
                                        : "border-[#4A463F] text-brand-paper"
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    {/* The second level: where you are in the tab, and
                        what else is in it. A tab with one screen draws
                        no row, exactly as the dashboard does. */}
                    {here.screens.length > 1 && (
                        <div className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {here.screens.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    aria-current={item.id === screen ? "page" : undefined}
                                    onClick={() => setScreen(item.id)}
                                    className={`inline-flex min-h-[46px] flex-none items-center rounded-full border-2 px-[18px] text-[15px] font-semibold whitespace-nowrap transition-colors ${
                                        item.id === screen
                                            ? "border-brand-paper bg-brand-paper text-brand-ink"
                                            : "border-[#4A463F] text-brand-paper hover:border-brand-paper/60"
                                    }`}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    )}
                    {/* The pages sit straight on the ink, as they do in the
                        dashboard: each brings its own dark slabs, and the
                        cream is for the things that want to stand out. This
                        used to be one cream card with everything inside. */}
                    <div>
                        {screen === "overview" && <Overview />}
                        {screen === "offers" && <Offers />}
                        {screen === "redemptions" && <Redemptions />}
                        {screen === "customers" && <Customers />}
                        {screen === "stamp_card" && <DemoStampCard stampQr={stampQr} />}
                        {screen === "autopilot" && <Autopilot />}
                        {screen === "results" && <HowItsGoing />}
                        {screen === "customer" && <YourPage />}
                        {screen === "profile" && <BusinessProfile />}
                        {screen === "posters" && <Posters posterQr={posterQr} />}
                        {screen === "photos" && <Photos />}
                        {screen === "more" && (
                            <Screen
                                title="More"
                                description="Your team, your plan and your settings live here."
                            >
                                <Slab>
                                    <ul className="flex flex-col gap-3 text-[15px] leading-7">
                                        <li>
                                            <strong>Team</strong> &mdash; staff accounts for the people
                                            who scan, without the settings they cannot change.
                                        </li>
                                        <li>
                                            <strong>Billing</strong> &mdash; your plan, your invoices
                                            and the card they go on.
                                        </li>
                                        <li>
                                            <strong>Settings</strong> &mdash; your handle, your colour
                                            and who gets told what.
                                        </li>
                                    </ul>
                                </Slab>
                            </Screen>
                        )}
                    </div>
                </div>
            </div>

            <section className="mx-auto mt-6 flex max-w-[1400px] flex-wrap items-center justify-between gap-5 rounded-3xl bg-[#24221F] px-6 py-7">
                <div>
                    <h2 className="font-heading text-2xl font-extrabold">
                        Set this up for your business
                    </h2>

                    <p className="mt-1 text-brand-paper/70">
                        Free to start, and free to stay. No card needed.
                    </p>
                </div>

                <Button variant="primary" render={<RegisterLink />} nativeButton={false}>
                    Start free
                </Button>
            </section>
        </main>
    );
}

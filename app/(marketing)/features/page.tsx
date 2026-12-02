import type { Metadata } from "next";
import Link from "next/link";

import { Pill, Sticker, TearLine, Ticket } from "@/components/brand-shapes";
import { FREE_LIVE_OFFER_LIMIT, plans } from "@/lib/billing";
import { planColumns } from "@/lib/plan-features";
import { foundingPlacesLeft } from "@/lib/founding-places";
import { FOUNDING_MEMBER_LIMIT } from "@/lib/billing";

// docs/restyle/mockups/22-features.html.
//
// Eight tools, each with a drawing of the thing it makes. The mockup
// was drawn without the repo, so every claim in it was checked against
// the code; three did not hold and are not here:
//
//   - "See who's close to a reward and who's gone quiet". The stamp
//     card page counts cards issued and cards being collected. There
//     is no per-customer view of who is near a reward or has lapsed.
//   - The automations it lists. The welcome reward goes out on a
//     follow, not a visit, and review prompts are a Pro feature rather
//     than an automation (lib/automations.ts).
//   - "A daily summary and a monthly report" for everybody. The daily
//     summary is a notification setting; the monthly report is Growth,
//     which claim_monthly_reports enforces.
//
// Plan labels come from app/llms.txt/route.ts, where the plans are
// described once. The mockup marks only the stamp card.

export const metadata: Metadata = {
    title: "Business Features",
    description:
        "Your page, offers, QR posters and a stamp card, with followers, automations, team accounts and reports behind them. What each one does, and which plan it is on.",
};

function Section({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return <section className={`py-10 sm:py-14 ${className}`}>{children}</section>;
}

// A heading's own name, turned into something an anchor can hold.
function slug(title: string) {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// One tool: what it is, what it does, and a drawing of the thing.
function Feature({
    eyebrow,
    plan,
    title,
    body,
    points,
    children,
}: {
    eyebrow: string;
    plan?: string;
    title: string;
    body: string;
    points: string[];
    children: React.ReactNode;
}) {
    return (
        <article
            id={slug(title)}
            // Clear of the header a pill scrolls under.
            className="scroll-mt-24 flex flex-wrap items-center gap-x-12 gap-y-9 rounded-[28px] bg-[#24221F] p-7 sm:p-10 lg:p-12">
            <div className="min-w-0 flex-[3_1_340px]">
                <div className="flex flex-wrap items-center gap-3">
                    <p className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-accent">
                        {eyebrow}
                    </p>

                    {plan && (
                        <span className="rounded-full border border-brand-accent/40 px-2.5 py-0.5 text-xs font-semibold text-brand-accent">
                            {plan}
                        </span>
                    )}
                </div>

                <h2 className="mt-3 font-heading text-4xl font-extrabold leading-[1.05] tracking-tight">
                    {title}
                </h2>

                <p className="mt-4 max-w-xl text-[17px] leading-7 text-[#D9D4C8]">{body}</p>

                <ul className="mt-6 flex flex-col gap-3">
                    {points.map((point) => (
                        <li key={point} className="flex items-start gap-3 leading-7">
                            <span
                                aria-hidden="true"
                                className="mt-2.5 size-2 shrink-0 rounded-full bg-brand-accent"
                            />
                            {point}
                        </li>
                    ))}
                </ul>
            </div>

            <div className="flex min-w-0 flex-[2_1_280px] justify-center">{children}</div>
        </article>
    );
}

// The paper card each drawing sits on, tilted like a thing put down.
function Card({
    tilt,
    label,
    children,
    className = "",
}: {
    tilt: number;
    // What the drawing shows. Without one the card is hidden from a
    // screen reader entirely, because a pile of divs read aloud is
    // worse than silence.
    label?: string;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div
            className={`w-full max-w-[310px] rounded-[22px] bg-brand-paper p-5 text-brand-ink shadow-xl ${className}`}
            style={{ transform: `rotate(${tilt}deg)` }}
            {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
        >
            {children}
        </div>
    );
}

export default async function FeaturesPage() {
    const foundingLeft = await foundingPlacesLeft();

    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <Section>
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        Features
                    </span>

                    <h1 className="mt-6 max-w-4xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        Everything your place needs.{" "}
                        <span className="text-brand-accent">Nothing it doesn&apos;t.</span>
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        Ten tools that do one job between them: get people through your door, then
                        get them back. Here&apos;s what each one does.
                    </p>

                    {/* Each pill goes to the thing it names. They
                        were labels before -- the shape of a link with
                        nowhere to go, which is worse than plain text
                        because it looks pressable. The labels match
                        the headings exactly, so slug() lands on the
                        right one without a second list to keep. */}
                    <ul className="mt-8 flex flex-wrap gap-2">
                        {[
                            "Your page",
                            "Offers",
                            "QR posters",
                            "Stamp card",
                            "Followers",
                            "Automations",
                            "Team",
                            "Google review prompts",
                            "Sharing",
                            "Reports",
                        ].map((label) => (
                            <li key={label}>
                                <a
                                    href={`#${slug(label)}`}
                                    className="inline-flex rounded-full bg-[#24221F] px-4 py-2 text-sm font-semibold hover:bg-[#3A3731]"
                                >
                                    {label}
                                </a>
                            </li>
                        ))}
                    </ul>

                </Section>

                <div className="flex flex-col gap-5">
                    <Feature
                        eyebrow="Get found"
                        title="Your page"
                        body="One address that's yours, promotello.com/@yourplace. It's the link for your Instagram bio and the page behind every poster."
                        points={[
                            "Your offer on top, then menu, booking, call, WhatsApp, directions and socials",
                            "Put the sections in the order you want and add your own links",
                            "A notice for when things change, with a date it comes down",
                            "Your colour, your logo, your photos",
                            "See how many times each button gets tapped",
                        ]}
                    >
                        <Card tilt={3} label="A drawing of a Promotello page: the place's name, its offer and its opening times.">
                            <p className="font-heading text-lg font-extrabold">Odd Sock Coffee</p>

                            <p className="mt-2 rounded-[10px] bg-[#E8E2D3] px-3 py-2 text-xs">
                                Closed this Sunday for a wedding
                            </p>

                            <div className="mt-3 rounded-2xl bg-brand-ink p-3.5 text-brand-paper">
                                <p className="font-heading text-sm font-extrabold">
                                    Free flat white with any breakfast
                                </p>

                                <span className="mt-2 inline-flex rounded-full bg-brand-accent px-3 py-1 font-heading text-xs font-extrabold text-brand-on-accent">
                                    Grab it
                                </span>
                            </div>

                            <dl className="mt-3 flex flex-col gap-1.5 text-xs">
                                {[
                                    ["Menu", "41 taps"],
                                    ["Book a table", "17 taps"],
                                    ["Instagram", "12 taps"],
                                ].map(([label, taps]) => (
                                    <div
                                        key={label}
                                        className="flex items-center justify-between rounded-[10px] bg-[#E8E2D3] px-3 py-2"
                                    >
                                        <dt className="font-semibold">{label}</dt>
                                        <dd className="text-brand-ink/60">{taps}</dd>
                                    </div>
                                ))}
                            </dl>
                        </Card>
                    </Feature>

                    <Feature
                        eyebrow="Get them in"
                        title="Offers"
                        body="A reason to walk in today. You make it in a minute, they grab it on their phone, and your staff scan it when they pay."
                        points={[
                            "A freebie, money off or two for one",
                            "Pick the days and hours it can be used",
                            "Cap how many can be grabbed and set the day it ends",
                            "Each code works once, so nobody uses it twice",
                            `${FREE_LIVE_OFFER_LIMIT === 1 ? "One live offer" : `${FREE_LIVE_OFFER_LIMIT} live offers`} on Free, as many as you like on Pro`,
                        ]}
                    >
                        <div className="flex w-full max-w-[310px] flex-col gap-4">
                            <Ticket className="bg-brand-paper text-brand-ink">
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

                            <Card tilt={-3} className="text-center" label="A drawing of an offer as a ticket, with the code a customer shows.">
                                <Sticker tilt={-3}>It&apos;s yours</Sticker>

                                <p className="mt-3 font-heading text-xl font-extrabold tracking-[0.12em]">
                                    ODD 4F7K
                                </p>

                                <p className="mt-1.5 text-xs text-brand-ink/60">
                                    Staff scan it on their own phone
                                </p>
                            </Card>
                        </div>
                    </Feature>

                    <Feature
                        eyebrow="Get found"
                        plan="Scan counts on Pro"
                        title="QR posters"
                        body="Posters made for you, ready to print. Stick one in the window and the street can scan its way to your page."
                        points={[
                            "A kit for the window, the counter and the tables",
                            "Every scan is counted, poster by poster",
                            "Change where a poster points without reprinting it",
                            "A poster that signs people up to your stamp card on the spot",
                        ]}
                    >
                        <Card tilt={-2} className="text-center" label="A drawing of a QR poster for a window, with the number of scans under it.">
                            <p className="font-heading text-sm font-extrabold uppercase tracking-[1px]">
                                Scan for today&apos;s offer
                            </p>

                            <div
                                aria-hidden="true"
                                className="mx-auto mt-4 grid size-28 grid-cols-6 gap-0.5 rounded-lg bg-white p-2"
                            >
                                {Array.from({ length: 36 }, (_, index) => (
                                    <span
                                        key={index}
                                        className={
                                            [0, 1, 2, 6, 8, 12, 14, 15, 19, 21, 25, 28, 30, 33, 35].includes(index)
                                                ? "rounded-[1px] bg-brand-ink"
                                                : ""
                                        }
                                    />
                                ))}
                            </div>

                            <p className="mt-4 text-sm font-semibold">Odd Sock Coffee</p>
                        </Card>
                    </Feature>

                    <Feature
                        eyebrow="Bring them back"
                        plan="Pro"
                        title="Stamp card"
                        body="A stamp card that never gets lost in a coat pocket. It lives on their phone, and you decide what it earns."
                        points={[
                            "Choose the reward and how many stamps it takes",
                            "Staff add a stamp with a scan when they pay",
                            "Customers join from your page or a poster",
                            "Cards still being collected are counted for you",
                        ]}
                    >
                        <Card tilt={3} label="A drawing of a stamp card, part filled, with the reward at the end.">
                            <p className="font-heading text-lg font-extrabold">Odd Sock Coffee</p>

                            <p className="mt-2 text-sm">
                                2 more and the next coffee&apos;s on the house
                            </p>

                            <div className="mt-4 flex flex-wrap gap-2.5" aria-hidden="true">
                                {Array.from({ length: 8 }, (_, index) => (
                                    <span
                                        key={index}
                                        className={`size-7 rounded-full ${
                                            index < 6
                                                ? "bg-brand-ink"
                                                : "border-2 border-dashed border-brand-ink/30"
                                        }`}
                                    />
                                ))}
                            </div>
                        </Card>
                    </Feature>
                </div>

                <Section>
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                        And the bits that keep it running.
                    </h2>

                    <ul className="mt-9 grid gap-5 sm:grid-cols-2">
                        {[
                            {
                                title: "Followers",
                                plan: "Pro",
                                body: "Customers follow your place and hear when a new offer goes live. It's your list, and nobody's algorithm decides who sees it.",
                            },
                            {
                                title: "Automations",
                                plan: "Pro",
                                body: "Eight messages that send themselves, in your own words: a welcome when somebody starts your stamp card, a nudge when it is full, your followers told about each new offer. Birthdays, win-backs and one-stamp-to-go are on Growth.",
                            },
                            {
                                title: "Team",
                                body: "Add your staff so anyone on your team can scan a code or add a stamp. There's a one-page staff guide to print.",
                            },
                            {
                                title: "Google review prompts",
                                plan: "Pro",
                                body: "A nudge to leave a Google review after somebody has been in, when the visit is still fresh and they are holding their phone anyway.",
                            },
                            {
                                title: "Sharing",
                                body: "Share links, Instagram images and captions made from your own offers, and templates to start an offer from. Free on every plan, because every one of them points back at your page.",
                            },
                            {
                                title: "Reports",
                                body: "Who found you, who came in and who came back, in plain words, for the last 30 days. A daily summary by email if you want one, and a monthly report every month -- the whole month's numbers on Growth.",
                            },
                        ].map((item) => (
                            <li
                                key={item.title}
                                id={slug(item.title)}
                                className="scroll-mt-24 rounded-[22px] bg-[#24221F] p-7"
                            >
                                <div className="flex flex-wrap items-center gap-3">
                                    <h3 className="font-heading text-2xl font-extrabold tracking-tight">
                                        {item.title}
                                    </h3>

                                    {item.plan && (
                                        <span className="rounded-full border border-brand-accent/40 px-2.5 py-0.5 text-xs font-semibold text-brand-accent">
                                            {item.plan}
                                        </span>
                                    )}
                                </div>

                                <p className="mt-3 leading-7 text-[#D9D4C8]">{item.body}</p>
                            </li>
                        ))}
                    </ul>
                </Section>

                <Section>
                    <div className="rounded-[28px] bg-brand-paper p-7 text-brand-ink sm:p-10 lg:p-12">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                                What&apos;s on which plan.
                            </h2>

                            <Link
                                href="/pricing"
                                className="flex min-h-12 items-center rounded-full bg-brand-ink px-6 font-heading font-extrabold text-brand-accent"
                            >
                                See pricing
                            </Link>
                        </div>

                        {/* Built from planComparison, not written out
                            beside it. The hand-kept version sold Team
                            as Pro when every plan has had it, and
                            offered Free "a QR poster for your window"
                            when what Free gets is a poster that counts
                            its scans. */}
                        {(foundingLeft === null || foundingLeft > 0) && (
                            <p className="mt-6 rounded-[18px] bg-brand-accent px-5 py-4 text-[15px] font-semibold leading-6 text-brand-on-accent">
                                The first {FOUNDING_MEMBER_LIMIT} businesses get Pro for{" "}
                                {plans.pro_founding_monthly.price} a month, for life.
                            </p>
                        )}

                        <dl className="mt-9 grid gap-7 sm:grid-cols-3">
                            {planColumns().map((column) => ({
                                name: column.name,
                                price:
                                    column.tier === "free"
                                        ? "£0"
                                        : `${
                                              plans[
                                                  column.tier === "pro"
                                                      ? "pro_monthly"
                                                      : "growth_monthly"
                                              ].price
                                          } a month`,
                                items:
                                    column.tier === "free"
                                        ? column.items
                                        : [`Everything in ${column.tier === "pro" ? "Free" : "Pro"}`, ...column.items],
                            })).map((plan) => (
                                <div key={plan.name}>
                                    <dt className="font-heading text-2xl font-extrabold tracking-tight">
                                        {plan.name}{" "}
                                        <span className="text-brand-ink/50">{plan.price}</span>
                                    </dt>

                                    <dd>
                                        <ul className="mt-3 flex flex-col gap-2 text-[15px] leading-6 text-brand-ink/75">
                                            {plan.items.map((item) => (
                                                <li key={item}>{item}</li>
                                            ))}
                                        </ul>
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </Section>

                <Section>
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
                        <h2 className="min-w-0 flex-[1_1_340px] font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            Start with the page. Add the rest when you&apos;re ready.
                        </h2>

                        <Link
                            href="/business/register"
                            className="flex min-h-14 items-center rounded-full bg-brand-accent px-7 font-heading text-[17px] font-extrabold text-brand-on-accent"
                        >
                            Claim your free page
                        </Link>
                    </div>
                </Section>
            </div>
        </main>
    );
}

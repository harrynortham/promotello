import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import {
    OfferPicture,
    PagePicture,
    PosterPicture,
    StampCardPicture,
} from "./product-pictures";

import { Pill, TearLine, Ticket } from "@/components/brand-shapes";
import { FREE_LIVE_OFFER_LIMIT, plans } from "@/lib/billing";
import { planColumnsGrouped } from "@/lib/plan-features";
import { foundingPlacesLeft } from "@/lib/founding-places";
import { FOUNDING_MEMBER_LIMIT } from "@/lib/billing";
import { Button } from "@/components/ui/button";

// docs/restyle/mockups/_superseded/22-features.html.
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

export default async function FeaturesPage() {
    const foundingLeft = await foundingPlacesLeft();

    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto w-full max-w-[1328px] px-6 pb-16 pt-6">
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
                                <Button
                                    variant="chipOnInk"
                                    size="sm"
                                    render={<a href={`#${slug(label)}`} />}
                                    nativeButton={false}
                                >
                                    {label}
                                </Button>
                            </li>
                        ))}
                    </ul>

                </Section>

                {/* Mockups 168 and 169: one wide band between the
                    heading block and the first feature. 21:9 on a
                    desktop, 16:9 on a phone, which object-fit does
                    without a second file. Frome in Somerset, which
                    nothing on the page claims otherwise. */}
                {/* Not <Section>: that pads top and bottom, and the
                    heading block above already pads its own bottom,
                    which put 112px over the photo where the mockup
                    has 56. Bottom padding only. */}
                <section className="pb-10 sm:pb-14">
                    <Image
                        src="/images/home/10-features-street.jpg"
                        alt="A narrow old shopping street at dusk, with lit shop windows and string lights"
                        width={1570}
                        height={673}
                        loading="lazy"
                        sizes="(min-width: 1024px) 1040px, 100vw"
                        className="block aspect-[16/9] w-full rounded-[24px] object-cover lg:aspect-[21/9] lg:rounded-[28px]"
                    />
                </section>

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
                        <PagePicture />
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

                            <OfferPicture />
                        </div>
                    </Feature>

                    {/* No plan prop. It said "Scan counts on Pro"
                        while the plan table on this same page gave Free
                        "One QR poster, with its scans counted" -- two
                        claims a scroll apart (Phase 4). */}
                    <Feature
                        eyebrow="Get found"
                        title="QR posters"
                        body="Posters made for you, ready to print. Stick one in the window and the street can scan its way to your page."
                        points={[
                            "A kit for the window, the counter and the tables",
                            "Every scan is counted, poster by poster",
                            "Change where a poster points without reprinting it",
                            "A poster that signs people up to your stamp card on the spot",
                        ]}
                    >
                        <PosterPicture />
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
                        <StampCardPicture />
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
                                // Eight of them in lib/automations.ts,
                                // four on each plan. "Pro" alone was
                                // half the truth and How it works said
                                // "Growth", which was the other half.
                                plan: "Pro, more on Growth",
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

                            <Button variant="ink" render={<Link href="/pricing" />} nativeButton={false}>
                                See pricing
                            </Button>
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
                            {planColumnsGrouped().map((column) => ({
                                ...column,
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
                            })).map((plan) => (
                                <div key={plan.name}>
                                    <dt className="font-heading text-2xl font-extrabold tracking-[-0.5px]">
                                        {plan.name}{" "}
                                        <span className="text-brand-ink/50">{plan.price}</span>
                                    </dt>

                                    <dd>
                                        {/* Under headings rather than in
                                            one run of ten. The rows have
                                            not changed; finding the one
                                            you came for has. The same
                                            shape the comparison table
                                            uses, from the same list. */}
                                        {plan.tier !== "free" && (
                                            <p className="mt-3 text-[15px] font-semibold leading-7 text-brand-ink">
                                                Everything in{" "}
                                                {plan.tier === "pro" ? "Free" : "Pro"}, and:
                                            </p>
                                        )}

                                        {plan.groups.map((group) => (
                                            <div
                                                key={group.title}
                                                // 28px between groups, which is
                                                // what the comparison table gives
                                                // its headings; the first sits
                                                // closer, under the plan name.
                                                className="mt-7 first:mt-4"
                                            >
                                                <p className="text-xs font-semibold uppercase tracking-[1px] text-brand-ink/50">
                                                    {group.title}
                                                </p>

                                                <ul className="mt-2 flex flex-col gap-2 text-[15px] leading-7 text-brand-ink">
                                                    {group.items.map((item) => (
                                                        <li key={item}>{item}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        ))}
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

                        <Button variant="primary" render={<Link href="/business/register" />} nativeButton={false}>
                            Claim your free page
                        </Button>
                    </div>
                </Section>
            </div>
        </main>
    );
}

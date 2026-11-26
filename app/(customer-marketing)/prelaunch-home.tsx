import Link from "next/link";

import { Pill } from "@/components/brand-shapes";
import {
    FOUNDING_MEMBER_LIMIT,
    FREE_LIVE_OFFER_LIMIT,
    FOUNDING_TRIAL_DAYS,
    freeFor,
    plans,
} from "@/lib/billing";
import { foundingPlacesLeft } from "@/lib/founding-places";

// The home page while the directory is hidden
// (docs/restyle/mockups/04-home-page.html).
//
// It talks to businesses, because they are who we are writing to and
// because a directory with nothing in it is not an argument. The
// customer line is at the foot, where it belongs until there is
// something for a customer to browse.
//
// Numbers come from lib/billing.ts, never typed: the mockup has
// "[XX] of 50" and "First month free" written into it, and the second
// of those is wrong.

function Section({
    children,
    dark = false,
}: {
    children: React.ReactNode;
    dark?: boolean;
}) {
    return (
        <section className={dark ? "bg-brand-ink text-brand-paper" : ""}>
            <div className="mx-auto max-w-5xl px-6 py-16 sm:px-10 sm:py-20">{children}</div>
        </section>
    );
}

function Heading({ children }: { children: React.ReactNode }) {
    return (
        <h2 className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
            {children}
        </h2>
    );
}

export async function PrelaunchHome() {
    const placesLeft = await foundingPlacesLeft();

    return (
        <>
            <Section>
                {/* Only while there are some. "50 of 50 left" says
                    nobody has taken one. */}
                {/* Null means we could not count them, and promising
                    a place we cannot honour is worse than not
                    mentioning it. */}
                {placesLeft !== null && placesLeft > 0 && placesLeft < FOUNDING_MEMBER_LIMIT && (
                    <p className="inline-flex rounded-full bg-brand-accent px-3 py-1 text-sm font-semibold text-brand-on-accent">
                        Founding spots: {placesLeft} of {FOUNDING_MEMBER_LIMIT} left
                    </p>
                )}

                <h1 className="mt-5 max-w-2xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                    Get the street through your door.
                </h1>

                <p className="mt-5 max-w-xl text-lg leading-8 text-brand-ink/70">
                    One link for your Instagram bio, with your offers, your stamp card and your
                    hours on it. Free, and live in minutes.
                </p>

                <div className="mt-8 flex flex-wrap gap-3">
                    <Link href="/business/register">
                        <Pill className="font-heading text-lg font-extrabold">
                            Claim your free page
                        </Pill>
                    </Link>
                    <Link href="/business/demo">
                        <Pill tone="paper" className="font-heading text-lg font-extrabold">
                            See a shop page
                        </Pill>
                    </Link>
                </div>
            </Section>

            <Section dark>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-accent-text">
                    Your bio page
                </p>
                <Heading>The only link your Instagram bio needs.</Heading>

                <ul className="mt-8 grid gap-4 sm:grid-cols-2">
                    {[
                        "Your live offer, right at the top",
                        "Links to Instagram, TikTok, your menu and bookings",
                        "Opening hours and directions, always up to date",
                        "A Follow button, so they hear about your next offer",
                    ].map((line) => (
                        <li key={line} className="flex items-start gap-3 text-[17px] leading-7">
                            <span
                                aria-hidden="true"
                                className="mt-2.5 size-2 shrink-0 rounded-full bg-brand-accent"
                            />
                            {line}
                        </li>
                    ))}
                </ul>

                <Link href="/business/register" className="mt-8 inline-block">
                    <Pill className="font-heading text-lg font-extrabold">Get your bio link</Pill>
                </Link>
            </Section>

            <Section>
                <Heading>Three steps. One cuppa.</Heading>

                <ol className="mt-8 grid gap-8 sm:grid-cols-3">
                    {[
                        {
                            title: "Build your page",
                            body: "Photos, hours, your social links. It's live in minutes and it's free.",
                        },
                        {
                            title: "Put it in your bio",
                            body: "Swap your Instagram link for your Promotello page, then drop an offer for a quiet day.",
                        },
                        {
                            title: "Stamp them in",
                            body: "Staff scan the customer's phone when they pay. The card does the bringing back.",
                        },
                    ].map((step, index) => (
                        <li key={step.title}>
                            <span className="flex size-10 items-center justify-center rounded-2xl bg-brand-accent font-heading text-lg font-extrabold text-brand-on-accent">
                                {index + 1}
                            </span>
                            <h3 className="mt-4 font-heading text-xl font-extrabold tracking-tight">
                                {step.title}
                            </h3>
                            <p className="mt-2 leading-7 text-brand-ink/70">{step.body}</p>
                        </li>
                    ))}
                </ol>
            </Section>

            <Section>
                <Heading>Free to be found. Pro when it pays.</Heading>

                <div className="mt-8 grid gap-5 sm:grid-cols-2">
                    <div className="rounded-[22px] bg-[#E8E2D3] p-7">
                        <p className="font-heading text-xl font-extrabold">Free</p>
                        <p className="mt-1 font-heading text-4xl font-extrabold tracking-tight">
                            £0
                        </p>
                        <ul className="mt-5 flex flex-col gap-2 text-[15px] leading-6">
                            <li>Your bio page with all your links</li>
                            <li>
                                {FREE_LIVE_OFFER_LIMIT} live offer at a time
                            </li>
                            <li>Offers people claim on their phone</li>
                            <li>A QR poster for your window</li>
                        </ul>
                        <Link href="/business/register" className="mt-6 inline-block">
                            <Pill tone="ink" className="font-heading font-extrabold">
                                Claim your free page
                            </Pill>
                        </Link>
                    </div>

                    <div className="rounded-[22px] bg-brand-ink p-7 text-brand-paper">
                        <p className="font-heading text-xl font-extrabold">Pro</p>
                        <p className="mt-1 font-heading text-4xl font-extrabold tracking-tight">
                            {plans.pro_founding_monthly.price}
                        </p>
                        <p className="mt-1 text-sm text-brand-paper/70">
                            a month for founding members, then {plans.pro_monthly.price}.{" "}
                            {freeFor(FOUNDING_TRIAL_DAYS)} free to start.
                        </p>
                        <ul className="mt-5 flex flex-col gap-2 text-[15px] leading-6">
                            <li>Everything in Free</li>
                            <li>Unlimited offers</li>
                            <li>Stamp cards that bring people back</li>
                            <li>Your followers emailed every new offer</li>
                        </ul>
                        <Link href="/business/pricing" className="mt-6 inline-block">
                            <Pill className="font-heading font-extrabold">
                                Become a founding member
                            </Pill>
                        </Link>
                    </div>
                </div>
            </Section>

            <Section dark>
                <Heading>Your followers are already looking.</Heading>
                <Link href="/business/register" className="mt-6 inline-block">
                    <Pill className="font-heading text-lg font-extrabold">
                        Claim your free page
                    </Pill>
                </Link>

                {/* The customer line, at the foot. There is nothing for
                    them to browse yet, so this is an account and a
                    place to keep what they claim, not a directory. */}
                <p className="mt-10 border-t border-brand-paper/20 pt-8 text-brand-paper/70">
                    Not a shop?{" "}
                    <Link href="/signup" className="font-semibold text-brand-accent-text underline underline-offset-4">
                        Make a free account
                    </Link>{" "}
                    and your offers and stamp cards live on your phone.
                </p>
            </Section>
        </>
    );
}

// What stands in while the founding count is read.
//
// Its own, rather than the directory's HeroLoading: that one loads the
// default city's photo with priority, so refreshing this page flashed
// a Bristol hero and told the browser to preload the biggest image on
// a page that never shows it.
export function PrelaunchLoading() {
    return (
        <div className="mx-auto max-w-5xl px-6 py-16 sm:px-10 sm:py-20">
            <div className="h-7 w-56 rounded-full bg-brand-ink/10" />
            <div className="mt-5 h-14 w-full max-w-2xl rounded-2xl bg-brand-ink/10" />
            <div className="mt-3 h-14 w-2/3 max-w-xl rounded-2xl bg-brand-ink/10" />
            <div className="mt-6 h-6 w-full max-w-xl rounded-full bg-brand-ink/[0.07]" />

            <div className="mt-8 flex flex-wrap gap-3">
                <div className="h-12 w-52 rounded-full bg-brand-ink/10" />
                <div className="h-12 w-44 rounded-full bg-brand-ink/[0.07]" />
            </div>
        </div>
    );
}

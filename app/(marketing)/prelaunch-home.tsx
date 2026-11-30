import Link from "next/link";

import { Sticker } from "@/components/brand-shapes";
import {
    FOUNDING_MEMBER_LIMIT,
    FOUNDING_TRIAL_DAYS,
    FREE_LIVE_OFFER_LIMIT,
    freeFor,
    plans,
} from "@/lib/billing";
import { foundingPlacesLeft } from "@/lib/founding-places";

// The home page while the directory is hidden
// (docs/restyle/mockups/04-home-page.html).
//
// Dark, and drawn rather than written out: the mockup carries its
// argument in a tilted offer ticket and a phone with the page on it,
// because what is being sold is what the thing looks like in somebody's
// bio. There are no photographs in it -- every picture here is built
// from the same shapes as the rest of the site.
//
// Numbers come from lib/billing.ts. The mockup has "First month free"
// and "[X] live offers" written into it, and docs/restyle/DESIGN.md
// already flags the first as wrong.

function Panel({
    children,
    className = "",
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <section className={`rounded-[28px] p-7 sm:p-10 lg:p-14 ${className}`}>{children}</section>
    );
}

// The offer as a customer meets it: the thing every page on the site is
// ultimately pointing at.
function OfferCard({ tilt, className = "" }: { tilt: number; className?: string }) {
    return (
        <div
            className={`w-full max-w-[380px] rounded-[22px] bg-brand-paper p-6 text-brand-ink shadow-xl ${className}`}
            style={{ transform: `rotate(${tilt}deg)` }}
        >
            <span className="text-[13px] font-semibold uppercase tracking-[1.5px] text-brand-ink/60">
                Your business name
            </span>

            <h2 className="mt-3 font-heading text-2xl font-extrabold leading-tight tracking-tight">
                Free flat white with any breakfast
            </h2>

            <p className="mt-2 text-sm text-brand-ink/65">Show when you pay, before 11am</p>

            <span className="mt-5 inline-flex rounded-full bg-brand-ink px-4 py-2 font-heading text-sm font-extrabold text-brand-accent">
                Grab it
            </span>
        </div>
    );
}

// The page in a phone, which is where it is actually read. Drawn, not
// photographed: the shopfront is a labelled block because a stock photo
// of somebody else's shop would be the one dishonest thing on the page.
function PhoneMock() {
    return (
        <div
            className="w-full max-w-[300px] rounded-[36px] bg-brand-ink p-3 shadow-2xl ring-1 ring-brand-paper/15"
            style={{ transform: "rotate(-3deg)" }}
        >
            <div className="flex flex-col gap-3 rounded-[26px] bg-brand-paper p-3.5">
                <div className="flex h-24 items-center justify-center rounded-2xl bg-[#24221F] text-xs font-semibold text-brand-paper/50">
                    Your shopfront
                </div>

                <div className="flex flex-col gap-2 rounded-2xl bg-brand-ink px-4 py-3.5 text-brand-paper">
                    <span className="font-heading text-sm font-extrabold tracking-tight">
                        Free flat white with any breakfast
                    </span>

                    <span className="self-start rounded-full bg-brand-accent px-3 py-1 font-heading text-xs font-extrabold text-brand-on-accent">
                        Grab it
                    </span>
                </div>

                {["Instagram", "TikTok", "Menu", "Book a table"].map((label) => (
                    <span
                        key={label}
                        className="rounded-[10px] bg-brand-ink px-3.5 py-2.5 text-[13px] font-semibold text-brand-paper"
                    >
                        {label}
                    </span>
                ))}
            </div>
        </div>
    );
}

export async function PrelaunchHome() {
    const placesLeft = await foundingPlacesLeft();

    // Null means we could not count them, and promising a place we
    // cannot honour is worse than not mentioning it.
    const founding =
        placesLeft !== null && placesLeft > 0 && placesLeft < FOUNDING_MEMBER_LIMIT
            ? `${placesLeft} of ${FOUNDING_MEMBER_LIMIT}`
            : null;

    return (
        <div className="bg-brand-ink text-brand-paper">
            <div className="mx-auto flex max-w-[1120px] flex-col gap-6 px-5 pb-16 pt-6">
                <section className="flex flex-wrap items-center gap-x-12 gap-y-10 py-8">
                    <div className="min-w-0 flex-[3_1_340px]">
                        {founding && <Sticker tilt={-3}>Founding spots: {founding} left</Sticker>}

                        {/* Balanced rather than broken by hand: the
                            mockup sets it on two lines at its own
                            width, and a hard break puts "through" on a
                            line of its own as soon as the column is
                            narrower than that. */}
                        <h1 className="mt-5 font-heading text-5xl font-extrabold leading-[0.95] tracking-tight text-balance sm:text-6xl">
                            Get the street through your door.
                        </h1>

                        <p className="mt-5 max-w-xl text-lg leading-8 text-[#D9D4C8]">
                            One free page for your place: your offers, your hours and every link
                            you&apos;ve got. Stick it in your Instagram bio and turn followers into
                            people who walk in.
                        </p>

                        <div className="mt-8 flex flex-wrap gap-3">
                            <Link
                                href="/business/register"
                                className="flex min-h-14 items-center rounded-full bg-brand-accent px-7 font-heading text-[17px] font-extrabold text-brand-on-accent"
                            >
                                Claim your free page
                            </Link>

                            <Link
                                href="/demo"
                                className="flex min-h-14 items-center rounded-full border-2 border-brand-paper/25 px-7 font-heading text-[17px] font-extrabold"
                            >
                                See a place&rsquo;s page
                            </Link>
                        </div>
                    </div>

                    <div className="flex min-w-0 flex-[2_1_300px] justify-center">
                        <OfferCard tilt={4} />
                    </div>
                </section>

                <Panel className="bg-brand-paper text-brand-ink">
                    <div className="flex flex-wrap items-center gap-x-12 gap-y-10">
                        <div className="min-w-0 flex-[3_1_340px]">
                            <p className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-ink/60">
                                Your bio page
                            </p>

                            <h2 className="mt-3 font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                                The only link your Instagram bio needs.
                            </h2>

                            <p className="mt-4 max-w-xl text-lg leading-8 text-brand-ink/70">
                                You get one link in your bio. Make it the one that shows
                                today&apos;s offer first, then everything else people ask you for.
                            </p>

                            <ul className="mt-7 flex flex-col gap-3.5">
                                {[
                                    "Your live offer, right at the top",
                                    "Links to Instagram, TikTok, Facebook, your menu and bookings",
                                    "Opening hours and directions, always up to date",
                                    "A Follow button, so they hear about your next offer",
                                ].map((line) => (
                                    <li key={line} className="flex items-start gap-3 text-[17px]">
                                        <span
                                            aria-hidden="true"
                                            className="mt-2 size-3 shrink-0 rounded-full bg-brand-ink"
                                        />
                                        {line}
                                    </li>
                                ))}
                            </ul>

                            <Link
                                href="/business/register"
                                className="mt-8 inline-flex min-h-[54px] items-center rounded-full bg-brand-ink px-7 font-heading text-[17px] font-extrabold text-brand-accent"
                            >
                                Get your bio link
                            </Link>
                        </div>

                        <div className="flex min-w-0 flex-[2_1_280px] justify-center">
                            <PhoneMock />
                        </div>
                    </div>
                </Panel>

                <section className="py-6">
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Three steps. One cuppa.
                    </h2>

                    <ol className="mt-9 flex flex-wrap gap-5">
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
                                body: "They show the offer when they pay, you tap redeem. You see who came in, and who came back.",
                            },
                        ].map((step, index) => (
                            <li
                                key={step.title}
                                className="min-w-0 flex-[1_1_260px] rounded-[22px] bg-[#24221F] p-7"
                            >
                                <span className="flex size-11 items-center justify-center rounded-2xl bg-brand-accent font-heading text-lg font-extrabold text-brand-on-accent">
                                    {index + 1}
                                </span>

                                <h3 className="mt-5 font-heading text-xl font-extrabold tracking-tight">
                                    {step.title}
                                </h3>

                                <p className="mt-2 leading-7 text-[#D9D4C8]">{step.body}</p>
                            </li>
                        ))}
                    </ol>
                </section>

                <section className="py-6">
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Free to be found. Pro when it pays.
                    </h2>

                    <p className="mt-4 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        Start on Free and stay as long as you like. Go Pro when you want regulars,
                        not just visitors.
                    </p>

                    <div className="mt-9 flex flex-wrap gap-5">
                        <div className="min-w-0 flex-[1_1_300px] rounded-[22px] bg-[#24221F] p-8">
                            <h3 className="font-heading text-xl font-extrabold">Free</h3>
                            <p className="mt-2 font-heading text-5xl font-extrabold tracking-tight">
                                £0
                            </p>

                            <ul className="mt-6 flex flex-col gap-2.5 text-[15px] text-[#D9D4C8]">
                                <li>Your bio page with all your links</li>
                                <li>
                                    {FREE_LIVE_OFFER_LIMIT} live{" "}
                                    {FREE_LIVE_OFFER_LIMIT === 1 ? "offer" : "offers"} at a time
                                </li>
                                <li>Offers people show when they pay</li>
                                <li>A QR poster for your window</li>
                            </ul>

                            <Link
                                href="/business/register"
                                className="mt-7 flex min-h-[52px] items-center justify-center rounded-full bg-brand-paper px-6 font-heading font-extrabold text-brand-ink"
                            >
                                Claim your free page
                            </Link>
                        </div>

                        <div className="min-w-0 flex-[1_1_300px] rounded-[22px] bg-brand-paper p-8 text-brand-ink">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h3 className="font-heading text-xl font-extrabold">Pro</h3>

                                {founding && (
                                    <span
                                        className="rounded-full bg-brand-ink px-3 py-1 font-heading text-xs font-extrabold text-brand-accent"
                                        style={{ transform: "rotate(4deg)" }}
                                    >
                                        {founding} founding spots left
                                    </span>
                                )}
                            </div>

                            <p className="mt-2 font-heading text-5xl font-extrabold tracking-tight">
                                {plans.pro_founding_monthly.price}
                            </p>

                            <p className="mt-2 text-sm text-brand-ink/65">
                                a month for founding members, then {plans.pro_monthly.price}.{" "}
                                {freeFor(FOUNDING_TRIAL_DAYS)} free to start.
                            </p>

                            <ul className="mt-6 flex flex-col gap-2.5 text-[15px] text-brand-ink/80">
                                <li>Everything in Free</li>
                                <li>Unlimited offers</li>
                                <li>Stamp cards that bring people back</li>
                                <li>Your followers emailed every new offer</li>
                            </ul>

                            <Link
                                href="/pricing"
                                className="mt-7 flex min-h-[52px] items-center justify-center rounded-full bg-brand-ink px-6 font-heading font-extrabold text-brand-accent"
                            >
                                Become a founding member
                            </Link>
                        </div>
                    </div>
                </section>

                <Panel className="bg-brand-accent text-brand-ink">
                    <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
                        <h2 className="min-w-0 flex-[1_1_320px] font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            Your followers are already looking.
                        </h2>

                        <Link
                            href="/business/register"
                            className="flex min-h-[60px] items-center rounded-full bg-brand-ink px-8 font-heading text-lg font-extrabold text-brand-accent"
                        >
                            Claim your free page
                        </Link>
                    </div>
                </Panel>

                {/* The customer line. The mockup draws an email capture
                    here; there is no table behind one and no flow to add
                    one, and an account is a real destination that works
                    today -- and the thing a customer actually needs,
                    somewhere for the offers and stamp cards they claim
                    to live. */}
                <section
                    aria-label="For shoppers"
                    className="rounded-[28px] border-2 border-brand-paper/20 p-7 sm:p-10"
                >
                    <h2 className="font-heading text-2xl font-extrabold tracking-tight">
                        Not a business? You&apos;re early.
                    </h2>

                    <p className="mt-3 max-w-xl leading-7 text-[#D9D4C8]">
                        Offers from the places near you are on the way. Make a free account and your
                        offers and stamp cards live on your phone.
                    </p>

                    <Link
                        href="/signup"
                        className="mt-6 inline-flex min-h-[50px] items-center rounded-full bg-brand-paper px-6 font-heading font-extrabold text-brand-ink"
                    >
                        Make a free account
                    </Link>
                </section>
            </div>
        </div>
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
        <div className="bg-brand-ink">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-14">
                <div className="h-7 w-56 rounded-full bg-brand-paper/10" />
                <div className="mt-5 h-14 w-full max-w-2xl rounded-2xl bg-brand-paper/10" />
                <div className="mt-3 h-14 w-2/3 max-w-xl rounded-2xl bg-brand-paper/10" />
                <div className="mt-6 h-6 w-full max-w-xl rounded-full bg-brand-paper/[0.07]" />

                <div className="mt-8 flex flex-wrap gap-3">
                    <div className="h-14 w-56 rounded-full bg-brand-paper/10" />
                    <div className="h-14 w-48 rounded-full bg-brand-paper/[0.07]" />
                </div>
            </div>
        </div>
    );
}

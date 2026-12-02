import Image from "next/image";
import Link from "next/link";

import {
    FOUNDING_MEMBER_LIMIT,
    FOUNDING_TRIAL_DAYS,
    FREE_LIVE_OFFER_LIMIT,
    freeFor,
    plans,
} from "@/lib/billing";
import { foundingPlacesLeft } from "@/lib/founding-places";

// The home page (docs/restyle/mockups/124 desktop, 125 phone, which
// carry the same words and differ only in how they stack).
//
// v2 sells the whole product rather than the bio page alone: the page,
// the poster and the stamp card, in that order, because that is the
// order a business meets them.
//
// The three drawings below are the argument. They are built from the
// same shapes as the rest of the site rather than photographed: a
// stock photo of somebody else's place would be the one dishonest
// thing on the page. Each appears twice -- once in the hero pile and
// once in the card for the thing it is -- so they are components.
//
// Every price and limit comes from lib/billing.ts. Where the drawing
// and the code disagree the code wins; the places that happened are
// noted where they are.

// The striped awning over a page's name. A repeating gradient, which
// Tailwind cannot express, so it is the one inline style here.
const AWNING = {
    background: "repeating-linear-gradient(90deg,#151412 0 12px,#F4F0E6 12px 24px)",
};

// A real QR, lifted from the mockup rather than drawn as a grid of
// squares: a fake one reads as a fake at any size.
const QR_PATH = "M0 0h7v1h-7zM8 0h5v1h-5zM14 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM10 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM20 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM12 2h1v1h-1zM14 2h1v1h-1zM16 2h3v1h-3zM20 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM12 3h1v1h-1zM14 3h1v1h-1zM16 3h3v1h-3zM20 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h3v1h-3zM14 4h1v1h-1zM16 4h3v1h-3zM20 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM14 5h1v1h-1zM20 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM11 6h2v1h-2zM14 6h7v1h-7zM8 7h1v1h-1zM10 7h1v1h-1zM0 8h2v1h-2zM8 8h1v1h-1zM10 8h5v1h-5zM17 8h1v1h-1zM0 9h5v1h-5zM8 9h1v1h-1zM11 9h1v1h-1zM16 9h2v1h-2zM19 9h1v1h-1zM1 10h2v1h-2zM5 10h3v1h-3zM10 10h1v1h-1zM14 10h1v1h-1zM16 10h2v1h-2zM1 11h1v1h-1zM4 11h4v1h-4zM9 11h3v1h-3zM13 11h2v1h-2zM17 11h1v1h-1zM1 12h4v1h-4zM6 12h2v1h-2zM10 12h1v1h-1zM14 12h1v1h-1zM16 12h2v1h-2zM9 13h1v1h-1zM14 13h1v1h-1zM18 13h3v1h-3zM0 14h7v1h-7zM9 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM18 14h2v1h-2zM0 15h1v1h-1zM6 15h1v1h-1zM8 15h1v1h-1zM11 15h1v1h-1zM15 15h3v1h-3zM19 15h2v1h-2zM0 16h1v1h-1zM2 16h3v1h-3zM6 16h1v1h-1zM8 16h2v1h-2zM11 16h2v1h-2zM16 16h1v1h-1zM18 16h1v1h-1zM20 16h1v1h-1zM0 17h1v1h-1zM2 17h3v1h-3zM6 17h1v1h-1zM8 17h5v1h-5zM14 17h1v1h-1zM16 17h5v1h-5zM0 18h1v1h-1zM2 18h3v1h-3zM6 18h1v1h-1zM10 18h1v1h-1zM14 18h1v1h-1zM18 18h3v1h-3zM0 19h1v1h-1zM6 19h1v1h-1zM9 19h7v1h-7zM19 19h1v1h-1zM0 20h7v1h-7zM8 20h8v1h-8z";

function PhoneCard() {
    return (
        <div className="flex w-[210px] flex-col gap-[7px] rounded-[26px] border-[5px] border-[#3A3731] bg-brand-paper p-[11px] text-brand-ink">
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
    );
}

function PosterCard() {
    return (
        <div className="flex w-[170px] flex-col gap-2 rounded-[6px] bg-brand-paper p-3.5 text-brand-ink shadow-[0_10px_26px_rgba(0,0,0,0.4)]">
            <span className="self-start rounded-[4px] bg-brand-ink px-1.5 py-[3px] font-heading text-[9px] font-extrabold text-brand-accent">
                Odd Sock Coffee
            </span>

            <span className="font-heading text-[21px] font-extrabold leading-[0.95] tracking-[-0.6px]">
                Free flat white with any breakfast
            </span>

            <div className="mt-auto flex items-end gap-2">
                <span className="flex rounded-[9px] bg-brand-accent p-[5px]">
                    <span className="flex rounded-[6px] bg-white p-[5px]">
                        <svg
                            aria-hidden="true"
                            width="52"
                            height="52"
                            viewBox="0 0 21 21"
                            fill="#151412"
                            shapeRendering="crispEdges"
                        >
                            <path d={QR_PATH} />
                        </svg>
                    </span>
                </span>

                <span className="pb-[3px] font-heading text-[11px] font-extrabold leading-[1.05]">
                    Scan to grab it
                </span>
            </div>
        </div>
    );
}

function StampCard() {
    // Five of eight, so "3 more" is the truth about the picture beside
    // it rather than a number chosen to sound close.
    const given = 5;
    const total = 8;

    return (
        <div className="flex w-[200px] flex-col gap-[9px] rounded-[18px] border-[3px] border-brand-ink bg-brand-accent p-3.5 text-brand-ink shadow-[0_10px_26px_rgba(0,0,0,0.4)]">
            <span className="font-heading text-[15px] font-extrabold">Odd Sock Coffee</span>

            <div className="grid grid-cols-4 gap-1.5">
                {Array.from({ length: total }).map((_, index) => (
                    <span
                        key={index}
                        className={`aspect-square box-border rounded-full border-[3px] border-brand-ink ${
                            index < given ? "bg-brand-ink" : "bg-transparent"
                        }`}
                    />
                ))}
            </div>

            <span className="text-[12px] font-semibold">
                {total - given} more and the next one is on the house
            </span>
        </div>
    );
}

// The eyebrow over a section heading, and over a heading on paper,
// which is the same line in a different colour.
function Eyebrow({ on = "dark", children }: { on?: "dark" | "paper"; children: React.ReactNode }) {
    return (
        <span
            className={`text-[13px] font-semibold uppercase tracking-[1.5px] ${
                on === "paper" ? "text-[#4F4A42]" : "text-[#A8A39A]"
            }`}
        >
            {children}
        </span>
    );
}

// The four kinds of place the strip names, with the alt text the
// mockups give each photograph. These people are models: no names,
// no quotes, and nothing calling them customers.
const PLACES = [
    {
        src: "/images/home/02-cafe.jpg",
        alt: "A cafe owner handing a coffee to a customer",
        label: "Cafes",
    },
    {
        src: "/images/home/03-barber.jpg",
        alt: "A barber lathering a customer's face for a shave",
        label: "Barbers",
    },
    {
        src: "/images/home/04-salon.jpg",
        alt: "A hairdresser blow-drying a customer's hair",
        label: "Salons",
    },
    { src: "/images/home/05-pub.jpg", alt: "A barman pouring a pint", label: "Pubs" },
];

function Heading({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return (
        <h2
            className={`font-heading text-[clamp(34px,5vw,56px)] font-extrabold leading-[0.96] tracking-[-1.6px] ${className}`}
        >
            {children}
        </h2>
    );
}

const BUTTON = "inline-flex min-h-[52px] items-center justify-center rounded-full px-[26px] font-heading text-[18px] font-extrabold";
const FILLED = `${BUTTON} bg-brand-accent text-brand-on-accent`;
const OUTLINED = `${BUTTON} border-2 border-[#4A463F] text-brand-paper hover:bg-brand-paper/10`;

export async function PrelaunchHome() {
    const placesLeft = await foundingPlacesLeft();
    const founding = placesLeft === null || placesLeft > 0;
    const trial = freeFor(FOUNDING_TRIAL_DAYS);

    // One live offer on Free, from the code. The drawing says "1 live
    // offer at a time" in the Free column, which is the same thing
    // while FREE_LIVE_OFFER_LIMIT is 1 and stops being true if it moves.
    const freeOffers =
        FREE_LIVE_OFFER_LIMIT === 1
            ? "1 live offer at a time"
            : `${FREE_LIVE_OFFER_LIMIT} live offers at a time`;

    const things = [
        {
            eyebrow: "For your followers",
            title: "Your page",
            body: "Your offer, menu, hours, bookings and every link, at one address for your Instagram bio.",
            tag: "Free",
            art: <PhoneCard />,
            lift: "mt-[150px]",
            tilt: "",
        },
        {
            eyebrow: "For people walking past",
            title: "Your poster",
            body: "A QR poster for your window or your tables. They scan it, grab your offer and come in.",
            tag: "Free",
            art: <PosterCard />,
            lift: "mt-10",
            tilt: "-rotate-[4deg]",
        },
        {
            eyebrow: "For your regulars",
            title: "Your stamp card",
            body: "Stamps that live in their phone, not a coat pocket. One tap when they pay, and a reason to come back.",
            tag: "On Pro",
            art: <StampCard />,
            lift: "mt-6",
            tilt: "rotate-[3deg]",
        },
    ];

    const week = [
        { label: "Looked at your page", value: "86" },
        { label: "Grabbed your offer", value: "15" },
        { label: "Used it when they paid", value: "12" },
        { label: "Stamps given", value: "9" },
    ];

    const steps = [
        {
            title: "Claim your page",
            photo: "/images/home/06-step-1-owner-on-phone.jpg",
            photoAlt: "A cafe worker on her phone behind the bar",
            body: "Pick your handle and your colour. It is live straight away, and free.",
        },
        {
            title: "Put it where people look",
            photo: "/images/home/07-step-2-poster-in-window.jpg",
            photoAlt: "A Promotello poster in a cafe window: Free flat white",
            body: "The link goes in your Instagram bio. The poster goes in your window.",
        },
        {
            title: "See who walks in",
            photo: "/images/home/08-step-3-phones-over-the-bar.jpg",
            photoAlt: "A cafe worker and a customer holding their phones out to each other over the bar",
            body: "They show the offer when they pay and you tap once. A stamp card brings them back.",
        },
    ];

    const questions = [
        {
            q: "Is it really free?",
            a: `Yes. Your page, ${FREE_LIVE_OFFER_LIMIT === 1 ? "one live offer" : `${FREE_LIVE_OFFER_LIMIT} live offers`} and a poster are free for as long as you like. Pro adds the stamp card and more offers.`,
            open: true,
        },
        {
            q: "Do my customers need an app?",
            a: "No. They tap your link or scan your poster and it opens in their browser.",
        },
        {
            q: "I am not on Instagram much. Is it still for me?",
            a: "Yes. The poster and the stamp card work for anyone who walks past or comes in.",
        },
        {
            q: "What do I need to start?",
            a: "Your phone and the name of your place. Add photos and opening hours whenever you like.",
        },
    ];

    return (
        <main className="flex flex-col gap-[88px] bg-brand-ink px-5 pb-14 pt-5 text-brand-paper sm:px-8 lg:px-16">
            {/* Hero */}
            <section className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-10">
                <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-[22px]">
                    {founding && (
                        <span
                            className="self-start rounded-[8px] bg-brand-accent px-3 py-1.5 font-heading text-[13px] font-extrabold uppercase tracking-[0.5px] text-brand-on-accent"
                            style={{ transform: "rotate(-2deg)" }}
                        >
                            {FOUNDING_MEMBER_LIMIT} founding places
                        </span>
                    )}

                    <h1 className="font-heading text-[clamp(50px,8vw,92px)] font-extrabold leading-[0.9] tracking-[-3px]">
                        Get the street through{" "}
                        <span className="text-brand-accent">your door.</span>
                    </h1>

                    <p className="max-w-[520px] text-[19px] leading-[1.5] text-[#D9D4C8]">
                        One page for your place, a poster for your window and a stamp card for your
                        regulars. Followers find you, passers-by scan in, and everyone has a reason
                        to come back.
                    </p>

                    <div className="flex flex-wrap gap-2.5">
                        <Link href="/business/register" className={FILLED}>
                            Claim your free page
                        </Link>

                        <Link href="/how-it-works" className={OUTLINED}>
                            See a place&apos;s page
                        </Link>
                    </div>

                    <p className="text-[15px] text-[#A8A39A]">
                        For cafes, restaurants, pubs, barbers, salons and shops.
                    </p>
                </div>

                {/* Mockups 164 and 165: a photograph where the pile
                    of drawings was. On a desktop it stands beside the
                    headline; on a phone it drops below the buttons and
                    the line about who it is for, full width. It is the
                    largest thing on first view, so it loads with
                    priority and reserves its own 4:5. */}
                <div className="w-full self-center lg:min-w-[300px] lg:flex-[0_1_440px]">
                    <Image
                        src="/images/home/01-hero-phone-in-hand.jpg"
                        alt="A hand holding a phone showing the Promotello customer screen, in a cafe"
                        width={900}
                        height={1125}
                        priority
                        sizes="(min-width: 1024px) 440px, 100vw"
                        className="block aspect-[4/5] w-full rounded-[24px] object-cover lg:rounded-[28px]"
                    />
                </div>
            </section>

            {/* Made for the places on your street (mockups 164 and
                165). Four 4:5 photographs with a word under each:
                four across on a desktop, two by two on a phone, which
                the flex basis does on its own -- 200px at 1040 wide
                fits four, 140px at 390 fits two. */}
            <section className="mx-auto flex w-full max-w-[1040px] flex-col gap-4 lg:gap-[18px]">
                <h2 className="m-0 font-heading text-[26px] font-extrabold leading-[1.05] tracking-[-0.6px] lg:text-[28px]">
                    Made for the places on your street
                </h2>

                <ul className="m-0 flex list-none flex-wrap gap-3 p-0 lg:gap-4">
                    {PLACES.map((place) => (
                        <li
                            key={place.src}
                            className="flex min-w-0 flex-[1_1_140px] flex-col gap-1.5 lg:flex-[1_1_200px] lg:gap-2"
                        >
                            <Image
                                src={place.src}
                                alt={place.alt}
                                width={640}
                                height={800}
                                loading="lazy"
                                sizes="(min-width: 1024px) 244px, 45vw"
                                className="block aspect-[4/5] w-full rounded-[18px] object-cover lg:rounded-[22px]"
                            />

                            <span className="font-heading text-[17px] font-extrabold lg:text-[18px]">
                                {place.label}
                            </span>
                        </li>
                    ))}
                </ul>
            </section>

            {/* Three things, one sign-up */}
            <section className="mx-auto flex w-full max-w-[1040px] flex-col gap-[26px]">
                <div className="flex flex-col gap-2.5">
                    <Eyebrow>Three things, one sign-up</Eyebrow>
                    <Heading>Found online. Found on the street. Found again.</Heading>
                </div>

                <ul className="flex flex-wrap gap-4">
                    {things.map((thing) => (
                        <li
                            key={thing.title}
                            className="flex min-w-0 flex-[1_1_290px] flex-col overflow-hidden rounded-[26px] bg-brand-paper text-brand-ink"
                        >
                            <div
                                aria-hidden="true"
                                className="flex h-[250px] items-center justify-center overflow-hidden bg-[#E8E2D3]"
                            >
                                <span className={`${thing.lift} ${thing.tilt}`}>{thing.art}</span>
                            </div>

                            <div className="flex flex-col gap-2 px-6 pb-[26px] pt-[22px]">
                                <Eyebrow on="paper">{thing.eyebrow}</Eyebrow>

                                <h3 className="font-heading text-[28px] font-extrabold leading-none tracking-[-0.7px]">
                                    {thing.title}
                                </h3>

                                <p className="text-[16px] leading-[1.5] text-[#2E2B26]">{thing.body}</p>

                                <span className="mt-1 self-start rounded-full bg-brand-ink px-[9px] py-[3px] text-[11px] font-semibold uppercase tracking-[1px] text-brand-accent">
                                    {thing.tag}
                                </span>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            {/* What it counts */}
            <section className="mx-auto flex w-full max-w-[1040px] flex-wrap gap-4">
                <div className="flex min-w-0 flex-[1.2_1_380px] flex-col gap-3 rounded-[28px] bg-brand-accent p-[34px] text-brand-ink">
                    <span className="text-[13px] font-semibold uppercase tracking-[1.5px]">
                        See who walked in
                    </span>

                    <span className="font-heading text-[clamp(84px,14vw,150px)] font-extrabold leading-[0.8] tracking-[-6px]">
                        12
                    </span>

                    <span className="font-heading text-[clamp(26px,3.6vw,38px)] font-extrabold leading-none tracking-[-1px]">
                        people walked in because of you this week.
                    </span>

                    <span className="text-[16px] font-medium">
                        Other bio links count clicks. Yours counts customers.
                    </span>
                </div>

                <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2 rounded-[28px] bg-[#24221F] p-[30px]">
                    <span className="self-start rounded-full bg-brand-paper px-[9px] py-[3px] text-[11px] font-semibold uppercase tracking-[1px] text-brand-ink">
                        An example week
                    </span>

                    <h3 className="mb-1 mt-1.5 font-heading text-[26px] font-extrabold leading-[1.05]">
                        Your dashboard, in plain numbers
                    </h3>

                    <dl className="flex flex-col">
                        {week.map((row) => (
                            <div
                                key={row.label}
                                className="flex items-baseline justify-between gap-3 border-t border-[#3A3731] py-3 last:border-b"
                            >
                                <dt className="text-[16px] text-[#D9D4C8]">{row.label}</dt>
                                <dd className="font-heading text-[26px] font-extrabold">{row.value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            {/* Three steps */}
            <section className="mx-auto flex w-full max-w-[1040px] flex-col gap-6">
                <Heading>Three steps. One cuppa.</Heading>

                <ol className="flex flex-wrap gap-4">
                    {steps.map((step, index) => (
                        <li
                            key={step.title}
                            className="flex min-w-0 flex-[1_1_280px] flex-col gap-2.5 rounded-[22px] bg-[#24221F] p-[22px]"
                        >
                            {/* Mockups 164 and 165: the photograph
                                goes above the number, with 6px more
                                under it than the card's own gap. */}
                            <Image
                                src={step.photo}
                                alt={step.photoAlt}
                                width={800}
                                height={600}
                                loading="lazy"
                                sizes="(min-width: 1024px) 328px, 100vw"
                                className="mb-1.5 block aspect-[4/3] w-full rounded-[16px] object-cover"
                            />

                            <span
                                aria-hidden="true"
                                className="flex size-10 items-center justify-center rounded-[12px] bg-brand-accent font-heading text-[18px] font-extrabold text-brand-on-accent"
                            >
                                {index + 1}
                            </span>

                            <h3 className="font-heading text-[22px] font-extrabold leading-[1.05]">
                                {step.title}
                            </h3>

                            <p className="text-[16px] leading-[1.5] text-[#D9D4C8]">{step.body}</p>
                        </li>
                    ))}
                </ol>
            </section>

            {/* Two plans, and a line about the third */}
            <section className="mx-auto flex w-full max-w-[1040px] flex-col gap-6">
                <div className="flex flex-col gap-2.5">
                    <Heading>Free to be found. Pro when it pays.</Heading>

                    <p className="max-w-[620px] text-[18px] text-[#D9D4C8]">
                        Start on Free and stay as long as you like. Go Pro when you want regulars,
                        not just visitors.
                    </p>
                </div>

                <div className="flex flex-wrap gap-4">
                    <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 rounded-[26px] bg-[#24221F] p-7">
                        <span className="font-heading text-[22px] font-extrabold">Free</span>

                        <span className="font-heading text-[54px] font-extrabold leading-[0.9] tracking-[-2px]">
                            £0
                        </span>

                        <ul className="flex list-disc flex-col gap-2 pl-5 text-[#D9D4C8]">
                            {[
                                "Your page with all your links",
                                freeOffers,
                                "Offers people show when they pay",
                                "A QR poster for your window",
                            ].map((line) => (
                                <li key={line} className="text-[16px] leading-[1.4]">
                                    {line}
                                </li>
                            ))}
                        </ul>

                        <div className="mt-auto pt-2">
                            <Link href="/business/register" className={OUTLINED}>
                                Claim your free page
                            </Link>
                        </div>
                    </div>

                    <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 rounded-[26px] bg-brand-paper p-7 text-brand-ink">
                        <div className="flex items-center justify-between gap-2.5">
                            <span className="font-heading text-[22px] font-extrabold">Pro</span>

                            {founding && (
                                <span
                                    className="rounded-full bg-brand-ink px-2.5 py-1 text-[12px] font-semibold text-brand-accent"
                                    style={{ transform: "rotate(2deg)" }}
                                >
                                    Founding price
                                </span>
                            )}
                        </div>

                        <span className="font-heading text-[54px] font-extrabold leading-[0.9] tracking-[-2px]">
                            {founding ? plans.pro_founding_monthly.price : plans.pro_monthly.price}
                        </span>

                        <span className="text-[15px] text-[#4F4A42]">
                            {founding
                                ? `a month for founding members, then ${plans.pro_monthly.price}. ${trial} free to start.`
                                : `a month. ${trial} free to start.`}
                        </span>

                        <ul className="flex list-disc flex-col gap-2 pl-5">
                            {[
                                "Everything in Free",
                                "As many offers as you like",
                                "A stamp card your regulars keep in their phone",
                                "Your followers emailed every new offer",
                            ].map((line) => (
                                <li key={line} className="text-[16px] leading-[1.4]">
                                    {line}
                                </li>
                            ))}
                        </ul>

                        <div className="mt-auto pt-2">
                            <Link
                                href="/business/register"
                                className={`${BUTTON} bg-brand-ink text-brand-paper`}
                            >
                                {founding ? "Become a founding member" : "Go Pro"}
                            </Link>
                        </div>
                    </div>
                </div>

                <p className="text-[16px] leading-[1.5] text-[#D9D4C8]">
                    Want birthday, win-back and one-stamp-to-go emails that run themselves?{" "}
                    <Link href="/pricing" className="font-semibold text-brand-paper underline underline-offset-4">
                        See Growth and compare every plan
                    </Link>
                    .
                </p>
            </section>

            {/* Quick answers */}
            <section className="mx-auto flex w-full max-w-[820px] flex-col gap-4">
                <Heading>Quick answers</Heading>

                <div>
                    {questions.map((item) => (
                        <details
                            key={item.q}
                            open={item.open}
                            className="group border-t border-[#3A3731] py-1 last:border-b"
                        >
                            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 text-[18px] font-semibold">
                                {item.q}

                                <span aria-hidden="true" className="text-[24px] text-[#A8A39A]">
                                    <span className="group-open:hidden">+</span>
                                    <span className="hidden group-open:inline">−</span>
                                </span>
                            </summary>

                            <p className="mb-4 max-w-[640px] text-[16px] leading-[1.5] text-[#D9D4C8]">
                                {item.a}
                            </p>
                        </details>
                    ))}
                </div>
            </section>

            {/* A street, straight above the last word (mockups 164
                and 165). Wider on a desktop than on a phone: 21:9
                there, 16:9 here, because a 21:9 strip at 390 is a
                letterbox with nothing in it. */}
            <section className="mx-auto w-full max-w-[1040px]">
                <Image
                    src="/images/home/09-street.jpg"
                    alt="People walking along a busy shopping street"
                    width={1400}
                    height={600}
                    loading="lazy"
                    sizes="(min-width: 1024px) 1040px, 100vw"
                    className="block aspect-[16/9] w-full rounded-[24px] object-cover lg:aspect-[21/9] lg:rounded-[28px]"
                />
            </section>

            {/* The last word */}
            <section className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-5 rounded-[28px] bg-brand-accent p-9 text-brand-ink">
                <Heading className="min-w-0 flex-[1_1_380px] text-brand-ink">
                    Your street is already walking past.
                </Heading>

                <Link href="/business/register" className={`${BUTTON} bg-brand-ink text-brand-paper`}>
                    Claim your free page
                </Link>
            </section>
        </main>
    );
}

export function PrelaunchLoading() {
    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto w-full max-w-[1040px] px-5 pb-14 pt-5 sm:px-8 lg:px-16">
                <div className="h-[72px] w-3/4 animate-pulse rounded-2xl bg-brand-paper/10" />
                <div className="mt-[22px] h-16 w-full max-w-[520px] animate-pulse rounded-lg bg-brand-paper/10" />
                <div className="mt-[22px] h-[52px] w-56 animate-pulse rounded-full bg-brand-paper/10" />

                <div className="mt-[88px] flex flex-wrap gap-4">
                    {[0, 1, 2].map((one) => (
                        <div
                            key={one}
                            className="h-[420px] min-w-0 flex-[1_1_290px] animate-pulse rounded-[26px] bg-brand-paper/10"
                        />
                    ))}
                </div>
            </div>
        </main>
    );
}

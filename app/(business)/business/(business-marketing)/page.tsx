import type { Metadata } from "next";
import { FOUNDING_MEMBER_LIMIT, FOUNDING_TRIAL_DAYS, TRIAL_DAYS, freeFor, plans } from "@/lib/billing";
import Image from "next/image";
import Link from "next/link";
import {
    FiArrowRight,
    FiAward,
    FiBarChart2,
    FiActivity,
    FiCheck,
    FiClock,
    FiCoffee,
    FiGift,
    FiMusic,
    FiScissors,
    FiShoppingBag,
    FiTool,
    FiGrid,
    FiHeart,
    FiStar,
} from "react-icons/fi";

import {
    Eyebrow,
    FeatureSection,
    FinalCta,
    PlansSummary,
    PrimaryActions,
} from "@/components/business-marketing";
import {
    BirthdayEmail,
    DashboardScreen,
    FloatingNote,
    LoyaltyCardScreen,
    MonthlyReportEmail,
    NewOfferEmail,
    OfferClaimScreen,
    PosterScansCard,
    PosterVisual,
    SquarePostPreview,
    StaffScanScreen,
    VoucherScreen,
    WhatsAppShareScreen,
} from "@/components/product-visuals";
import { Button } from "@/components/ui/button";
import { qrSvg } from "@/lib/qr";

export const metadata: Metadata = {
    title: { absolute: "Promotello for Business | One Link, and Everyone Who Came Through It" },
    description:
        "One link for your Instagram bio with your offers, stamp card and hours on it, and the same page behind the QR code in your window. See which of them brought people in. Free to start.",
};

// Four doors, in the order a customer meets them. The titles stay
// outcomes -- a business does not want a bio link, it wants the people
// who follow it to come in -- and the bodies name the thing that does
// it. The directory is a line inside the first, not a step of its own:
// a high street business has been pitched three of them this year.
const loop = [
    { icon: FiGrid, title: "Get noticed", body: "One link in your Instagram bio with everything on it, the same page behind a QR code in your window, and a listing in the local directory." },
    { icon: FiGift, title: "Bring them in", body: "An offer worth trying, claimed on their phone in seconds and shown when they pay." },
    { icon: FiAward, title: "Bring them back", body: "A stamp card on their phone, and reasons to return that send themselves." },
    { icon: FiBarChart2, title: "See it working", body: "Taps, scans, claims and who came back — every month, against the last." },
];

// Examples across Promotello's categories, so no one thinks it's only for cafés.
const businessTypes = [
    { icon: FiCoffee, type: "Cafés and bakeries", example: "Buy 9 coffees, get the 10th free", photo: "pastry-counter" },
    { icon: FiClock, type: "Restaurants", example: "Two courses for £15, Monday to Wednesday, 5 to 7pm", photo: "pizza" },
    { icon: FiMusic, type: "Pubs and bars", example: "A free drink for new followers on quiz night", photo: "pub" },
    { icon: FiScissors, type: "Hair and barbers", example: "Your 6th cut half price", photo: "barber" },
    { icon: FiStar, type: "Beauty, nails and spas", example: "10% off a first treatment, and a birthday treat", photo: "beauty" },
    { icon: FiActivity, type: "Fitness, yoga and classes", example: "First class free, then a stamp every visit", photo: "yoga" },
    { icon: FiShoppingBag, type: "Shops, florists and makers", example: "10% off your first order in store", photo: "plants" },
    { icon: FiTool, type: "Services, pets and repairs", example: "Every 5th groom or service free", photo: "dog-grooming" },
];

const faqs = [
    {
        question: "Do my customers need to download an app?",
        answer: "No. Customers scan your poster or open your page in their phone's browser and sign up in seconds. Their vouchers and loyalty cards live in their Promotello account.",
    },
    {
        question: "Do I need a card reader or any hardware?",
        answer: "No. Staff stamp loyalty cards and redeem vouchers by scanning the customer's QR code with their own phone's camera. Customers can't stamp their own cards.",
    },
    {
        question: "How long does it take to set up?",
        answer: "Most businesses are live in about 15 minutes: add your details, create an offer or loyalty card, and print your QR poster.",
    },
    {
        question: "Who gets the emails?",
        answer: "Only customers who choose to follow your business. Every email has an unsubscribe link, and you never have to write one: new offers and automations send themselves.",
    },
    {
        question: "What does it cost?",
        answer: `Free gets you found: your bio link and the page behind it, one live offer, a QR poster for your window and a listing in the directory. Pro is for bringing people back — unlimited offers, a stamp card, posters for every spot and an email to your followers whenever you post an offer. Growth adds marketing that runs without you. Paid plans start with a ${freeFor(TRIAL_DAYS)} free trial — ${freeFor(FOUNDING_TRIAL_DAYS)} for the first ${FOUNDING_MEMBER_LIMIT} on Pro — and you can cancel any time.`,
    },
];

export default async function BusinessPage() {
    const posterQr = await qrSvg("https://www.promotello.com/business/demo");

    return (
        <main className="overflow-hidden bg-background text-brand-ink">
            {/* Hero */}
            <section className="relative isolate">
                <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-0 -z-10 h-[36rem] w-[36rem] rounded-full bg-brand-accent/10 blur-3xl" />

                <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 py-16 sm:px-10 sm:py-24 lg:grid-cols-[1.05fr_1fr]">
                    <div>
                        <Eyebrow>For local businesses</Eyebrow>
                        {/* "Already notice you" rather than "first-time
                            visitors": it names something the business
                            owns -- followers, and the people who walk
                            past -- instead of implying they have no
                            customers. */}
                        <h1 className="mt-5 max-w-xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
                            Turn the people who already notice you into{" "}
                            <span className="text-brand-accent-text">regulars.</span>
                        </h1>
                        <p className="mt-6 max-w-xl text-lg leading-8 text-brand-ink/70">
                            One link for your Instagram bio — your offers, your stamp card, your
                            hours — and the same page behind the QR code in your window. Change it
                            once and it changes everywhere.
                        </p>
                        {/* The sentence nobody else in this market can
                            write. We own both ends: the tap, and what
                            they do when they walk in. */}
                        <p className="mt-4 max-w-xl text-lg font-semibold leading-8">
                            Linktree counts clicks. Promotello counts who walked in.
                        </p>

                        <div className="mt-8">
                            <PrimaryActions />
                        </div>

                        <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-brand-ink/65">
                            {["Free to start", "No app for customers to download", "Set up in 15 minutes"].map((item) => (
                                <li key={item} className="inline-flex items-center gap-2">
                                    <FiCheck aria-hidden="true" className="text-brand-accent-text" />
                                    {item}
                                </li>
                            ))}
                        </ul>

                        <p className="mt-7 text-sm text-brand-ink/70">
                            Already on Promotello?{" "}
                            <Link href="/business/dashboard" className="font-medium text-brand-ink underline underline-offset-4">
                                Open your dashboard
                            </Link>
                        </p>
                    </div>

                    <div className="relative mx-auto w-full max-w-xl pb-10 lg:pb-0">
                        <DashboardScreen />

                        {/* The same collage at every width: the card tucked into the
                            dashboard's corner, the note on the other side. On a phone
                            both are scaled down rather than dropped, anchored to their
                            own corner so the three pieces keep their arrangement. */}
                        <div className="absolute -bottom-6 -right-2 z-20 origin-bottom-right scale-[0.5] sm:scale-[0.82] lg:-right-10">
                            <LoyaltyCardScreen />
                        </div>
                        <FloatingNote
                            icon="check"
                            title="Jo claimed your free pastry offer"
                            detail="84 claimed so far · 2 min ago"
                            className="absolute -left-4 bottom-4 z-20 origin-bottom-left scale-[0.62] sm:scale-100 lg:-left-10"
                        />
                    </div>
                </div>
            </section>

            {/* The loop */}
            <section className="border-y border-brand-ink/10 bg-brand-paper">
                <div className="mx-auto grid max-w-7xl gap-8 px-6 py-14 sm:grid-cols-2 sm:px-10 lg:grid-cols-4">
                    {loop.map(({ icon: Icon, title, body }, index) => (
                        <div key={title}>
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 items-center justify-center rounded-full bg-white text-brand-accent-text shadow-sm">
                                    <Icon aria-hidden="true" />
                                </span>
                                <span className="text-xs font-semibold text-brand-ink/65">0{index + 1}</span>
                            </div>
                            <h2 className="mt-4 text-lg font-semibold">{title}</h2>
                            <p className="mt-2 leading-7 text-brand-ink/65">{body}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Business types */}
            <section className="mx-auto max-w-7xl px-6 py-20 sm:px-10 lg:py-24">
                <div className="max-w-2xl">
                    <Eyebrow>Who it&apos;s for</Eyebrow>
                    <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
                        Built for any local business with customers who could come back.
                    </h2>
                    <p className="mt-4 text-lg leading-8 text-brand-ink/70">
                        If people visit you in person, Promotello can help them visit again. A few ideas to
                        get you started:
                    </p>
                </div>
                <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {businessTypes.map(({ icon: Icon, type, example, photo }) => (
                        <li key={type} className="overflow-hidden rounded-2xl border border-brand-ink/10 bg-white">
                            <div className="relative aspect-[16/10]">
                                <Image
                                    src={`/images/marketing/${photo}.jpg`}
                                    alt=""
                                    fill
                                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                                    className="object-cover"
                                />
                                <span className="absolute bottom-3 left-3 flex size-9 items-center justify-center rounded-full bg-white text-brand-accent-text shadow">
                                    <Icon aria-hidden="true" />
                                </span>
                            </div>
                            <div className="p-5">
                                <p className="font-semibold">{type}</p>
                                <p className="mt-1 text-sm leading-6 text-brand-ink/65">&ldquo;{example}&rdquo;</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            <FeatureSection
                tinted
                eyebrow="Offers"
                title="Offers people claim in seconds and redeem when they pay."
                body="Create an offer in a minute: a free pastry with a coffee, two for one on Mondays, 10% off a first treatment. Customers find it through your bio link, your QR poster or the local directory, claim it on their phone, and get their own voucher."
                points={[
                    "Customers filter the directory by the kind of offer: freebies, 2 for 1, money off",
                    "You choose the deal, the terms, the end date and how many can be claimed",
                    "Each customer gets a personal voucher with a QR code",
                    "Staff scan it on their phone, and it can't be used twice",
                    "See claims and redemptions for every offer",
                ]}
                visual={
                    <div className="flex items-start gap-4">
                        <OfferClaimScreen />
                        <div className="hidden translate-y-10 sm:block">
                            <VoucherScreen />
                        </div>
                    </div>
                }
            />

            <FeatureSection
                reverse
                eyebrow="QR posters"
                title="Turn passers-by into followers."
                body="Print a poster for your window, your till or your tables. A scan takes people to your page, where they can follow you, join your loyalty card or claim your offer."
                points={[
                    "A ready-to-print poster for each spot",
                    "See how many scans each one gets",
                    "Works with any phone camera",
                ]}
                visual={
                    <div className="relative flex items-center">
                        <PosterVisual qrSvg={posterQr} />
                        <div className="relative z-10 -ml-12 mt-40 hidden sm:block">
                            <PosterScansCard />
                        </div>
                    </div>
                }
            />

            <FeatureSection
                tinted
                eyebrow="Loyalty cards"
                title="A stamp card that never gets lost in a coat pocket."
                body="Set your reward once, like a free coffee after nine stamps. Customers keep the card on their phone, and staff stamp it by scanning, so nobody can stamp their own card. Your card also sits on your Promotello page and your poster, so someone who has never been in can join before their first visit."
                points={[
                    "Choose how many stamps and what the reward is",
                    "Staff use their own phone: no card reader",
                    "See members, stamps and rewards earned",
                ]}
                visual={
                    <div className="flex items-end gap-4">
                        <LoyaltyCardScreen />
                        <div className="hidden translate-y-8 sm:block">
                            <StaffScanScreen />
                        </div>
                    </div>
                }
            />

            <FeatureSection
                reverse
                eyebrow="Followers"
                title="Every new offer lands in your followers' inboxes."
                body="Customers follow you from your page or your poster. When a new offer passes review, everyone who follows you gets an email about it, sent as your business name, via Promotello."
                points={[
                    "Nothing to write: the emails send themselves",
                    "Every email has an unsubscribe link",
                    "Customers who've just visited are asked for a Google review",
                ]}
                visual={
                    <div className="relative w-full max-w-sm">
                        <NewOfferEmail />
                        <FloatingNote
                            icon="star"
                            title="21 Google review clicks"
                            detail="From customers who just visited"
                            className="absolute -bottom-16 -right-4 sm:-right-12"
                        />
                    </div>
                }
            />

            <FeatureSection
                tinted
                eyebrow="Sharing"
                title="Every offer is ready to share."
                body="One tap sends an offer to WhatsApp, Facebook or X with a link preview showing your photo and the deal. Download ready-made images for Instagram stories and posts, copy a suggested caption, and see how many people came from your shares."
                points={[
                    "Link previews with your photo, deal and business name",
                    "Story and square post images for Instagram and Facebook",
                    "A suggested caption, ready to copy",
                    "Customers can share your offers with friends too",
                    "Views from shared links counted in your analytics",
                ]}
                visual={
                    <div className="flex items-end gap-4">
                        <WhatsAppShareScreen />
                        <div className="hidden -translate-y-16 sm:block">
                            <SquarePostPreview />
                        </div>
                    </div>
                }
            />

            <FeatureSection
                reverse
                eyebrow="Results"
                title="Know it's worth it."
                body="Your dashboard shows views, claims, visits, QR scans and loyalty stamps for the last 30 days, compared with the 30 before. On Growth, a summary lands in your inbox on the 1st of every month."
                points={[
                    "Page and offer views, claims and visits",
                    "Scans for each QR poster",
                    "A monthly summary by email, in full on Growth",
                ]}
                visual={<MonthlyReportEmail />}
            />

            {/* Growth */}
            <section className="bg-brand-ink text-white">
                <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 sm:px-10 lg:grid-cols-2 lg:py-24">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#C8F53C]">Growth plan</p>
                        <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Marketing that runs while you work.</h2>
                        <p className="mt-5 text-lg leading-8 text-white/70">
                            Switch on an automation once and Promotello keeps sending it, each with a personal
                            reward your staff redeem like any voucher.
                        </p>
                        <ul className="mt-8 grid gap-5 sm:grid-cols-2">
                            {[
                                { icon: FiHeart, title: "Welcome", body: "A thank-you reward for every new follower." },
                                { icon: FiStar, title: "Birthday", body: "A treat on their birthday, every year." },
                                { icon: FiArrowRight, title: "Win-back", body: "A nudge for customers you haven't seen in a while." },
                                { icon: FiClock, title: "Quiet hours", body: "A Monday 2pm offer won't scan on Saturday night, so your staff never have to refuse it." },
                            ].map(({ icon: Icon, title, body }) => (
                                <li key={title} className="flex gap-3">
                                    <Icon aria-hidden="true" className="mt-1 shrink-0 text-[#C8F53C]" />
                                    <span>
                                        <span className="block font-semibold">{title}</span>
                                        <span className="block text-sm text-white/65">{body}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="flex justify-center">
                        <BirthdayEmail />
                    </div>
                </div>
            </section>

            {/* Pricing */}
            <section className="mx-auto max-w-7xl px-6 py-20 sm:px-10 lg:py-24">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="max-w-2xl">
                        <Eyebrow>Pricing</Eyebrow>
                        <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Start free. Upgrade when it&apos;s working.</h2>
                        <p className="mt-4 text-lg text-brand-ink/70">
                            Paid plans include a {freeFor(TRIAL_DAYS)} free trial. The first {FOUNDING_MEMBER_LIMIT} businesses get {freeFor(FOUNDING_TRIAL_DAYS)} free and Pro for {plans.pro_founding_monthly.price} a month, for life.
                        </p>
                    </div>
                    <Button render={<Link href="/business/pricing" />} nativeButton={false} variant="outline">
                        Full pricing
                        <FiArrowRight aria-hidden="true" />
                    </Button>
                </div>
                <div className="mt-10">
                    <PlansSummary />
                </div>
            </section>

            {/* FAQ */}
            <section className="border-t border-brand-ink/10 bg-brand-paper">
                <div className="mx-auto grid max-w-7xl gap-10 px-6 py-20 sm:px-10 lg:grid-cols-[1fr_2fr]">
                    <div>
                        <Eyebrow>Questions</Eyebrow>
                        <h2 className="mt-4 text-3xl font-semibold tracking-tight">Good to know</h2>
                        <p className="mt-4 text-brand-ink/65">
                            More in{" "}
                            <Link href="/business/faq" className="font-medium text-brand-accent-text underline underline-offset-4">
                                the full FAQ
                            </Link>
                            .
                        </p>
                    </div>
                    <dl className="divide-y divide-brand-ink/10">
                        {faqs.map((faq) => (
                            <div key={faq.question} className="py-5 first:pt-0">
                                <dt className="font-semibold">{faq.question}</dt>
                                <dd className="mt-2 leading-7 text-brand-ink/70">{faq.answer}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            <div className="pt-20">
                <FinalCta />
            </div>
        </main>
    );
}

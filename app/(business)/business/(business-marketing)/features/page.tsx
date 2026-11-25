import type { Metadata } from "next";
import { FOUNDING_TRIAL_DAYS, TRIAL_DAYS, foundingOffer, freeFor, plans } from "@/lib/billing";
import { foundingPlacesLeft } from "@/lib/founding-places";
import Link from "next/link";

import { Eyebrow, FeatureSection, FinalCta, PrimaryActions } from "@/components/business-marketing";
import { PlanComparison } from "@/components/plan-comparison";
import {
    BirthdayEmail,
    DashboardScreen,
    LoyaltyCardScreen,
    MonthlyReportEmail,
    NewOfferEmail,
    PosterScansCard,
    PosterVisual,
    QuietHoursCard,
    ReviewPromptScreen,
    StaffScanScreen,
    SquarePostPreview,
    VoucherScreen,
    WhatsAppShareScreen,
} from "@/components/product-visuals";
import { qrSvg } from "@/lib/qr";

export const metadata: Metadata = {
    title: "Business Features",
    description:
        "A page in the local directory, offers and scan-to-redeem vouchers, QR posters with scan counts, digital loyalty cards, follower emails, Google review prompts, automations and monthly reports.",
};

// Offers, then posters, then the card: how a customer arrives, then how
// they are brought back. Reminders follow the card.
const sections = [
    { id: "offers", label: "Offers and vouchers" },
    { id: "posters", label: "QR posters" },
    { id: "loyalty", label: "Loyalty cards" },
    { id: "followers", label: "Followers" },
    { id: "reviews", label: "Google reviews" },
    { id: "automations", label: "Automations" },
    { id: "quiet-hours", label: "Quiet hours" },
    { id: "results", label: "Results" },
    { id: "sharing", label: "Sharing" },
];

export default async function FeaturesPage() {
    const posterQr = await qrSvg("https://www.promotello.com/business/demo");
    // Only while there are places. An offer that has gone is worse on a
    // page than no offer at all: the business arrives at billing and
    // finds the thing it came for sold.
    const foundingLeft = await foundingPlacesLeft();
    const founding = foundingLeft === null || foundingLeft > 0;

    return (
        <main className="overflow-hidden bg-background text-brand-ink">
            <section className="relative isolate">
                <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-0 -z-10 h-[34rem] w-[34rem] rounded-full bg-brand-accent/10 blur-3xl" />
                <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 py-16 sm:px-10 sm:py-24 lg:grid-cols-2">
                    <div>
                        <Eyebrow>Features</Eyebrow>
                        <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
                            Everything you need to bring customers back.
                        </h1>
                        <p className="mt-6 max-w-xl text-lg leading-8 text-brand-ink/70">
                            Your page in the local directory, offers customers claim on their phone, QR
                            posters, a loyalty card, follower emails and results. Customers use it in their
                            phone&apos;s browser, and your staff scan it on their own phones.
                        </p>
                        <div className="mt-8">
                            <PrimaryActions />
                        </div>
                    </div>
                    <DashboardScreen className="w-full max-w-xl justify-self-center" />
                </div>

                <nav aria-label="Features on this page" className="mx-auto max-w-7xl px-6 pb-10 sm:px-10">
                    <ul className="flex flex-wrap gap-2">
                        {sections.map((section) => (
                            <li key={section.id}>
                                <Link
                                    href={`#${section.id}`}
                                    className="inline-flex rounded-full border border-brand-ink/10 bg-white px-4 py-1.5 text-sm hover:border-brand-accent-text/40 hover:text-brand-accent-text"
                                >
                                    {section.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
            </section>

            <FeatureSection
                id="offers"
                tinted
                eyebrow="Offers and vouchers"
                title="Offers that are simple to claim and quick to redeem."
                body="Pick the kind of offer — a percentage, money off, 2 for 1, a set price, something free — and we write the headline customers see. Set how many can be claimed and when it ends. Each customer gets their own voucher with a QR code; staff scan it and mark it used, and it can't be used twice."
                points={[
                    "Customers filter the directory by type, so freebies find the people looking for one",
                    "Claim limits, expiry dates and clear terms",
                    "One voucher per customer per offer",
                    "Run several offers at once",
                ]}
                visual={<VoucherScreen />}
            />

            <FeatureSection
                id="posters"
                reverse
                eyebrow="QR posters"
                title="A poster for every spot, with scans counted."
                body="Make a poster for your window, your till, your tables or a flyer. Each one has its own code, so you can see which spots bring people in."
                points={["Print at A4 or A5", "Scans counted per poster, by device", "Free plan includes one poster"]}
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
                id="loyalty"
                tinted
                eyebrow="Loyalty cards · Pro"
                title="A digital stamp card, stamped by your staff."
                body="Choose how many stamps it takes and what the reward is. Customers keep the card on their phone; staff scan it and tap once to stamp. Rewards are tracked for you."
                points={[
                    "3 to 20 stamps, any reward you like",
                    "Only your team can add stamps",
                    "See members, stamps this week and rewards earned",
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
                id="followers"
                reverse
                eyebrow="Followers · Pro"
                title="Your own list of customers who want to hear from you."
                body="Customers follow you from your page or your poster. Every new offer you post is emailed to them automatically, with your name as the sender."
                points={[
                    "Nothing to write: emails send themselves",
                    "Every email has an unsubscribe link",
                    "See your follower count grow in Analytics",
                ]}
                visual={<NewOfferEmail />}
            />

            <FeatureSection
                id="reviews"
                tinted
                eyebrow="Google reviews · Pro"
                title="Ask for a review while the visit is fresh."
                body="Add your Google review link. Customers who used a voucher or got a stamp in the last two weeks are asked to leave you a review, and won't be asked again for three months."
                points={["Takes a minute to set up", "Clicks counted in your analytics"]}
                visual={<ReviewPromptScreen />}
            />

            <FeatureSection
                id="automations"
                reverse
                eyebrow="Automations · Growth"
                title="Welcome, birthday and win-back emails that run themselves."
                body="Switch each one on once. Promotello sends it to the right followers at the right time, with a personal reward voucher your staff redeem like any other."
                points={[
                    "Welcome: a thank-you for every new follower",
                    "Birthday: a treat on the day, every year",
                    "Win-back: a nudge after a set number of days away",
                ]}
                visual={<BirthdayEmail />}
            />

            <FeatureSection
                id="quiet-hours"
                tinted
                eyebrow="Quiet-hours offers · Growth"
                title="Fill the hours that are usually quiet."
                body="Every offer says when it can be used, on any plan. What Growth adds is holding people to it: scanned outside its window, the voucher shows “Not valid right now” and when to come back, with no button to mark it used. Without that, a Tuesday-afternoon offer quietly becomes a discount on your Saturday night, because nobody behind the counter wants the argument."
                points={[
                    "Any days of the week, any time window, on every plan",
                    "Outside the window the voucher won't mark as used",
                    "Your staff are never the ones saying no",
                ]}
                visual={<QuietHoursCard />}
            />

            <FeatureSection
                id="results"
                reverse
                eyebrow="Results"
                title="See exactly what Promotello brings in."
                body="Analytics shows the last 30 days against the 30 before: page and offer views, claims, vouchers used, QR scans, loyalty stamps and review clicks. On Growth, a summary arrives by email on the 1st."
                points={["A daily views chart", "Every offer's claims and redemptions", "A monthly summary by email, in full on Growth"]}
                visual={<MonthlyReportEmail />}
            />

            <FeatureSection
                id="sharing"
                tinted
                eyebrow="Sharing"
                title="Share every offer in a tap."
                body="Each offer has a share panel: send it to WhatsApp, Facebook or X with a link preview showing your photo and the deal, download images sized for Instagram stories and posts, and copy a suggested caption. Customers can share your offers with friends from the offer page too."
                points={[
                    "Link previews with your photo, deal and business name",
                    "Story (9:16) and square post images",
                    "Views from shared links counted separately",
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

            <section className="mx-auto max-w-5xl px-6 py-20 sm:px-10">
                <Eyebrow>Plans</Eyebrow>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">What&apos;s in each plan</h2>
                <p className="mt-3 text-lg text-brand-ink/70">
                    Free to start. Pro is {plans.pro_monthly.price} a month and Growth is{" "}
                    {plans.growth_monthly.price}, both with a {freeFor(TRIAL_DAYS)} free trial — {freeFor(FOUNDING_TRIAL_DAYS)} on a founding place — and
                    no card to start one.{founding ? ` Right now ${foundingOffer()}.` : ""}{" "}
                    <Link href="/business/pricing" className="font-medium text-brand-accent-text underline underline-offset-4">
                        See pricing
                    </Link>
                </p>

                <div className="mt-8 overflow-x-auto rounded-2xl border border-brand-ink/10 bg-white">
                    <PlanComparison />
                </div>
            </section>

            <FinalCta />
        </main>
    );
}

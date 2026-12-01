import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";

import type { BusinessAnalytics } from "@/components/business-period-summary";
import { qrSvg } from "@/lib/qr";
import { DemoDashboard } from "./demo-dashboard";
import { DemoSides } from "./demo-sides";

// A self-serve tour of the business dashboard with made-up data, for
// outreach emails. Nothing here touches the database.

export const metadata: Metadata = {
    title: "Demo",
    description:
        "Explore the Promotello business dashboard with sample data: offers, stamp cards, QR posters, followers and monthly results.",
};

// A believable month for a small café, with quieter Mondays. Cached for a
// day so the dates stay current without rendering on every request.
async function sampleAnalytics(): Promise<BusinessAnalytics> {
    "use cache";
    cacheLife("days");

    const today = new Date();
    const daily = Array.from({ length: 30 }, (_, index) => {
        const date = new Date(today);
        date.setDate(today.getDate() - (29 - index));
        const weekday = date.getDay();
        const base = [70, 38, 46, 52, 58, 84, 96][weekday];
        const wobble = ((index * 37) % 17) - 8;
        const views = base + wobble + Math.round(index * 0.8);
        return {
            day: date.toISOString().slice(0, 10),
            views,
            claims: Math.round(views * 0.09),
            used: Math.round(views * 0.06),
        };
    });

    const viewTotal = daily.reduce((n, d) => n + d.views, 0);

    return {
        days: 30,
        totals: {
            profile_views: { current: Math.round(viewTotal * 0.6), previous: Math.round(viewTotal * 0.47) },
            offer_views: { current: Math.round(viewTotal * 0.4), previous: Math.round(viewTotal * 0.33) },
            claims: { current: daily.reduce((n, d) => n + d.claims, 0), previous: 121 },
            used: { current: daily.reduce((n, d) => n + d.used, 0), previous: 84 },
            qr_scans: { current: 403, previous: 288 },
            stamp_card_stamps: { current: 612, previous: 455 },
            review_clicks: { current: 21, previous: 9 },
            shared_views: { current: 187, previous: 96 },
        },
        daily,
    };
}

// docs/restyle/mockups/25-demo.html.
//
// The mockup draws a toggle between "what customers see" and "what
// you see". What is here is the second half, built already and
// interactive -- so this adds the mockup's opening and its framing,
// and sends people to a real shop page for the customer side rather
// than drawing a second fake one.
// The sample shop the demo sends people to. It is seeded data, so it
// behaves exactly like a real page -- which is the point of sending
// somebody there rather than drawing a third fake one.
const DEMO_SHOP = "harbourgrind";

function shopQr() {
    return qrSvg(`https://www.promotello.com/@${DEMO_SHOP}`);
}

export default async function DemoPage() {
    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <section className="py-10 sm:py-14">
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        Demo
                    </span>

                    <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        Have a nosy{" "}
                        <span className="text-brand-accent">before you sign up.</span>
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        This is a made-up coffee shop, Odd Sock Coffee, set up the way yours
                        would be. Flip between what a customer sees and what you&apos;d see
                        behind the counter.
                    </p>
                </section>

                <DemoSides />

                {/* The dashboard tour: the real screens with
                    made-up numbers in them. The mockup does not draw
                    it, and it is kept because an outreach email links
                    here to let somebody press things. */}
                <section className="py-10 sm:py-14">
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                        The dashboard itself.
                    </h2>

                    <p className="mt-4 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        A month of made-up numbers, in the screens you would actually use.
                        Nothing in it is real, so press everything.
                    </p>

                    <div className="mt-8 rounded-[28px] bg-brand-paper p-5 text-brand-ink sm:p-8">
                        <DemoDashboard
                            analytics={await sampleAnalytics()}
                            posterQr={await qrSvg("https://www.promotello.com/demo")}
                            stampQr={await qrSvg("https://www.promotello.com/demo")}
                        />
                    </div>
                </section>

                {/* docs/restyle/mockups/25-demo.html: the one that
                    sends them to the shop page on their own phone,
                    which is where the whole thing is actually used. */}
                <section
                    aria-label="Try it for real"
                    className="flex flex-wrap items-center gap-8 rounded-[28px] bg-brand-paper p-7 text-brand-ink sm:p-10 lg:p-14"
                >
                    <div className="flex min-w-0 flex-[3_1_340px] flex-col items-start gap-3.5">
                        <h2 className="font-heading text-[clamp(30px,4.4vw,46px)] font-extrabold leading-none tracking-[-1.2px]">
                            Want to poke at the real thing?
                        </h2>

                        <p className="max-w-[520px] text-lg leading-7 text-[#2E2B26]">
                            Open the demo page on your phone, grab the offer and watch what
                            happens. Nothing you do there is real, so press everything.
                        </p>

                        <Link
                            href={`/@${DEMO_SHOP}`}
                            className="flex min-h-[54px] items-center rounded-full bg-brand-ink px-7 font-heading text-lg font-extrabold text-brand-paper"
                        >
                            Open the demo page
                        </Link>
                    </div>

                    <div
                        role="img"
                        aria-label="Scan to open the demo page on your phone"
                        className="flex shrink-0 flex-col items-center gap-2 rounded-[18px] border-[3px] border-brand-ink bg-white p-3.5"
                        style={{ transform: "rotate(4deg)" }}
                    >
                        <span
                            aria-hidden="true"
                            className="block size-[130px] [&>svg]:size-full"
                            dangerouslySetInnerHTML={{ __html: await shopQr() }}
                        />

                        <span className="text-xs font-semibold uppercase tracking-[1.2px]">
                            Scan with your phone
                        </span>
                    </div>
                </section>

                <section className="pb-6 pt-10 sm:pt-14">
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-[28px] bg-brand-accent p-7 text-brand-ink sm:p-10">
                        <h2 className="min-w-0 flex-[1_1_320px] font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            Seen enough? Make it yours.
                        </h2>

                        <Link
                            href="/business/register"
                            className="flex min-h-14 items-center rounded-full bg-brand-ink px-7 font-heading text-[17px] font-extrabold text-brand-accent"
                        >
                            Claim your free page
                        </Link>
                    </div>
                </section>
            </div>
        </main>
    );
}

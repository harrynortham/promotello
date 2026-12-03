import type { Metadata } from "next";
import { FOUNDING_MEMBER_LIMIT, FOUNDING_TRIAL_DAYS, TRIAL_DAYS, freeFor } from "@/lib/billing";
import Link from "next/link";


export const metadata: Metadata = {
    title: { absolute: "Frequently Asked Questions | Promotello for Business" },
    description:
        "Answers about your page and handle, offers and vouchers, stamp cards, QR posters, follower emails, your team and what it costs.",
};

const sections = [
    {
        id: "getting-started",
        title: "The basics",
        description: "What Promotello is and who it's for.",
        questions: [
            {
                question: "What is Promotello?",
                answer:
                    "One page for your place that lives in your Instagram bio and behind a poster in your window. Customers grab an offer on it, show it when they pay, and collect stamps that bring them back. You see how many walked in — not just how many clicked.",
            },
            {
                question: "Is it right for my business?",
                answer:
                    "If customers visit you in person, it should be. Cafés, restaurants, pubs, bakeries, barbers, salons, spas, gyms and studios, shops, florists, pet groomers and repair shops all use the same tools: an offer to bring people in and a reason to come back.",
            },
            {
                question: "Is there any business you can't list?",
                answer:
                    "A few. Some trades we can't take at all, such as gambling, adult services, lending and anything unlawful. Others are welcome once we've seen the licence the law asks of them \u2014 alcohol, aesthetics, pharmacy, childcare and so on. There are also a handful of offers we can't publish whatever the business, like price promotions on tobacco.",
                link: { label: "Restricted and prohibited businesses", href: "/legal/restricted-businesses" },
            },
            {
                question: "How long does it take to set up?",
                answer:
                    "It's a handful of short steps: your handle and colour, your logo, what you're known for, where you are, when you're open, a photo and your first offer. Do them in one go or between customers. We check each new page before it goes public, usually the same day.",
            },
            {
                question: "Do I or my customers need to download an app?",
                answer:
                    "No. Everything works in the phone's web browser, for customers and staff. You don't need a card reader or any other hardware either.",
            },
            {
                question: "Can I try it before I pay?",
                answer:
                    `Yes. The Free plan has no time limit, and Pro and Growth start with a free trial — ${freeFor(FOUNDING_TRIAL_DAYS)} for the first ${FOUNDING_MEMBER_LIMIT} on Pro, ${freeFor(TRIAL_DAYS)} otherwise.`,
            },
        ],
    },
    {
        id: "promotions",
        title: "Offers",
        description: "Creating offers and redeeming them when a customer pays.",
        questions: [
            {
                question: "Do I have to offer a big discount?",
                answer:
                    "No. Plenty of businesses offer an extra instead, like a free pastry with a coffee, a bundle or an introductory treatment. Choose something that suits your margins.",
            },
            {
                question: "How do customers claim an offer?",
                answer:
                    "They find it on your page — from the link in your bio or by scanning your poster — then tap to claim it. They get their own voucher with a QR code and a short code, kept in their account. Each customer can claim each offer once, and each code works once.",
            },
            {
                question: "How do my staff redeem a voucher?",
                answer:
                    "The customer shows the voucher and your staff scan the QR code with their phone camera, then tap \"Mark as used\". If it's already been used or the offer has ended, they'll see a clear warning. Vouchers can also be found on your Redemptions page.",
            },
            {
                question: "Can I limit how many people claim it?",
                answer:
                    "Yes. Set a claim limit and an end date. Once the limit is reached, nobody else can claim it.",
            },
            {
                question: "How soon does my offer go live?",
                answer:
                    "Our team checks every offer before it appears, whatever plan you are on, usually the same day. As soon as it is approved it goes live and your followers are emailed.",
            },
            {
                question: "Can an offer only work at certain times?",
                answer:
                    "Yes, on every plan. When you create an offer you choose when it can be used — certain days, or certain days and times, like Monday to Thursday, 2pm to 4pm — and the card says so. On its own that is a request: someone can turn up on Saturday night with the voucher and your staff have to decide whether to argue. On Growth the voucher refuses instead: scanned outside the window it shows \"Not valid right now\" and when to come back, so your staff never have to say it.",
            },
        ],
    },
    {
        id: "your-page",
        title: "Your page and posters",
        description: "The address people land on, and the code that sends them there.",
        questions: [
            {
                question: "What's the @ handle?",
                answer:
                    "Your page's address: promotello.com/@yourshop. It's short so it fits in an Instagram bio and on a sticker, and it's free on every plan.",
            },
            {
                question: "Can I change my handle later?",
                answer:
                    "Yes, and the old one keeps working — it sends people to the new address, so anything you have already printed still lands on your page.",
            },
            {
                question: "Do you make the posters?",
                answer:
                    "Yes. They come ready to print for the window, the counter and the tables, with your own QR code on them. On Pro every scan is counted poster by poster, and you can point a poster somewhere else without reprinting it.",
            },
        ],
    },
    {
        id: "stamp_card",
        title: "Stamp cards",
        description: "Bringing customers back and getting found.",
        questions: [
            {
                question: "How does the stamp card work?",
                answer:
                    "Choose how many stamps it takes (3 to 20) and the reward. Customers join from your page and keep the card on their phone. Staff scan the customer's card and tap \"Add a stamp\" — one per visit. Change the deal whenever you like: the people holding the old card finish it and claim what they were promised once, then move to your new one. Stamp cards are part of Pro.",
            },
            {
                question: "Can customers stamp their own cards?",
                answer:
                    "No. Only members of your team can add stamps, by scanning the customer's card.",
            },
            {
                question: "What are QR posters?",
                answer:
                    "Printable A4 and A5 posters for your window, counter or tables. Scanning one takes people to your page, where they can follow you, join your stamp card or claim an offer. Each poster counts its own scans, so you can see which spots work. Free includes one poster; Pro and Growth have no limit.",
            },
        ],
    },
    {
        id: "followers",
        title: "Your customers",
        description: "Staying in touch without writing a thing.",
        questions: [
            {
                question: "What does following my business do?",
                answer:
                    "Customers who follow you get an email whenever you post a new offer (on Pro and Growth). The emails send themselves, sent as your business name, via Promotello.",
            },
            {
                question: "Can I see who follows me?",
                answer:
                    "You see how many followers you have, but not who they are or their email addresses. That keeps customers' details private and the emails trustworthy.",
            },
            {
                question: "What do customers have to give you?",
                answer:
                    "A name and an email address to join a stamp card, and an account to claim an offer so the voucher has somewhere to live. Nothing to grab a card in person beyond that — there is no app to download.",
            },
            {
                question: "Can customers unsubscribe?",
                answer:
                    "Yes. Every email has an unsubscribe link, and customers can turn emails off for one business or all of them in their account.",
            },
            {
                question: "What are automations?",
                answer:
                    "Messages that send themselves. On Pro: a welcome when somebody starts your stamp card, a nudge when their card is full, your followers told about each new offer, and a reward when a customer brings somebody new in. Growth adds birthdays, win-backs, a welcome for new followers and a nudge when somebody is one stamp away. You write the words each one sends, and nobody gets more than one of your nudges in a day.",
            },
            {
                question: "How do Google review prompts work?",
                answer:
                    "Add your Google review link. Customers who used a voucher or got a stamp from you in the last two weeks are asked to leave a review, and aren't asked again for three months. Review prompts are part of Pro.",
            },
        ],
    },
    {
        id: "managing-your-business",
        title: "Your team and business",
        description: "Staff, locations and results.",
        questions: [
            {
                question: "Can my staff help?",
                answer:
                    "Yes. Invite them by email from the Team page. Members can scan vouchers and stamp stamp cards; admins can also create offers and manage settings. There's no charge per team member.",
            },
            {
                question: "Can I manage more than one business?",
                answer:
                    "Yes. One account can run several businesses, and you switch between them in the dashboard. Each business has its own plan.",
            },
            {
                question: "Can someone set my business up for me?",
                answer:
                    "Yes. Whoever sets it up can hand it over from the Team page. You'll get an email, and when you accept you become the owner.",
            },
            {
                question: "How do I see whether it's working?",
                answer:
                    "Analytics shows the last 30 days against the 30 before: page and offer views, claims, vouchers used, QR scans, stamps and review clicks. On Growth, owners also get a monthly report by email.",
            },
        ],
    },
    {
        id: "pricing",
        title: "Money",
        description: "Plans, trials and cancelling.",
        questions: [
            {
                question: "How much does Promotello cost?",
                answer:
                    "Free costs nothing and includes your page, 1 live offer and 1 QR poster. Pro is £24 a month (or £240 a year) and Growth is £39 a month (or £390 a year). The first 50 businesses can get Pro for £19 a month, locked for life.",
            },
            {
                question: "How does the free trial work?",
                answer:
                    `Pro and Growth start with a free trial — ${freeFor(FOUNDING_TRIAL_DAYS)} for the first ${FOUNDING_MEMBER_LIMIT} on Pro, ${freeFor(TRIAL_DAYS)} otherwise — and starting one takes no card. Add one before it ends to carry on, or let it stop by itself. Each business gets one trial.`,
            },
            {
                question: "Are there fees per claim or per customer?",
                answer:
                    "No. You pay your plan and nothing else. You do cover the cost of whatever your offers give away.",
            },
            {
                question: "Can I switch plans or cancel?",
                answer:
                    "Yes, any time from your Billing page. If you cancel, you keep your plan until the end of the period you've paid for, then move to Free: your newest live offer stays up and the rest are paused, not deleted.",
            },
        ],
    },
];

// docs/restyle/mockups/26-faq.html.
//
// The questions and the answers are the page's own; the mockup's are
// drafts, and the four of its answers used here were checked against
// the code first. Its layout and its grouping are what changed.
export default function BusinessFaqPage() {
    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <section className="py-10 sm:py-14">
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        Questions
                    </span>

                    <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        Fair questions.{" "}
                        <span className="text-brand-accent">Straight answers.</span>
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        The things business owners ask before they sign up. If yours isn&apos;t here,
                        ask and a person will answer.
                    </p>

                    {/* The groups, as a row of jumps. Twenty-odd
                        questions is a long page, and this is the only
                        way to land on the one you came for. */}
                    <ul className="mt-8 flex flex-wrap gap-2">
                        {sections.map((section) => (
                            <li key={section.id}>
                                <Link
                                    href={`#${section.id}`}
                                    className="flex min-h-11 items-center rounded-full bg-[#24221F] px-4 text-sm font-semibold hover:bg-[#2f2d29]"
                                >
                                    {section.title}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>

                <div className="flex flex-col gap-12">
                    {sections.map((section) => (
                        <section
                            key={section.id}
                            id={section.id}
                            className="scroll-mt-24 rounded-[28px] bg-brand-paper p-6 text-brand-ink sm:p-9 lg:p-11"
                        >
                            <h2 className="font-heading text-4xl font-extrabold tracking-tight">
                                {section.title}
                            </h2>

                            <p className="mt-3 text-brand-ink">{section.description}</p>

                            <div className="mt-7 flex flex-col">
                                {section.questions.map((item) => (
                                    <details
                                        key={item.question}
                                        className="group border-t-2 border-brand-ink py-4"
                                    >
                                        <summary className="flex cursor-pointer items-start gap-3 font-heading text-xl font-extrabold leading-tight tracking-tight">
                                            <span
                                                aria-hidden="true"
                                                className="mt-0.5 flex size-6 shrink-0 items-center justify-center text-2xl font-extrabold leading-none text-brand-ink"
                                            >
                                                <span className="group-open:hidden">+</span>
                                                <span className="hidden group-open:inline">−</span>
                                            </span>
                                            {item.question}
                                        </summary>

                                        <p className="mt-2.5 max-w-3xl leading-7 text-brand-ink">
                                            {item.answer}
                                        </p>
                                    </details>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>

                {/* Two closings, as the mockup has them: the one
                    for somebody whose question was not here, then the
                    one for somebody who is convinced. Merging them
                    made the ask louder than the help. */}
                <section className="py-10 sm:py-14">
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
                        <div className="min-w-0 flex-[1_1_320px]">
                            <h2 className="font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                                Still stuck?
                            </h2>

                            <p className="mt-3 text-lg leading-8 text-[#D9D4C8]">
                                Ask us. You&apos;ll get a person, not a bot.
                            </p>
                        </div>

                        <Link
                            href="/contact"
                            className="flex min-h-14 items-center rounded-full border-2 border-brand-paper px-7 font-heading text-[17px] font-extrabold"
                        >
                            Get in touch
                        </Link>
                    </div>
                </section>

                <section className="pb-6">
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-[28px] bg-brand-accent p-7 text-brand-ink sm:p-10 lg:p-14">
                        <h2 className="min-w-0 flex-[1_1_320px] font-heading text-[clamp(34px,6vw,64px)] font-extrabold leading-[0.96] tracking-[-2px]">
                            Ready when you are.
                        </h2>

                        <Link
                            href="/business/register"
                            className="flex min-h-[60px] items-center rounded-full bg-brand-ink px-8 font-heading text-lg font-extrabold text-brand-accent"
                        >
                            Claim your free page
                        </Link>
                    </div>
                </section>
            </div>
        </main>
    );
}

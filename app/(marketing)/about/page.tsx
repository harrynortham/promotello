import Link from "next/link";

// docs/restyle/mockups/28-about.html.
//
// The founder's story is the page's own words, not the mockup's
// brackets. Where it asks for something we do not have -- a photo of
// Harry, and "say where next, if you want to" -- the element is left
// out rather than filled with a placeholder.

export const metadata = {
    title: { absolute: "About Promotello for Businesses" },
    description:
        "Promotello is a small company with one job: getting people through the doors of local businesses, and showing the owner it happened.",
};

function Section({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return <section className={`py-10 sm:py-14 ${className}`}>{children}</section>;
}

export default function AboutPage() {
    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <Section>
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        About
                    </span>

                    <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        Made for{" "}
                        <span className="text-brand-accent">the high street.</span>
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        Promotello is a small company with one job: getting people through the
                        doors of local businesses, and showing the owner it happened.
                    </p>
                </Section>

                <Section>
                    <div className="rounded-[28px] bg-brand-paper p-7 text-brand-ink sm:p-10 lg:p-14">
                        <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                            Why we&apos;re here.
                        </h2>

                        <div className="mt-6 flex max-w-2xl flex-col gap-5 text-[17px] leading-8 text-brand-ink/75">
                            <p>
                                Every high street has the same problem. A business does the hard part
                                — makes something worth coming back for — and then has to hope
                                somebody walks past at the right moment. The tools that promise to
                                fix it either cost more than a quiet week earns, or they count
                                clicks and call it marketing.
                            </p>

                            <p>
                                So Promotello does the unglamorous half: one page that holds your
                                offer, your hours and every link you have, a code in your window
                                that opens it, and a card that gives somebody a reason to come
                                back. Then it tells you how many of them actually walked in. Not
                                impressions. People, through the door.
                            </p>

                            <p>
                                It&apos;s free to be found, and it stays free. You pay when it is
                                bringing you regulars, and not before.
                            </p>
                        </div>

                        <p className="mt-7 font-heading font-extrabold">Harry, founder</p>
                    </div>
                </Section>

                <Section>
                    <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                        Three things we stand by.
                    </h2>

                    <ul className="mt-9 grid gap-5 sm:grid-cols-3">
                        {[
                            {
                                title: "Your page is yours",
                                body: "It reads as your place, with your colour, your words and your links. Our name is the small print at the bottom.",
                            },
                            {
                                title: "We count who walked in",
                                body: "Clicks are easy to count and easy to fake. We show you the customers who came through the door, and the ones who came back.",
                            },
                            {
                                title: "No kit, no app",
                                body: "If it needs a download or something plugged into your system, most businesses won't use it. A phone is all anyone needs.",
                            },
                        ].map((item) => (
                            <li key={item.title} className="rounded-[22px] bg-[#24221F] p-7">
                                <h3 className="font-heading text-2xl font-extrabold tracking-tight">
                                    {item.title}
                                </h3>

                                <p className="mt-3 leading-7 text-[#D9D4C8]">{item.body}</p>
                            </li>
                        ))}
                    </ul>
                </Section>

                <Section>
                    <div className="rounded-[28px] bg-brand-accent p-7 text-brand-ink sm:p-10 lg:p-14">
                        <p className="text-sm font-semibold uppercase tracking-[1.5px]">
                            Where we are
                        </p>

                        <h2 className="mt-3 max-w-3xl font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            Street by street. First stop, Gloucester Road.
                        </h2>

                        <p className="mt-5 max-w-2xl text-lg leading-8">
                            Promotello is open to every town in Great Britain, and we still work
                            one street at a time, so that every business on it gets our full
                            attention.
                        </p>
                    </div>
                </Section>

                <Section>
                    <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
                        <h2 className="min-w-0 flex-[1_1_340px] font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            Come and see what we built you.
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

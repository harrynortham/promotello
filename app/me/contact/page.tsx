import type { Metadata } from "next";
import { Suspense } from "react";

import { ContactForm } from "@/components/contact-form";
import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";
import { Skeleton } from "@/components/ui/skeleton";
import { company, companyDisclosure } from "@/lib/legal";
import { socialProfiles } from "@/lib/site";

// Contact, for the person holding the phone. /contact is the business
// one and stays as it is.
//
// The form has had a customer side since it was written -- its own
// placeholders, no "Business name" field, and "Keep exploring" when it
// sends -- and nothing had ever rendered it. This is that side, with
// the customer's header and footer around it, so somebody writing in
// about a stamp card is not handed Pricing and Features.
export const metadata: Metadata = {
    title: "Contact us",
    description:
        "A question about an offer, a stamp card or your account. Send us a message and a person reads it.",
    alternates: { canonical: "/me/contact" },
};

export default function CustomerContactPage() {
    const instagram = socialProfiles.find((profile) => profile.network === "instagram");

    return (
        <div className="flex min-h-dvh flex-col bg-brand-ink">
            <Suspense fallback={<div className="h-16 bg-brand-ink lg:h-[76px]" />}>
                <CustomerHeader />
            </Suspense>

            <main className="flex-1 bg-brand-ink text-brand-paper">
                <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                    <section className="py-10 sm:py-14">
                        <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                            Contact
                        </span>

                        <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                            Say hello.{" "}
                            <span className="text-brand-accent">A person reads it.</span>
                        </h1>

                        {/* The business page offers to take a page
                            down, which is not a thing a customer has.
                            Theirs are an offer, a card and the
                            account the two live in. */}
                        <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                            A question about an offer, a stamp card, or your account. Whatever it
                            is, this is the place.
                        </p>
                    </section>

                    <div className="flex flex-wrap items-start gap-x-10 gap-y-8">
                        <div className="min-w-0 flex-[3_1_380px] rounded-[28px] bg-brand-paper p-6 text-brand-ink sm:p-9 lg:p-11">
                            <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
                                <ContactForm audience="customer" />
                            </Suspense>
                        </div>

                        <dl className="flex min-w-0 flex-[2_1_260px] flex-col gap-5">
                            <div className="rounded-[22px] bg-[#24221F] p-6">
                                <dt className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-accent">
                                    Email
                                </dt>
                                <dd className="mt-2">
                                    <a
                                        href={`mailto:${company.supportEmail}`}
                                        className="font-heading text-xl font-extrabold tracking-tight underline underline-offset-4"
                                    >
                                        {company.supportEmail}
                                    </a>
                                </dd>
                            </div>

                            {instagram && (
                                <div className="rounded-[22px] bg-[#24221F] p-6">
                                    <dt className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-accent">
                                        Instagram
                                    </dt>
                                    <dd className="mt-2">
                                        <a
                                            href={instagram.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="font-heading text-xl font-extrabold tracking-tight underline underline-offset-4"
                                        >
                                            @promotello
                                        </a>
                                    </dd>
                                </div>
                            )}

                            <div className="rounded-[22px] bg-[#24221F] p-6">
                                <dt className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-accent">
                                    By post
                                </dt>
                                <dd className="mt-2 leading-7 text-[#D9D4C8]">
                                    {company.name}
                                    <br />
                                    {company.address}
                                </dd>
                            </div>

                            <p className="px-1 text-sm leading-6 text-brand-paper/55">
                                {companyDisclosure()}
                            </p>
                        </dl>
                    </div>
                </div>
            </main>

            <Suspense fallback={null}>
                <CustomerFooter variant="public" />
            </Suspense>
        </div>
    );
}

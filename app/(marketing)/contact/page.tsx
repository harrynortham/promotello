import { Suspense } from "react";

import { ContactForm } from "@/components/contact-form";
import { Skeleton } from "@/components/ui/skeleton";
import { company, companyDisclosure } from "@/lib/legal";
import { socialProfiles } from "@/lib/site";

// docs/restyle/mockups/29-contact.html.
//
// The form is untouched: its fields, its validation, its honeypot and
// where it sends are all as they were. Only what is around it changed.
//
// Two things the mockup asks for are not here.
//
// Its "What's it about?" radio group -- a question, help with my page,
// take my page down, something else -- is not in the form. The form
// has a free-text subject instead, and swapping one for the other
// changes what every message carries. Left for a decision.
//
// "[Your usual reply time]" has no answer in the code. Nothing
// measures it and nothing promises it today, so there is no line here
// saying one. The page says a person reads it, which is true.

export default function BusinessContactPage() {
    const instagram = socialProfiles.find((profile) => profile.network === "instagram");

    return (
        <main className="bg-brand-ink text-brand-paper">
            <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-6">
                <section className="py-10 sm:py-14">
                    <span className="inline-flex rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                        Contact
                    </span>

                    <h1 className="mt-6 max-w-3xl font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                        Say hello.{" "}
                        <span className="text-brand-accent">A person reads it.</span>
                    </h1>

                    <p className="mt-5 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
                        A question, a problem, or you&apos;d like the page we built you taken down.
                        Whatever it is, this is the place.
                    </p>
                </section>

                <div className="flex flex-wrap items-start gap-x-10 gap-y-8">
                    <div className="min-w-0 flex-[3_1_380px] rounded-[28px] bg-brand-paper p-6 text-brand-ink sm:p-9 lg:p-11">
                        <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
                            <ContactForm audience="business" />
                        </Suspense>
                    </div>

                    <dl className="flex min-w-0 flex-[2_1_260px] flex-col gap-5">
                        <div className="rounded-[22px] bg-[#24221F] p-6">
                            <dt className="text-sm font-semibold uppercase tracking-[1.5px] text-brand-accent">
                                Email
                            </dt>
                            <dd className="mt-2">
                                <a
                                    href={`mailto:${company.email}`}
                                    className="font-heading text-xl font-extrabold tracking-tight underline underline-offset-4"
                                >
                                    {company.email}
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
    );
}

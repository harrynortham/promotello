"use client";

import Image from "next/image";

import { WORDMARK_ON_CREAM } from "@/lib/brand";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { EmailCodeForm } from "@/components/email-code-form";
import { SocialSignIn } from "@/components/social-sign-in";
import { safeNextPath } from "@/lib/redirects";

export function SignupForm({ defaultEmail }: { defaultEmail?: string }) {
    const searchParams = useSearchParams();

    // Return to the page that sent them here, e.g. an offer to claim.
    const requestedNext = safeNextPath(searchParams.get("next"));
    const next = requestedNext ?? "/dashboard";

    // Someone part-way through claiming an offer who finds they already
    // have an account should still end up at the offer.
    const loginHref = requestedNext
        ? `/login?next=${encodeURIComponent(requestedNext)}`
        : "/login";

    return (
        <main className="min-h-dvh bg-brand-paper text-brand-ink">
            <div className="flex min-h-dvh flex-col">
                <section className="flex flex-1 flex-col px-6 py-7 sm:px-12 lg:px-16">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <Link
                            href="/"
                            aria-label="Promotello home"
                            className="inline-flex"
                        >
                            <Image
                                src={WORDMARK_ON_CREAM}
                                alt="Promotello"
                                width={180}
                                height={48}
                                priority
                            />
                        </Link>
                    </div>

                    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12 lg:py-20">
                        <h1 className="mt-6 font-heading text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                            Nice to meet you.
                        </h1>

                        <p className="mt-4 text-[17px] leading-7 text-brand-ink/70">
                            Create your Promotello account to claim offers and keep your
                            vouchers together.
                        </p>

                        <SocialSignIn next={next} />

                        <EmailCodeForm
                            mode="sign-up"
                            next={requestedNext ?? undefined}
                            idPrefix="signup"
                            // Asked here, where somebody is already
                            // filling a form in, rather than caught
                            // later on the dashboard. A business is
                            // asked the same way on /business/register
                            // and always was; the customer side was the
                            // half that never got round to it, and the
                            // prompt that stood in for it is gone.
                            collectName
                            // Prefilled from team invitations (?email=),
                            // or by the page itself, which is how a guest
                            // card's address gets here without travelling
                            // in the URL.
                            defaultEmail={defaultEmail || (searchParams.get("email") ?? "")}
                            otherWayHref={loginHref}
                        />

                        <div className="mt-8">
                            <p className="text-center text-sm leading-7 text-muted-foreground">
                                Already have an account?{" "}
                                <Link
                                    href={loginHref}
                                    className="font-semibold text-brand-ink underline underline-offset-4"
                                >
                                    Sign in
                                </Link>
                            </p>
                        </div>

                        <p className="mt-6 border-t pt-6 text-xs leading-6 text-muted-foreground">
                            By creating an account, you agree to our{" "}
                            <Link
                                href="/legal/terms"
                                className="text-brand-ink underline underline-offset-4"
                            >
                                Terms of Service
                            </Link>
                            . Read our{" "}
                            <Link
                                href="/legal/privacy"
                                className="text-brand-ink underline underline-offset-4"
                            >
                                Privacy Policy
                            </Link>{" "}
                            to understand how we handle your information.
                        </p>
                    </div>
                </section>

            </div>
        </main>
    );
}

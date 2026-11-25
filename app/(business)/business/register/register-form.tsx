"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
    FiArrowRight,
    FiCheck,
    FiGift,
    FiMapPin,
} from "react-icons/fi";

import { Skeleton } from "@/components/ui/skeleton";
import { safeNextPath } from "@/lib/redirects";
import { EmailCodeForm } from "@/components/email-code-form";
import { SocialSignIn } from "@/components/social-sign-in";
import { BusinessPagePreview } from "@/components/business-page-preview";

const benefits = [
    "Create offers on your terms",
    "Choose your claim limits and expiry dates",
    "Manage customer codes with your team",
];

// The page we built for them, looked up from the token in ?next= by the
// server component in page.tsx. Nothing here comes from the query string:
// a name in the URL would let anybody put any business on our sign-up
// page, and would drift from the record the moment either changed.
export type ClaimPreview = {
    business_name: string;
    category: string | null;
    description: string | null;
    logo_url: string | null;
    cover_image_url: string | null;
    area: string | null;
    city: string | null;
    sample_offer: string | null;
};

export function BusinessRegisterForm({ preview = null }: { preview?: ClaimPreview | null }) {
    // Claiming a preview sends people here with ?next= pointing back at it,
    // so they land on their own business rather than in onboarding.
    const requestedNext = safeNextPath(useSearchParams().get("next"));
    const next = requestedNext ?? "/business/setup/new";

    // Somebody who got here by pressing "Claim" has just been shown their
    // own page, with their offer on it. "We'll help you add your business
    // and prepare your first offer" describes work we have already done
    // for them, and reads as though the page they just looked at counted
    // for nothing (docs/LAUNCH-FUNNEL.md). The page they came from is not
    // named here: the business behind the token is not ours to read
    // without counting another view of it.
    const claiming = requestedNext?.startsWith("/business/preview/") ?? false;

    const signInHref = requestedNext
        ? `/login?next=${encodeURIComponent(requestedNext)}`
        : "/login?next=/business/dashboard";

    return (
        <main className="min-h-dvh bg-background text-foreground">
            <div className="grid min-h-dvh lg:grid-cols-[3fr_2fr]">
                {/* Form: 60% on desktop */}
                <section className="flex flex-col px-6 py-7 sm:px-12 lg:px-16">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <Link
                            href="/business"
                            aria-label="Promotello for business home"
                            className="inline-flex"
                        >
                            <Image
                                src="/brand/promotello-horizontal-primary.svg"
                                alt="Promotello"
                                width={180}
                                height={48}
                                priority
                            />
                        </Link>
                    </div>

                    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-12 lg:py-16">
                        <>
                                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                                    Promotello for business
                                </p>

                                {/* Their name, not "your page". This is the
                                    first screen after they decide to claim,
                                    and a business that has just been told
                                    the page is theirs should see which one.

                                    text-nowrap only where the words are
                                    ours and known to be short: a business
                                    name can be long, and a heading that
                                    cannot wrap runs off the side of a
                                    phone. */}
                                <h1
                                    className={`mt-4 text-3xl font-semibold tracking-tight sm:text-4xl ${
                                        preview ? "text-balance" : "text-nowrap"
                                    }`}
                                >
                                    {preview
                                        ? `${preview.business_name}, claim your page.`
                                        : claiming
                                            ? "Claim your page."
                                            : "Win your next customer."}
                                </h1>

                                <p className="mt-4 leading-7 text-muted-foreground">
                                    {/* The offer in their own words, where we
                                        have it. "The offer from your email"
                                        asks them to remember; quoting it
                                        shows them we did.

                                        No second promise about going live:
                                        this screen cannot see whether the
                                        page is complete, and the preview
                                        they came from has already told them,
                                        in the words that are true of theirs
                                        (20270128090000). */}
                                    {preview?.sample_offer
                                        ? `Your page is built, with “${preview.sample_offer}” on it. Make a login and it's yours.`
                                        : claiming
                                            ? "Your page is already built, with the offer from your email on it. Make a login and it's yours."
                                            : "Create your personal login first. Then we’ll help you add your business and prepare your first offer."}
                                </p>

                                <SocialSignIn next={next} />

                                <EmailCodeForm
                                    mode="sign-up"
                                    next={next}
                                    idPrefix="register"
                                    collectName
                                    submitLabel="Create your account"
                                    otherWayHref={signInHref}
                                />

                                <div className="mt-7 text-center">
                                    <p className="text-sm text-muted-foreground">
                                        Already use Promotello?{" "}
                                        <Link
                                            href={signInHref}
                                            className="font-medium text-foreground underline underline-offset-4"
                                        >
                                            Sign in with your existing account
                                        </Link>
                                    </p>
                                </div>

                                <p className="mt-6 border-t pt-6 text-xs leading-6 text-muted-foreground">
                                    By creating an account, you agree to
                                    our{" "}
                                    <Link
                                        href="/legal/terms"
                                        className="text-foreground underline underline-offset-4"
                                    >
                                        Terms of Service
                                    </Link>
                                    . Read our{" "}
                                    <Link
                                        href="/legal/privacy"
                                        className="text-foreground underline underline-offset-4"
                                    >
                                        Privacy Policy
                                    </Link>{" "}
                                    to understand how we handle your
                                    information. A few trades we can&apos;t
                                    list, and some we list once we&apos;ve seen
                                    a licence:{" "}
                                    <Link
                                        href="/legal/restricted-businesses"
                                        className="text-foreground underline underline-offset-4"
                                    >
                                        restricted businesses
                                    </Link>
                                    .
                                </p>
                        </>
                    </div>
                </section>

                {/* Marketing visual: 40% on desktop */}
                <aside className="relative hidden overflow-hidden bg-brand-ink text-white lg:flex lg:items-center">
                    {preview ? (
                        /* The page we built, in the panel they are
                           looking at while they type. Somebody who
                           pressed Claim was two screens ago looking
                           at exactly this; a sign-up form that then
                           shows a stock illustration asks them to
                           take on trust what they could just be
                           shown. The same component as the preview
                           page and the setup shell, so it really is
                           the same page. */
                        <div className="relative w-full px-10 py-16 xl:px-14">
                            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C8F53C]">
                                Claiming {preview.business_name}
                            </p>

                            <p className="mt-4 text-lg leading-8 text-white/70">
                                {preview.category && preview.city
                                    ? `Your page is built and waiting, in the ${preview.city} directory under ${preview.category}.`
                                    : "Your page is built and waiting."}
                            </p>

                            <div className="mt-8">
                                {/* The same page they were just looking
                                    at. They arrived here by pressing
                                    Claim on the preview, so a different
                                    drawing of the same page on the next
                                    screen reads as a different page. */}
                                <BusinessPagePreview
                                    follow
                                    offers={1}
                                    page={{
                                        name: preview.business_name,
                                        category: preview.category,
                                        area: preview.area,
                                        city: preview.city,
                                        description: preview.description,
                                        logoUrl: preview.logo_url,
                                        coverImageUrl: preview.cover_image_url,
                                    }}
                                />
                            </div>

                            <p className="mt-6 text-sm leading-7 text-white/65">
                                It is yours the moment you make a login,
                                and yours to change after.
                            </p>
                        </div>
                    ) : (
                        <>
                        {/*
                            Future image placement:
                            Add a full-height marketing photo here with
                            absolute positioning, then retain a dark overlay
                            behind the text for readability.
                        */}

                        <div
                            aria-hidden="true"
                            className="absolute -right-32 -top-24 size-[30rem] rounded-full bg-brand-accent/20 blur-3xl"
                        />

                        <div
                            aria-hidden="true"
                            className="absolute -bottom-24 -left-28 size-96 rounded-full border-[48px] border-white/5"
                        />

                        <div className="relative w-full px-10 py-16 xl:px-14">
                            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-medium text-white/80">
                                <FiMapPin
                                    aria-hidden="true"
                                    className="text-[#C8F53C]"
                                />
                                Built around local discovery
                            </span>

                            <p className="mt-7 text-lg leading-8 text-white/70">
                                Give people a reason to discover your business,
                                try something new, and walk through your door.
                            </p>

                            <div className="relative my-10 rounded-3xl border border-white/15 bg-white/5 p-6">
                                <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-accent text-brand-ink">
                                    <FiGift
                                        aria-hidden="true"
                                        className="size-6"
                                    />
                                </span>

                                <p className="mt-5 text-2xl font-semibold leading-tight">
                                    One good offer.
                                    <br />
                                    A new introduction.
                                </p>

                                <p className="mt-3 text-sm leading-7 text-white/65">
                                    From discovering your offer to enjoying
                                    it in person.
                                </p>

                                <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-white/80">
                                    <span className="rounded-full bg-white/10 px-3 py-2">
                                        Discover
                                    </span>
                                    <FiArrowRight aria-hidden="true" />
                                    <span className="rounded-full bg-white/10 px-3 py-2">
                                        Claim
                                    </span>
                                    <FiArrowRight aria-hidden="true" />
                                    <span className="rounded-full bg-white/10 px-3 py-2">
                                        Visit
                                    </span>
                                </div>
                            </div>

                            <ul className="space-y-4">
                                {benefits.map((benefit) => (
                                    <li
                                        key={benefit}
                                        className="flex items-start gap-3 text-sm leading-6 text-white/80"
                                    >
                                        <FiCheck
                                            aria-hidden="true"
                                            className="mt-1 size-4 shrink-0 text-[#C8F53C]"
                                        />
                                        {benefit}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        </>
                    )}
                </aside>
            </div>
        </main>
    );
}

export function RegisterLoading() {
    return (
        <main className="min-h-dvh bg-background">
            <div className="grid min-h-dvh lg:grid-cols-[3fr_2fr]">
                <div className="flex items-center justify-center px-6 py-12">
                    <div
                        role="status"
                        aria-label="Loading sign up"
                        className="w-full max-w-md space-y-5"
                    >
                        <Skeleton className="size-12 rounded-2xl" />
                        <Skeleton className="w-3/4" />
                        <Skeleton className="h-6 w-full" />
                        <Skeleton className="w-full" />
                    </div>
                </div>
            </div>
        </main>
    );
}

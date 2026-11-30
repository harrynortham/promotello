import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
    CURRENT_SUBSCRIPTION_STATUSES,
    FOUNDING_MEMBER_LIMIT,
    planKeyForPriceId,
    plans,
    tierForPlan,
    type PlanKey,
} from "@/lib/billing";
import { foundingPlacesLeft } from "@/lib/founding-places";
import { freeIncludes, planAdds } from "@/lib/plan-features";
import { PlanPicker, type PlanCard } from "./plan-picker";
import { PlanComparison } from "@/components/plan-comparison";
import { createClient } from "@/utils/supabase/server";
import { BillingHelp } from "./help";
import { DarkPageLoading } from "@/components/dashboard-skeletons";
import { HelpAndLegalLinks } from "@/components/site/footers";
import { daysAgo } from "@/lib/dates";
import { billingFromStripe, cardLine, expiryLine } from "@/lib/billing-from-stripe";
import { actionLabel, headlineFor, type Standing } from "@/lib/billing-state";
import { WaitingForStripe } from "./waiting-for-stripe";
import { openBillingPortal } from "./actions";
import { SubmitButton } from "@/components/submit-button";

type PageProps = {
    params: Promise<{
        businessId: string;
    }>;
    searchParams: Promise<{
        checkout?: string;
        error?: string;
        changed?: string;
    }>;
};

type Subscription = {
    status: string;
    price_id: string | null;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
    tier: string | null;
    trial_end: string | null;
    has_payment_method: boolean | null;
};

const errorMessages: Record<string, string> = {
    invalid_plan: "That plan isn't available. Please choose another.",
    already_subscribed:
        "This business already has a subscription. Manage it below.",
    founding_full:
        "All founding member places have now been taken. Pro is still available.",
    no_customer: "There's no billing account for this business yet.",
    no_subscription: "There's no subscription to change. Choose a plan below.",
};


function formatDate(value: string | null) {
    return value
        ? new Date(value).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
          })
        : null;
}

async function BillingContent({ params, searchParams }: PageProps) {
    await connection();

    const { businessId } = await params;
    const { checkout, error, changed } = await searchParams;
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const { data: membership } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership || !["owner", "admin"].includes(membership.role)) {
        redirect(`/business/${businessId}`);
    }

    const [{ data: subscriptions }, { data: customer }] = await Promise.all([
        supabase
            .from("subscriptions")
            .select(
                "status, price_id, tier, current_period_end, cancel_at_period_end, trial_end, has_payment_method",
            )
            .eq("business_id", businessId)
            .order("created_at", { ascending: false }),
        supabase
            .from("billing_customers")
            .select("stripe_customer_id")
            .eq("business_id", businessId)
            .maybeSingle(),
    ]);

    const current = (subscriptions as Subscription[] | null)?.find((item) =>
        CURRENT_SUBSCRIPTION_STATUSES.includes(item.status),
    );

    const trialEligible = !subscriptions?.length;
    const customerId = customer?.stripe_customer_id ?? null;

    const planKey = current ? await planKeyForPriceId(current.price_id) : null;

    // The card and the receipts are Stripe's, read per request and
    // never stored (lib/billing-from-stripe.ts). Raced against a
    // clock, so a slow Stripe cannot hold up the plan.
    const fromStripe = await billingFromStripe(customerId);

    const standing: Standing | null = current
        ? {
              status: current.status,
              planKey,
              tier: current.tier,
              cancelAtPeriodEnd: current.cancel_at_period_end,
              hasPaymentMethod: current.has_payment_method,
              trialEnd: formatDate(current.trial_end),
              periodEnd: formatDate(current.current_period_end),
              founding: planKey === "pro_founding_monthly",
          }
        : null;

    const { count: sentThisMonth } = await supabase
        .from("offer_redemptions")
        .select("id, offers!inner ( business_id )", { count: "exact", head: true })
        .eq("offers.business_id", businessId)
        .gte("redeemed_at", daysAgo(30));

    // The same count the preview page and the outreach email use, so
    // a business cannot read "49 left" on one screen and "50" here.
    const foundingLeft = await foundingPlacesLeft();
    const proMonthly: PlanKey =
        foundingLeft === null || foundingLeft > 0 ? "pro_founding_monthly" : "pro_monthly";

    const planCards: PlanCard[] = [
        { tier: "free", monthly: null, yearly: null, includes: freeIncludes() },
        { tier: "pro", monthly: proMonthly, yearly: "pro_yearly", includes: planAdds("pro") },
        {
            tier: "growth",
            monthly: "growth_monthly",
            yearly: "growth_yearly",
            includes: planAdds("growth"),
        },
    ];

    const headline = headlineFor(standing);
    const action = actionLabel(headline.action);

    return (
        <div>
            <h1 className="font-heading text-[clamp(30px,4vw,40px)] font-extrabold leading-[1] tracking-[-1.2px]">
                Billing
            </h1>
            <p className="mt-3 max-w-2xl text-[#D9D4C8]">
                What you&apos;re on, what it costs and how to change it.
            </p>

            {/* The one state that shouts. A failed payment is the only
                thing on this page with a clock on it. */}
            {headline.pastDue && (
                <section className="mt-6 rounded-[24px] border border-[#FF8F7A]/40 bg-[#FF8F7A]/10 p-5 sm:p-6">
                    <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">
                        Your last payment failed
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D9D4C8]">
                        {headline.detail}
                    </p>

                    <form action={openBillingPortal} className="mt-4">
                        <input type="hidden" name="businessId" value={businessId} />
                        <input type="hidden" name="flow" value="payment_method" />
                        <SubmitButton pendingLabel="Opening…">Update your card</SubmitButton>
                    </form>
                </section>
            )}

            {error && errorMessages[error] && (
                <Alert variant="destructive" className="mt-8">
                    <AlertTitle>Something went wrong</AlertTitle>
                    <AlertDescription>{errorMessages[error]}</AlertDescription>
                </Alert>
            )}

            {checkout === "success" && !current && <WaitingForStripe />}

            {changed && (
                <Alert className="mt-8 border-emerald-200 bg-emerald-50 text-emerald-900">
                    <AlertTitle>Plan changed</AlertTitle>
                    <AlertDescription>
                        You&apos;re moving to {plans[changed as PlanKey]?.name ?? "your new plan"}. Stripe
                        adjusts your next invoice for the difference. It can take a few seconds to show here.
                    </AlertDescription>
                </Alert>
            )}

            {checkout === "cancelled" && (
                <Alert className="mt-8">
                    <AlertTitle>Checkout cancelled</AlertTitle>
                    <AlertDescription>
                        You haven&apos;t been charged. Choose a plan whenever you&apos;re ready.
                    </AlertDescription>
                </Alert>
            )}

            <div className="mt-8 flex flex-wrap items-start gap-6">
                <div className="flex min-w-0 flex-[3_1_460px] flex-col gap-6">
                    {/* 1. */}
                    <section className="rounded-[24px] bg-brand-paper p-6 text-brand-ink sm:p-7">
                        {headline.foundingPill && (
                            <span className="inline-flex rounded-full bg-brand-accent px-3 py-1 text-xs font-semibold uppercase tracking-[1px] text-brand-on-accent">
                                Founding member
                            </span>
                        )}

                        <h2 className="mt-3 font-heading text-[26px] font-extrabold leading-[1.05] tracking-[-0.8px]">
                            {headline.title}
                        </h2>

                        {headline.detail && !headline.pastDue && (
                            <p className="mt-2 max-w-xl text-sm leading-6 text-[#4F4A42]">
                                {headline.detail}
                            </p>
                        )}

                        {action && !headline.pastDue && (
                            <div className="mt-5">
                                {headline.action === "see_pro" ? (
                                    <Link
                                        href="#plans"
                                        className="inline-flex min-h-11 items-center rounded-full bg-brand-accent px-4 text-sm font-semibold text-brand-on-accent"
                                    >
                                        {action}
                                    </Link>
                                ) : (
                                    <form action={openBillingPortal}>
                                        <input type="hidden" name="businessId" value={businessId} />
                                        <input type="hidden" name="flow" value="payment_method" />
                                        <SubmitButton pendingLabel="Opening…">{action}</SubmitButton>
                                    </form>
                                )}
                            </div>
                        )}
                    </section>

                    {/* 2. */}
                    <section id="plans" className="scroll-mt-24">
                        <h2 className="font-heading text-xl font-extrabold tracking-[-0.4px]">Plans</h2>

                        <div className="mt-4">
                            <PlanPicker
                                businessId={businessId}
                                cards={planCards}
                                currentPlan={current?.cancel_at_period_end ? null : planKey}
                                currentTier={
                                    !current || current.cancel_at_period_end
                                        ? "free"
                                        : planKey
                                          ? tierForPlan(planKey)
                                          : current.tier === "growth"
                                            ? "growth"
                                            : "pro"
                                }
                                trialEligible={trialEligible}
                                foundingLeft={foundingLeft}
                                foundingLimit={FOUNDING_MEMBER_LIMIT}
                            />
                        </div>

                        {planKey && <ComparePlans current={tierForPlan(planKey)} />}
                    </section>

                    {/* 3. */}
                    <section className="rounded-[24px] bg-[#24221F] p-6 sm:p-7">
                        <h2 className="font-heading text-xl font-extrabold tracking-[-0.4px]">
                            How you pay
                        </h2>

                        {fromStripe.unavailable ? (
                            <p className="mt-2 text-sm leading-6 text-[#A8A39A]">
                                We couldn&apos;t reach Stripe just now, so your card isn&apos;t shown
                                here. It is safe, and you can see it on Stripe.
                            </p>
                        ) : fromStripe.card ? (
                            <>
                                <p className="mt-2 text-[15px]">{cardLine(fromStripe.card)}</p>
                                <p className="mt-1 text-sm text-[#A8A39A]">
                                    {expiryLine(fromStripe.card)}
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="mt-2 text-[15px]">No card yet</p>
                                {standing?.status === "trialing" && (
                                    <p className="mt-1 text-sm text-[#A8A39A]">
                                        Nothing is charged while your trial runs.
                                    </p>
                                )}
                            </>
                        )}

                        {customerId && (
                            <form action={openBillingPortal} className="mt-5">
                                <input type="hidden" name="businessId" value={businessId} />
                                <input type="hidden" name="flow" value="payment_method" />
                                <SubmitButton
                                    variant="outline"
                                    pendingLabel="Opening…"
                                    className="border-brand-paper/25 bg-transparent text-brand-paper hover:bg-brand-paper/10 hover:text-brand-paper"
                                >
                                    {fromStripe.card ? "Update your card" : "Add a card"}
                                </SubmitButton>
                            </form>
                        )}
                    </section>

                    {/* 4. */}
                    <section className="rounded-[24px] bg-[#24221F] p-6 sm:p-7">
                        <h2 className="font-heading text-xl font-extrabold tracking-[-0.4px]">Receipts</h2>

                        {fromStripe.unavailable ? (
                            <p className="mt-2 text-sm leading-6 text-[#A8A39A]">
                                We couldn&apos;t reach Stripe just now. Your receipts are all on
                                Stripe, and the button below opens them.
                            </p>
                        ) : fromStripe.receipts.length === 0 ? (
                            <>
                                <p className="mt-2 text-[15px]">Nothing yet</p>
                                <p className="mt-1 text-sm text-[#A8A39A]">
                                    Receipts appear here after your first payment.
                                </p>
                            </>
                        ) : (
                            <ul className="mt-3 flex flex-col">
                                {fromStripe.receipts.map((receipt, index) => (
                                    <li
                                        key={receipt.id}
                                        className={`flex flex-wrap items-center justify-between gap-3 py-3 ${
                                            index > 0 ? "border-t border-brand-paper/10" : ""
                                        }`}
                                    >
                                        <span className="min-w-0">
                                            <span className="block text-[15px]">{receipt.date}</span>
                                            <span className="block truncate text-sm text-[#A8A39A]">
                                                {receipt.description}
                                            </span>
                                        </span>

                                        <span className="flex shrink-0 items-center gap-4">
                                            <span className="text-[15px]">{receipt.amount}</span>
                                            {receipt.pdf && (
                                                <a
                                                    href={receipt.pdf}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-sm underline underline-offset-4"
                                                >
                                                    Receipt
                                                </a>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}

                        {customerId && (
                            <form action={openBillingPortal} className="mt-5">
                                <input type="hidden" name="businessId" value={businessId} />
                                <SubmitButton
                                    variant="outline"
                                    pendingLabel="Opening…"
                                    className="border-brand-paper/25 bg-transparent text-brand-paper hover:bg-brand-paper/10 hover:text-brand-paper"
                                >
                                    See all receipts
                                </SubmitButton>
                            </form>
                        )}
                    </section>

                    {/* 5. */}
                    {/* Shown while it is ending too, worded for
                        that: somebody who has already pressed cancel
                        still wants to know what stops, and the page
                        behind this link is the only place that says
                        so. */}
                    {current && (
                        <section className="rounded-[24px] bg-[#24221F] p-6 sm:p-7">
                            <h2 className="font-heading text-xl font-extrabold tracking-[-0.4px]">Leaving</h2>
                            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D9D4C8]">
                                You keep your page, your handle and one live offer on Free, and
                                nothing you have made is deleted. What stops is everything the
                                plan adds.
                            </p>

                            {/* A plain link, styled like a button.
                                Button renders an anchor with
                                role="button" when it is not a native
                                button, which tells a screen reader
                                this presses something when it goes
                                somewhere -- and makes it invisible to
                                anything looking for a link. */}
                            <Link
                                href={`/business/${businessId}/billing/cancel`}
                                className="mt-5 inline-flex min-h-11 items-center rounded-full border border-brand-paper/25 px-4 text-sm font-medium text-brand-paper hover:bg-brand-paper/10"
                            >
                                {current.cancel_at_period_end
                                    ? "See what stops when it ends"
                                    : "Cancel my plan"}
                            </Link>
                        </section>
                    )}

                    <div className="lg:hidden">
                        <HelpAndLegalLinks />
                    </div>
                </div>

                {/* 6. */}
                <aside className="flex min-w-0 flex-[1_1_260px] flex-col gap-4">
                    {(sentThisMonth ?? 0) > 0 && planKey && (
                        <section className="rounded-[24px] bg-[#24221F] p-6">
                            <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">
                                Is it paying for itself?
                            </h2>
                            <p className="mt-2 text-sm leading-6 text-[#D9D4C8]">
                                This month Promotello sent {sentThisMonth}{" "}
                                {sentThisMonth === 1 ? "person" : "people"} through your door.{" "}
                                {plans[planKey].name.replace(" · founding member", "")} costs{" "}
                                {plans[planKey].price} a {plans[planKey].interval}.
                            </p>

                            <Link
                                href={`/business/${businessId}/analytics`}
                                className="mt-4 inline-flex text-sm underline underline-offset-4"
                            >
                                See the numbers
                            </Link>
                        </section>
                    )}

                    <section className="rounded-[24px] bg-[#24221F] p-6">
                        <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">
                            Questions about a payment?
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-[#D9D4C8]">
                            Email us and a person will answer.
                        </p>

                        <div className="mt-4 flex flex-col gap-2 text-sm">
                            <Link href="/contact" className="underline underline-offset-4">
                                Get in touch
                            </Link>
                            <Link href="/legal/refunds" className="underline underline-offset-4">
                                Refunds and cancellation
                            </Link>
                        </div>
                    </section>

                    <div className="hidden lg:block">
                        <BillingHelp />
                    </div>
                </aside>
            </div>

            <div className="mt-10 hidden lg:block">
                <HelpAndLegalLinks />
            </div>
        </div>
    );
}


function ComparePlans({ current }: { current: "free" | "pro" | "growth" }) {
    return (
        <section className="mt-12">
            <h2 className="text-xl font-semibold">Compare plans</h2>
            <p className="mt-2 text-sm text-brand-ink/65">Everything each plan includes, side by side.</p>
            <div className="mt-5 overflow-x-auto rounded-xl border border-brand-ink/10 bg-white">
                <PlanComparison highlight={current === "growth" ? "growth" : "pro"} current={current} />
            </div>
        </section>
    );
}


export default function BillingPage({ params, searchParams }: PageProps) {
    return (
        <Suspense fallback={<DarkPageLoading wide cards={4} side={2} />}>
            <BillingContent params={params} searchParams={searchParams} />
        </Suspense>
    );
}

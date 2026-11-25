import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { FiCheck } from "react-icons/fi";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
    CURRENT_SUBSCRIPTION_STATUSES,
    FOUNDING_MEMBER_LIMIT,
    FOUNDING_TRIAL_DAYS,
    FREE_LIVE_OFFER_LIMIT,
    TRIAL_DAYS,
    freeFor,
    planKeyForPriceId,
    plans,
    tierForPlan,
    trialDays,
    type PlanKey,
} from "@/lib/billing";
import { foundingPlacesLeft } from "@/lib/founding-places";
import { planAdds } from "@/lib/plan-features";
import { PlanComparison } from "@/components/plan-comparison";
import { company } from "@/lib/legal";
import { createClient } from "@/utils/supabase/server";
import { BillingHelp } from "./help";
import { WaitingForStripe } from "./waiting-for-stripe";
import { changePlan, openBillingPortal, startCheckout } from "./actions";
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

const statusLabels: Record<string, string> = {
    trialing: "Free trial",
    active: "Active",
    past_due: "Payment overdue",
    unpaid: "Unpaid",
    paused: "Paused",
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

function LoadingState() {
    return (
        <div>
            <div>
                <Skeleton className="h-5 w-40 rounded-lg" />
                <Skeleton className="mt-3 h-12 w-64 rounded-lg" />
                <Skeleton className="mt-3 h-5 w-96 max-w-full rounded-lg" />
                <Skeleton className="mt-10 h-64 w-full rounded-xl" />
            </div>
        </div>
    );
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

    const [{ data: subscriptions }, { data: customer }, { data: business }] = await Promise.all([
        supabase
            .from("subscriptions")
            .select(
                "status, price_id, current_period_end, cancel_at_period_end, trial_end, has_payment_method",
            )
            .eq("business_id", businessId)
            .order("created_at", { ascending: false }),
        supabase
            .from("billing_customers")
            .select("stripe_customer_id")
            .eq("business_id", businessId)
            .maybeSingle(),
            supabase
            .from("businesses")
            .select("approval_status")
            .eq("id", businessId)
            .maybeSingle(),
    ]);

    const current = (subscriptions as Subscription[] | null)?.find((item) =>
        CURRENT_SUBSCRIPTION_STATUSES.includes(item.status),
    );
    const trialEligible = !subscriptions?.length;

    return (
        <div className="text-brand-ink">
            <div>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-accent-text">
                            Business settings
                        </p>

                        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
                            Billing
                        </h1>

                        <p className="mt-3 max-w-2xl text-brand-ink/65">
                            What you&apos;re on, what it costs, and what the next plan up
                            would add. Change it whenever you like &mdash; it takes effect
                            the same day, and nothing you have already made goes anywhere.
                        </p>
                    </div>

                    <div className="shrink-0">
                        <BillingHelp />
                    </div>
                </div>

                {error && errorMessages[error] && (
                    <Alert variant="destructive" className="mt-8">
                        <AlertTitle>Something went wrong</AlertTitle>
                        <AlertDescription>{errorMessages[error]}</AlertDescription>
                    </Alert>
                )}

                {/* Asks again until the webhook lands, rather than
                    telling them to refresh it themselves. */}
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
                            You haven&apos;t been charged. Choose a plan whenever
                            you&apos;re ready.
                        </AlertDescription>
                    </Alert>
                )}

                {current ? (
                    <CurrentPlan
                        businessId={businessId}
                        subscription={current}
                    />
                ) : (
                    <PlanOptions
                        businessId={businessId}
                        trialEligible={trialEligible}
                        isLive={business?.approval_status === "approved"}
                    />
                )}

                {!current && customer && (
                    <form action={openBillingPortal} className="mt-6">
                        <input type="hidden" name="businessId" value={businessId} />
                        <SubmitButton size="lg" variant="outline" pendingLabel="Opening…">
                            View past invoices
                        </SubmitButton>
                    </form>
                )}
            </div>
        </div>
    );
}

async function CurrentPlan({
    businessId,
    subscription,
}: {
    businessId: string;
    subscription: Subscription;
}) {
    const planKey = await planKeyForPriceId(subscription.price_id);
    const plan = planKey ? plans[planKey] : null;
    const periodEnd = formatDate(subscription.current_period_end);
    const trialEnd = formatDate(subscription.trial_end);
    const needsCard = subscription.status === "trialing" && subscription.has_payment_method === false;

    let detail: string | null = null;

    if (subscription.cancel_at_period_end && periodEnd) {
        detail = `Cancels on ${periodEnd}. You keep everything until then.`;
    } else if (subscription.status === "trialing" && trialEnd) {
        // A trial can now be started without a card, and then nothing is
        // charged on that date — the plan stops instead. Saying a payment
        // will be taken tells that business the one thing it has to do is
        // already done, and the trial-ending email says the opposite.
        detail = needsCard
            ? `Your free trial ends on ${trialEnd}. There's no card on this yet, so Pro stops that day unless you add one — nothing is charged either way.`
            : `Your free trial ends on ${trialEnd}, when your first payment is taken.`;
    } else if (subscription.status === "active" && periodEnd) {
        detail = `Renews on ${periodEnd}.`;
    } else if (["past_due", "unpaid"].includes(subscription.status)) {
        detail = "Your last payment failed. Update your card to keep your plan.";
    }

    return (
        <>
        <Card className="mt-10 border-brand-ink/10">
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle>{plan?.name ?? "Current plan"}</CardTitle>
                    <Badge variant="outline">
                        {statusLabels[subscription.status] ?? subscription.status}
                    </Badge>
                </div>
            </CardHeader>

            <CardContent className="space-y-6">
                {plan && (
                    <p className="text-3xl font-semibold">
                        {plan.price}
                        <span className="text-base font-normal text-brand-ink/70">
                            {" "}
                            / {plan.interval}
                        </span>
                    </p>
                )}

                {detail && <p className="text-brand-ink/70">{detail}</p>}

                {!subscription.cancel_at_period_end && (
                    <ChangePlan businessId={businessId} currentPlan={planKey} />
                )}

                {/* The trial-ending email's button says "Add a card and
                    keep it" and lands here. Without this it landed on
                    "Manage billing", described as updating a card that
                    does not exist. */}
                {needsCard && (
                    <form action={openBillingPortal}>
                        <input type="hidden" name="businessId" value={businessId} />
                        <input type="hidden" name="flow" value="payment_method" />
                        <SubmitButton
                            size="lg"
                            pendingLabel="Opening…"
                            className="bg-brand-accent text-brand-on-accent hover:bg-brand-accent/90"
                        >
                            Add a card to keep Pro
                        </SubmitButton>
                    </form>
                )}

                <form action={openBillingPortal}>
                    <input type="hidden" name="businessId" value={businessId} />
                    <SubmitButton
                        size="lg"
                        pendingLabel="Opening…"
                        variant={needsCard ? "outline" : undefined}
                        className={
                            needsCard ? undefined : "bg-brand-accent text-brand-on-accent hover:bg-brand-accent/90"
                        }
                    >
                        Manage billing
                    </SubmitButton>
                </form>

                <p className="text-sm text-brand-ink/70">
                    {needsCard ? "Add a card" : "Update your card"}, download invoices or cancel in the
                    secure Stripe billing portal. Questions about a payment?
                    Email{" "}
                    <a href={`mailto:${company.supportEmail}`} className="underline underline-offset-4">
                        {company.supportEmail}
                    </a>
                    , or read our{" "}
                    <Link href="/legal/refunds" className="underline underline-offset-4">
                        refund and cancellation policy
                    </Link>
                    .
                </p>

                {/* Quiet, and before the portal rather than after it:
                    the portal is also where people update a card, so
                    this is the only place we can say what cancelling
                    costs while it still makes a difference. */}
                <p className="text-sm">
                    <Link
                        href={`/business/${businessId}/billing/cancel`}
                        className="font-medium text-brand-ink/70 underline underline-offset-4 hover:text-brand-accent-text"
                    >
                        {subscription.cancel_at_period_end
                            ? "See what stops when it ends"
                            : "Thinking of cancelling?"}
                    </Link>
                </p>
            </CardContent>
        </Card>

        {planKey && <ComparePlans current={tierForPlan(planKey)} />}
        </>
    );
}

function PlusList({ items }: { items: string[] }) {
    return (
        <ul className="space-y-2.5 text-sm">
            {items.map((item) => (
                <li key={item} className="flex gap-2.5">
                    <FiCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-accent-text" />
                    <span>{item}</span>
                </li>
            ))}
        </ul>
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

function ChangePlan({ businessId, currentPlan }: { businessId: string; currentPlan: PlanKey | null }) {
    const isGrowth = currentPlan?.startsWith("growth") ?? false;
    const choices: PlanKey[] = isGrowth
        ? ["pro_monthly", "pro_yearly", currentPlan === "growth_monthly" ? "growth_yearly" : "growth_monthly"]
        : ["growth_monthly", "growth_yearly"];

    return (
        <div className="rounded-xl border border-brand-ink/10 p-4">
            <p className="font-semibold">{isGrowth ? "Change plan" : "Upgrade to Growth"}</p>
            {!isGrowth && (
                <div className="mt-3">
                    <p className="mb-2 text-sm text-brand-ink/65">Everything in Pro, plus:</p>
                    <PlusList items={planAdds("growth")} />
                </div>
            )}
            {currentPlan === "pro_founding_monthly" && (
                <p className="mt-2 text-sm text-amber-800">
                    Switching gives up your founding member price, and it can&apos;t be got back.
                </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
                {choices.map((key) => (
                    <form key={key} action={changePlan}>
                        <input type="hidden" name="businessId" value={businessId} />
                        <input type="hidden" name="plan" value={key} />
                        <SubmitButton size="lg" variant="outline" pendingLabel="Switching…">
                            {plans[key].name} · {plans[key].price}/{plans[key].interval}
                        </SubmitButton>
                    </form>
                ))}
            </div>
        </div>
    );
}

function CheckoutButton({
    businessId,
    plan,
    primary,
    children,
}: {
    businessId: string;
    plan: PlanKey;
    primary?: boolean;
    children: React.ReactNode;
}) {
    return (
        <form action={startCheckout}>
            <input type="hidden" name="businessId" value={businessId} />
            <input type="hidden" name="plan" value={plan} />
            <SubmitButton
                size="lg"
                pendingLabel="Redirecting…"
                variant={primary ? "default" : "outline"}
                className={primary ? "h-11 w-full text-base" : "w-full"}
            >
                {children}
            </SubmitButton>
        </form>
    );
}

// Pro and Growth side by side: the price, what each adds, and the buttons.
async function PlanOptions({
    businessId,
    trialEligible,
    isLive,
}: {
    businessId: string;
    trialEligible: boolean;
    // Approved, so there is a page for a plan to do anything to.
    isLive: boolean;
}) {
    // The same count the preview page and the outreach email use. Counting
    // it again here meant a business could read "49 of 50 left" on its
    // preview and "50 of 50 left" one press later.
    const foundingLeft = await foundingPlacesLeft();
    const proMonthly: PlanKey =
        foundingLeft === null || foundingLeft > 0 ? "pro_founding_monthly" : "pro_monthly";
    const start = trialEligible ? "Start free trial" : "Choose";

    const cards: {
        tier: "pro" | "growth";
        name: string;
        tagline: string;
        monthly: PlanKey;
        yearly: PlanKey;
        plusLabel: string;
    }[] = [
        {
            tier: "pro",
            name: "Pro",
            tagline: "Bring customers back with a loyalty card, followers and review prompts.",
            monthly: proMonthly,
            yearly: "pro_yearly",
            plusLabel: "Everything in Free, plus:",
        },
        {
            tier: "growth",
            name: "Growth",
            tagline: "Everything in Pro, with marketing that runs itself.",
            monthly: "growth_monthly",
            yearly: "growth_yearly",
            plusLabel: "Everything in Pro, plus:",
        },
    ];

    return (
        <div className="mt-10">
            <h2 className="text-xl font-semibold">Choose a plan</h2>

            <p className="mt-2 text-brand-ink/65">
                You&apos;re on the Free plan: your business page and{" "}
                {FREE_LIVE_OFFER_LIMIT} live offer.{" "}
                {trialEligible
                    ? `Pro starts with ${freeFor(trialDays(proMonthly))} free and Growth with ${freeFor(TRIAL_DAYS)}, and starting one takes no card. Add one before it ends to carry on, or do nothing and it stops by itself.`
                    : "Pick a plan to reactivate your subscription."}
            </p>

            {/* A trial used to wait for approval, because there was
                nothing to spend it on: no poster could be made, no offer
                was visible, nobody could join a card. All of that is
                open while a page is being read now, so the trial starts
                when they start it and the days are theirs to use. */}
            {!isLive && trialEligible && (
                <Alert className="mt-4 border-brand-ink/15 bg-white">
                    <AlertTitle>Your page is still being checked</AlertTitle>
                    <AlertDescription>
                        That doesn&apos;t hold a trial up. Start one today and build your
                        loyalty card, your posters and your offers while you wait — they
                        all go live with the page, usually the same day.
                    </AlertDescription>
                </Alert>
            )}

            <div className="mt-6 grid gap-5 md:grid-cols-2">
                {cards.map((card) => {
                    const monthly = plans[card.monthly];
                    const yearly = plans[card.yearly];
                    const isFounding = card.monthly === "pro_founding_monthly";
                    // What a year on the founding price actually costs, so
                    // the comparison beside the yearly button cannot drift
                    // from the price above it.
                    const foundingYear = `£${Number(monthly.price.replace(/[^0-9.]/g, "")) * 12}`;

                    return (
                        <Card
                            key={card.tier}
                            className={`flex flex-col ${isFounding ? "border-2 border-brand-accent-text" : "border-brand-ink/10"}`}
                        >
                            <CardHeader>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <CardTitle className="text-2xl">{card.name}</CardTitle>
                                    {isFounding && (
                                        <Badge variant="outline" className="border-brand-accent-text/30 bg-brand-accent/10 text-brand-accent-text">
                                            Founding price
                                        </Badge>
                                    )}
                                </div>
                                <p className="text-sm text-brand-ink/65">{card.tagline}</p>
                            </CardHeader>

                            <CardContent className="flex flex-1 flex-col gap-5">
                                <div>
                                    <p className="text-4xl font-semibold tracking-tight">
                                        {monthly.price}
                                        <span className="text-base font-normal text-brand-ink/70"> / month</span>
                                    </p>
                                    {isFounding ? (
                                        <p className="mt-1 text-sm text-brand-ink/70">
                                            Locked for life. Usually {plans.pro_monthly.price}.
                                            {/* Two different things, and only one of them is
                                                worth withholding. "50 of 50 left" says nobody
                                                has taken it, so the count waits until some
                                                have gone. The cap does not: there are only
                                                ever fifty, which is true on the first day and
                                                is the whole reason to decide now. The email
                                                and the preview page say the cap at fifty of
                                                fifty too; this said neither, and so had no
                                                scarcity in it at all. */}
                                            {foundingLeft !== null && foundingLeft < FOUNDING_MEMBER_LIMIT
                                                ? ` ${foundingLeft} of ${FOUNDING_MEMBER_LIMIT} founding places left.`
                                                : ` Only the first ${FOUNDING_MEMBER_LIMIT} businesses get it.`}
                                        </p>
                                    ) : null}

                                    {/* The longer trial is half of what a
                                        founding place is worth and the card
                                        never mentioned it — the price was
                                        locked for life in bold and the three
                                        months were nowhere. Said on its own
                                        line rather than appended to the
                                        scarcity, because it is the better
                                        half of the offer. */}
                                    {isFounding ? (
                                        <p className="mt-2 text-sm font-medium text-brand-accent-text">
                                            {freeFor(FOUNDING_TRIAL_DAYS)} free to start, not{" "}
                                            {freeFor(TRIAL_DAYS)}.
                                        </p>
                                    ) : (
                                        <p className="mt-1 text-sm text-brand-ink/70">
                                            Or {yearly.price} a year, {yearly.note?.toLowerCase()}.
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <p className="mb-3 text-sm font-medium">{card.plusLabel}</p>
                                    <PlusList items={planAdds(card.tier)} />
                                </div>

                                <div className="mt-auto space-y-2 pt-2">
                                    <CheckoutButton businessId={businessId} plan={card.monthly} primary>
                                        {start} · {monthly.price}/month
                                    </CheckoutButton>
                                    <CheckoutButton businessId={businessId} plan={card.yearly}>
                                        {trialEligible ? "Or start yearly" : "Or choose yearly"} · {yearly.price}/year
                                    </CheckoutButton>

                                    {/* Yearly is the standard price, so for a
                                        founding member it is the dearer of the
                                        two and the shorter trial as well —
                                        {plans.pro_yearly.price} against twelve
                                        months of {plans.pro_founding_monthly.price},
                                        and the founding price does not come
                                        back. Said beside the button rather
                                        than after the charge. */}
                                    {isFounding && (
                                        <p className="text-xs leading-5 text-amber-800">
                                            Yearly is the standard price: {yearly.price} against{" "}
                                            {foundingYear} a year at your founding price, with{" "}
                                            {freeFor(TRIAL_DAYS)} free instead of{" "}
                                            {freeFor(FOUNDING_TRIAL_DAYS)}. Taking it gives up the
                                            founding price, and it can&apos;t be got back.
                                        </p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            <ComparePlans current="free" />
        </div>
    );
}

export default function BillingPage({ params, searchParams }: PageProps) {
    return (
        <Suspense fallback={<LoadingState />}>
            <BillingContent params={params} searchParams={searchParams} />
        </Suspense>
    );
}

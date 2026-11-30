import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { FiGift, FiHeart, FiRefreshCw, FiTag, FiUsers } from "react-icons/fi";

import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CardStackLoading } from "@/components/dashboard-skeletons";
import { automationDetails, type AutomationKind } from "@/lib/automations";
import { businessTier } from "@/lib/billing";
import { createClient } from "@/utils/supabase/server";
import { AutomationsHowItWorks } from "./how-it-works";
import { saveAutomation } from "./actions";
import { GiftImageField } from "./gift-image-field";

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<{ error?: string; saved?: string }>;
};

type Automation = {
    kind: AutomationKind;
    enabled: boolean;
    reward: string;
    valid_days: number;
    inactive_days: number;
    terms: string | null;
    image_url: string | null;
};

const errorMessages: Record<string, string> = {
    invalid: "Describe the reward in 3 to 120 characters, and choose how long it lasts (7 to 90 days).",
    terms: "Keep the terms under 500 characters.",
    save: "We couldn't save that. Automations need the Growth plan, and only owners and admins can change them.",
};

function thirtyDaysAgo() {
    return new Date(Date.now() - 30 * 86_400_000).toISOString();
}

const icons: Record<AutomationKind, typeof FiHeart> = {
    card_welcome: FiHeart,
    nearly_there: FiRefreshCw,
    reward_ready: FiGift,
    winback: FiRefreshCw,
    new_offer: FiTag,
    welcome: FiHeart,
    birthday: FiGift,
    brought_a_friend: FiUsers,
};

function AutomationCard({
    businessId,
    kind,
    automation,
    stats,
    canUse,
    saved,
}: {
    businessId: string;
    kind: AutomationKind;
    automation: Automation | undefined;
    stats: { issued: number; used: number };
    canUse: boolean;
    saved: boolean;
}) {
    const details = automationDetails[kind];
    const Icon = icons[kind];
    const enabled = automation?.enabled ?? false;

    return (
        <Card id={kind} className="scroll-mt-28 border-brand-ink/10">
            <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-accent/10 text-brand-accent-text">
                            <Icon aria-hidden="true" />
                        </span>
                        <div>
                            <CardTitle>{details.title}</CardTitle>
                            <p className="mt-1 text-sm text-brand-ink/65">{details.description}</p>
                        </div>
                    </div>
                    <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${enabled ? "bg-emerald-100 text-emerald-800" : "bg-brand-ink/5 text-brand-ink/70"}`}
                    >
                        {enabled ? "On" : "Off"}
                    </span>
                </div>
            </CardHeader>

            <CardContent>
                {saved && (
                    <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Saved.</p>
                )}

                <form action={saveAutomation} className="space-y-4">
                    <input type="hidden" name="businessId" value={businessId} />
                    <input type="hidden" name="kind" value={kind} />

                    <div className="space-y-2">
                        <Label htmlFor={`${kind}-reward`}>Reward</Label>
                        <Input
                            id={`${kind}-reward`}
                            name="reward"
                            required
                            minLength={3}
                            maxLength={120}
                            defaultValue={automation?.reward ?? details.defaultReward ?? ""}
                            disabled={!canUse}
                        />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor={`${kind}-valid`}>Valid for (days)</Label>
                            <Input
                                id={`${kind}-valid`}
                                name="validDays"
                                type="number"
                                min={7}
                                max={90}
                                defaultValue={automation?.valid_days ?? 30}
                                disabled={!canUse}
                            />
                        </div>

                        {kind === "winback" && (
                            <div className="space-y-2">
                                <Label htmlFor="winback-inactive">After no visit for (days)</Label>
                                <Input
                                    id="winback-inactive"
                                    name="inactiveDays"
                                    type="number"
                                    min={30}
                                    max={365}
                                    defaultValue={automation?.inactive_days ?? 60}
                                    disabled={!canUse}
                                />
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor={`${kind}-terms`}>Terms (optional)</Label>
                        <Textarea
                            id={`${kind}-terms`}
                            name="terms"
                            rows={2}
                            maxLength={500}
                            placeholder="e.g. One per customer. Not with any other offer."
                            defaultValue={automation?.terms ?? ""}
                            disabled={!canUse}
                        />
                        <p className="text-xs text-brand-ink/60">
                            Shown in the email and on the screen your staff see when they scan it.
                        </p>
                    </div>

                    <GiftImageField
                        businessId={businessId}
                        kind={kind}
                        savedImageUrl={automation?.image_url ?? null}
                        disabled={!canUse}
                    />

                    <label className="flex items-center gap-3 text-sm font-medium">
                        <input
                            type="checkbox"
                            name="enabled"
                            defaultChecked={enabled}
                            disabled={!canUse}
                            className="size-4 accent-brand-accent"
                        />
                        Send this automatically
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-brand-ink/70">
                            Last 30 days: {stats.issued} sent · {stats.used} used
                        </p>
                        <SubmitButton size="lg" pendingLabel="Saving…" variant="outline">
                            Save
                        </SubmitButton>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

async function AutomationsContent({ params, searchParams }: PageProps) {
    await connection();

    const [{ businessId }, { error, saved }] = await Promise.all([params, searchParams]);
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

    if (!membership) {
        notFound();
    }

    const since = thirtyDaysAgo();

    const [tier, { data: automations }, { data: vouchers }] = await Promise.all([
        businessTier(supabase, businessId).catch(() => "free" as const),
        supabase
            .from("business_automations")
            .select("kind, enabled, reward, valid_days, inactive_days, terms, image_url")
            .eq("business_id", businessId),
        supabase
            .from("reward_vouchers")
            .select("kind, used_at")
            .eq("business_id", businessId)
            .gte("created_at", since),
    ]);

    // Per automation, not per page: three of these are Growth and
    // bring a friend is Pro, so one gate for the lot would either
    // hide a Pro feature from a Pro business or hand Growth's away.
    const inCharge = ["owner", "admin"].includes(membership.role);
    const allows = (kind: AutomationKind) =>
        inCharge
        && (automationDetails[kind].plan === "growth"
            ? tier === "growth"
            : tier === "growth" || tier === "pro");
    const byKind = new Map((automations as Automation[] | null)?.map((row) => [row.kind, row]));
    const statsFor = (kind: AutomationKind) => {
        const rows = (vouchers ?? []).filter((row) => row.kind === kind);
        return { issued: rows.length, used: rows.filter((row) => row.used_at).length };
    };

    return (
        <div className="space-y-8 text-brand-ink">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-accent-text">Growth</p>
                    <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">On autopilot</h1>
                    <p className="mt-3 max-w-2xl text-brand-ink/65">
                        Emails that go to your followers automatically, each with a personal reward they can use
                        once. Staff redeem them by scanning, like any voucher.
                    </p>
                </div>

                <div className="shrink-0">
                    <AutomationsHowItWorks />
                </div>
            </header>

            {tier !== "growth" && (
                <Alert className="border-brand-accent-text/30 bg-brand-accent/5">
                    <AlertTitle>
                        {tier === "pro"
                            ? "Welcome, birthday and win-back are part of Growth"
                            : "Automations are part of Growth"}
                    </AlertTitle>
                    <AlertDescription>
                        Send welcome, birthday and win-back rewards without
                        lifting a finger.{" "}
                        <Link
                            href={`/business/${businessId}/billing`}
                            className="font-medium text-brand-accent-text"
                        >
                            See Growth
                        </Link>
                    </AlertDescription>
                </Alert>
            )}

            {error && errorMessages[error] && (
                <Alert variant="destructive">
                    <AlertTitle>Not saved</AlertTitle>
                    <AlertDescription>{errorMessages[error]}</AlertDescription>
                </Alert>
            )}

            <div className="space-y-6">
                {(["brought_a_friend", "welcome", "birthday", "winback"] as const).map((kind) => (
                    <AutomationCard
                        key={kind}
                        businessId={businessId}
                        kind={kind}
                        automation={byKind.get(kind)}
                        stats={statsFor(kind)}
                        canUse={allows(kind)}
                        saved={saved === kind}
                    />
                ))}
            </div>

            <p className="text-sm text-brand-ink/70">
                Only followers who&apos;ve agreed to your emails get these, and every email has an unsubscribe
                link. Rewards are checked once a day, in the morning.
            </p>
        </div>
    );
}

export default function AutomationsPage(props: PageProps) {
    return (
        <Suspense
            fallback={<CardStackLoading cards={3} />}
        >
            <AutomationsContent {...props} />
        </Suspense>
    );
}

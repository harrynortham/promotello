import { requireManager } from "@/lib/manager-only";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { DarkPageLoading } from "@/components/dashboard-skeletons";
import { fillIn, type Placeholder } from "@/lib/automation-message";
import {
    automationDetails,
    isOn,
    messageFor,
    type AutomationKind,
} from "@/lib/automations";
import { businessTier } from "@/lib/billing";
import { createClient } from "@/utils/supabase/server";
import { MessageField } from "./message-field";
import { RewardFields } from "./reward-fields";
import { saveAutomation } from "./actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "On autopilot", robots: { index: false } };

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams?: Promise<{ saved?: string; error?: string; kind?: string }>;
};

// Named, because calling Date.now() straight from a render is an
// impure call and the linter says so.
// The error, in words. The query carries a message for a bad
// placeholder and a code for the rest.
function problemWas(error: string | undefined) {
    if (!error) return null;
    if (error === "save") return "That didn't save. Try it once more.";
    if (error === "invalid") return "Check the reward and the days.";
    if (error === "terms") return "Those terms are too long.";
    return error;
}

function thirtyDaysAgo() {
    return new Date(Date.now() - 30 * 86_400_000).toISOString();
}

type Automation = {
    kind: AutomationKind;
    enabled: boolean;
    reward: string | null;
    message: string | null;
    valid_days: number;
    inactive_days: number;
    terms: string | null;
    image_url: string | null;
};

// On autopilot (docs/restyle/mockups/70).
//
// Eight messages that send themselves. The mockup draws five of them
// and the same card for each, which is what this builds: what it is,
// when it goes, how many went, the words, and a way to change them.

// One message, as the mockup draws it: what it is, when it goes, how
// many went, the words, and a way to change them.
function MessageCard({
    businessId,
    kind,
    saved,
    sent,
    used,
    allowed,
    needsCard,
    sample,
    saidIt,
}: {
    businessId: string;
    kind: AutomationKind;
    saved: Automation | undefined;
    sent: number;
    used: number;
    allowed: boolean;
    needsCard: boolean;
    sample: Partial<Record<Placeholder, string>>;
    // What just happened to this one, if anything.
    saidIt: { saved: boolean; problem: string | null };
}) {
    const shape = automationDetails[kind];
    // What they chose, which is kept whatever plan they are on.
    const chosen = isOn(kind, saved);

    // What is actually happening. A business that drops to Free keeps
    // its settings and sends nothing, so a lime switch would be
    // telling them something is running when it is not. The pill
    // beside it says why.
    const on = allowed && !needsCard && chosen;
    const words = fillIn(messageFor(kind, saved), sample);

    return (
        <li id={kind} className="flex scroll-mt-28 flex-col gap-2.5 border-t border-[#3A3731] py-4">
            <div className="flex items-center gap-3">
                <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-heading text-[20px] font-extrabold">{shape.title}</span>
                    <span className="text-[13px] text-[#A8A39A]">{shape.when}</span>
                </span>

                {sent > 0 && (
                    <span className="whitespace-nowrap text-[14px] font-semibold">
                        {sent} sent{shape.reward && used > 0 ? `, ${used} used` : ""}
                    </span>
                )}

                {/* The plan it belongs to, where this business is not
                    on it. Styled like every other Pro nudge in the
                    restyled dashboard. */}
                {!allowed && (
                    <Link
                        href={`/business/${businessId}/billing`}
                        className="whitespace-nowrap rounded-full border border-brand-accent/40 px-2.5 py-0.5 text-xs font-semibold text-brand-accent"
                    >
                        {shape.plan === "growth" ? "Growth" : "Pro"}
                    </Link>
                )}

                {/* The switch. A form of its own so it saves on its
                    own press, without the words below it having to be
                    valid first. */}
                <form action={saveAutomation} className="flex-none">
                    <input type="hidden" name="businessId" value={businessId} />
                    <input type="hidden" name="kind" value={kind} />
                    <input type="hidden" name="enabled" value={chosen ? "off" : "on"} />
                    {saved?.reward && <input type="hidden" name="reward" value={saved.reward} />}
                    {saved?.message && <input type="hidden" name="message" value={saved.message} />}

                    <button
                        type="submit"
                        role="switch"
                        aria-checked={on}
                        aria-label={shape.title}
                        disabled={!allowed || needsCard}
                        className="flex h-11 w-14 flex-none items-center justify-center py-[7px] disabled:opacity-40"
                    >
                        <span
                            className={`relative block h-[30px] w-14 rounded-full ${
                                on ? "bg-brand-accent" : "bg-[#4A463F]"
                            }`}
                        >
                            <span
                                className={`absolute top-[3px] size-6 rounded-full bg-brand-ink ${
                                    on ? "left-[29px]" : "left-[3px]"
                                }`}
                            />
                        </span>
                    </button>
                </form>
            </div>

            {saidIt.saved && (
                <p className="text-[15px] leading-[1.45] text-brand-accent">Saved.</p>
            )}

            {saidIt.problem && (
                <p role="alert" className="text-[15px] leading-[1.45] text-[#FFD9D2]">
                    {saidIt.problem}
                </p>
            )}

            {needsCard ? (
                <p className="text-[15px] leading-[1.45] text-[#A8A39A]">
                    Needs a stamp card.{" "}
                    <Link
                        href={`/business/${businessId}/stamp-card`}
                        className="font-semibold text-brand-paper underline underline-offset-4"
                    >
                        Set one up
                    </Link>
                    .
                </p>
            ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                    <span className="min-w-0 flex-[1_1_260px] rounded-[14px] rounded-bl-[4px] bg-brand-ink px-4 py-3 text-[15px] leading-[1.45] text-brand-paper">
                        {words}
                    </span>

                    {/* Nothing to write for a message that cannot
                        send. The switch beside it is locked for the
                        same reason, and the pill says which plan
                        unlocks both. */}
                    {!allowed ? (
                        <Button variant="onInk" size="sm" className="flex-none" type="button"
                            disabled>
                            Change the words
                        </Button>
                    ) : (
                    <details className="flex-none open:w-full open:basis-full">
                        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-full border-2 border-[#4A463F] px-4 text-[15px] font-semibold">
                            Change the words
                        </summary>

                        <form
                            action={saveAutomation}
                            className="mt-3 flex w-full min-w-0 flex-col gap-3.5 rounded-[18px] bg-brand-ink p-4"
                        >
                            <input type="hidden" name="businessId" value={businessId} />
                            <input type="hidden" name="kind" value={kind} />
                            <input type="hidden" name="enabled" value={chosen ? "on" : "off"} />

                            <MessageField kind={kind} saved={saved?.message ?? null} sample={sample} />

                            {/* Only the four that give something away
                                have a reward to set. */}
                            {shape.reward && (
                                <RewardFields kind={kind} saved={saved} />
                            )}

                            <Button variant="primary" size="sm" className="self-start" type="submit">
                                Save
                            </Button>
                        </form>
                    </details>
                    )}
                </div>
            )}
        </li>
    );
}


async function AutomationsContent({ params, searchParams }: PageProps) {
    await connection();

    const { businessId } = await params;
    const search = await searchParams;
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect(`/login?next=/business/${businessId}/automations`);

    const { data: business } = await supabase
        .from("businesses")
        .select("id, name")
        .eq("id", businessId)
        .maybeSingle();

    if (!business) notFound();

    const { data: membership } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership) notFound();

    const since = thirtyDaysAgo();

    const [tier, { data: automations }, { data: vouchers }, { data: counts }, { data: programme }] =
        await Promise.all([
            businessTier(supabase, businessId).catch(() => "free" as const),
            supabase
                .from("business_automations")
                .select("kind, enabled, reward, message, valid_days, inactive_days, terms, image_url")
                .eq("business_id", businessId),
            supabase
                .from("reward_vouchers")
                .select("kind, used_at")
                .eq("business_id", businessId)
                .gte("created_at", since),
            // The three that carry no voucher keep their own tally.
            supabase.rpc("automation_send_counts", { requested_business_id: businessId }),
            supabase
                .from("stamp_card_programs")
                .select("reward, stamps_required")
                .eq("business_id", businessId)
                .is("closed_at", null)
                .maybeSingle(),
        ]);

    // Per message, not per page: they are not all on the same plan, so
    // one gate for the lot would either hide a Pro feature from a Pro
    // business or hand Growth's away.
    // A member of the team has Home and "Used and stamped" and nothing
    // else (docs/ACCOUNT-MENU.md). The rail draws none of this, but the
    // address worked, and RLS then refused every write in silence (M8).
    await requireManager(supabase, businessId, user.id);

    const inCharge = ["owner", "admin"].includes(membership.role);
    const allows = (kind: AutomationKind) =>
        inCharge &&
        (automationDetails[kind].plan === "growth"
            ? tier === "growth"
            : tier === "growth" || tier === "pro");

    const byKind = new Map((automations as Automation[] | null)?.map((row) => [row.kind, row]));

    const sentByKind = new Map(
        ((counts ?? []) as { kind: string; sent: number }[]).map((row) => [row.kind, Number(row.sent)]),
    );

    const voucherStats = (kind: AutomationKind) => {
        const rows = (vouchers ?? []).filter((row) => row.kind === kind);
        return { sent: rows.length, used: rows.filter((row) => row.used_at).length };
    };

    // Real values, so the preview is this business's message rather
    // than a generic one.
    const sample: Partial<Record<Placeholder, string>> = {
        business: business.name,
        reward: programme?.reward ?? "a free coffee",
        "stamps left": String(Math.max((programme?.stamps_required ?? 8) - 1, 1)),
        offer: "your new offer",
    };

    const kinds = Object.keys(automationDetails) as AutomationKind[];
    const hasStampCard = Boolean(programme);

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <header className="flex flex-col gap-1.5">
                <h1 className="font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                    On autopilot
                </h1>

                <p className="text-[17px] text-[#D9D4C8]">
                    Messages that send themselves, so regulars hear from you without you lifting a
                    finger.
                </p>
            </header>

            <div className="flex flex-wrap items-start gap-6">
                <div className="flex min-w-0 flex-[3_1_440px] flex-col gap-4">
                    <section className="flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]">
                        <h2 className="font-heading text-[22px] font-extrabold tracking-normal">
                            Your messages
                        </h2>

                        <ul className="m-0 list-none p-0">
                            {kinds.map((kind) => {
                                const saved = byKind.get(kind);
                                const shape = automationDetails[kind];
                                const stats = shape.reward
                                    ? voucherStats(kind)
                                    : { sent: sentByKind.get(kind) ?? 0, used: 0 };

                                return (
                                    <MessageCard
                                        key={kind}
                                        businessId={businessId}
                                        kind={kind}
                                        saved={saved}
                                        sent={stats.sent}
                                        used={stats.used}
                                        allowed={allows(kind)}
                                        needsCard={shape.card && !hasStampCard}
                                        sample={sample}
                                        saidIt={{
                                            saved: search?.saved === kind,
                                            problem: search?.kind === kind ? problemWas(search?.error) : null,
                                        }}
                                    />
                                );
                            })}

                            <li className="border-t border-[#3A3731]" />
                        </ul>
                    </section>
                </div>

                <aside className="flex min-w-0 flex-[2_1_320px] flex-col gap-4">
                    {/* Written from what the code does, not from the
                        mockup's placeholder: two of these are service
                        messages and do not carry an unsubscribe,
                        because they are about a card somebody is
                        already holding. */}
                    <section className="flex flex-col gap-3.5 rounded-[24px] bg-[#24221F] p-6">
                        <h2 className="font-heading text-[24px] font-extrabold leading-[1.02] tracking-[-0.5px]">
                            How they arrive
                        </h2>

                        <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                            By email. The ones that ask somebody to come in go only to customers who
                            said yes to hearing from you, and each carries a way to stop them.
                        </p>

                        <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                            Welcome and Reward ready are different: they are about a stamp card
                            somebody is already holding, so they go to everyone with a card,
                            including people who joined without an account.
                        </p>
                    </section>

                    <section className="flex flex-col gap-3.5 rounded-[24px] bg-[#24221F] p-6">
                        <h2 className="font-heading text-[24px] font-extrabold leading-[1.02] tracking-[-0.5px]">
                            Keep it rare
                        </h2>

                        <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                            Nobody gets more than one of your nudges in a day. If two are due, the
                            one with a reward goes first and the other waits until tomorrow — and is
                            dropped if it has stopped being true by then.
                        </p>

                        <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                            Welcome and Reward ready are never held back. They are what somebody is
                            waiting for.
                        </p>
                    </section>
                </aside>
            </div>
        </div>
    );
}

export default function AutomationsPage({ params, searchParams }: PageProps) {
    return (
        <Suspense fallback={<DarkPageLoading cards={1} side={2} />}>
            <AutomationsContent params={params} searchParams={searchParams} />
        </Suspense>
    );
}

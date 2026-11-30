import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { FiArrowRight, FiBriefcase, FiCreditCard, FiUsers } from "react-icons/fi";

import { HelpAndLegalLinks } from "@/components/site/footers";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CardStackLoading } from "@/components/dashboard-skeletons";
import { CURRENT_SUBSCRIPTION_STATUSES } from "@/lib/billing";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";
import { siteUrl } from "@/lib/site";
import { ChangeHandle } from "./change-handle";
import { CloseBusiness } from "./close-business";
import { NotificationSwitches, type NotificationSettings } from "./notification-switches";
import { ReopenBusiness } from "./reopen-business";

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<{ error?: string }>;
};

const errorMessages: Record<string, string> = {
    name: "That didn't match the business name. Nothing has changed.",
    owner: "Only an owner can close a business.",
    billing: "We couldn't cancel the subscription, so nothing was closed. Please try again, or cancel it on the Billing page first.",
    close: "We couldn't close that business. Please try again.",
};


async function SettingsContent({ params, searchParams }: PageProps) {
    await connection();

    const [{ businessId }, { error }] = await Promise.all([params, searchParams]);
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

    const { data: business } = await supabase
        .from("businesses")
        .select("id, name, closed_at, business_handles ( handle, is_current )")
        .eq("id", businessId)
        .single();

    if (!business) {
        notFound();
    }

    const isOwner = membership.role === "owner";

    const [{ data: members }, { data: subscription }, { count: posters }, { count: followers }, { data: programs }] =
        await Promise.all([
            supabase.rpc("get_business_team_members", { requested_business_id: businessId }),
            supabase
                .from("subscriptions")
                .select("status")
                .eq("business_id", businessId)
                .in("status", CURRENT_SUBSCRIPTION_STATUSES)
                .maybeSingle(),
            // Closing is abstract until it is counted: these are the
            // people and the things in windows it reaches.
            supabase
                .from("qr_codes")
                .select("id", { count: "exact", head: true })
                .eq("business_id", businessId)
                .is("archived_at", null),
            // The admin client, because the only select policy on
            // business_followers is user_id = auth.uid(). Asked through
            // the owner's own client this counted the businesses *they*
            // follow — so the close dialog told a business with forty
            // followers that it had none, and left out the best reason
            // not to go.
            createAdminClient()
                .from("business_followers")
                .select("user_id", { count: "exact", head: true })
                .eq("business_id", businessId),
            supabase
                .from("loyalty_programs")
                .select("id")
                .eq("business_id", businessId),
        ]);

    const programIds = (programs ?? []).map((program) => program.id);

    const { count: cardHolders } = programIds.length
        ? await supabase
              .from("loyalty_cards")
              .select("id", { count: "exact", head: true })
              .in("program_id", programIds)
              .is("finished_at", null)
        : { count: 0 };

    // The row may not exist yet: the defaults in the table are what a
    // business gets until somebody touches a switch, so they are what
    // the page shows (20261030090000).
    const { data: saved } = await supabase
        .from("business_notification_settings")
        .select("daily_summary_enabled, offer_fully_claimed_enabled, low_inventory_enabled, low_inventory_threshold")
        .eq("business_id", businessId)
        .maybeSingle();

    const notifications: NotificationSettings = saved ?? {
        daily_summary_enabled: false,
        offer_fully_claimed_enabled: true,
        low_inventory_enabled: true,
        low_inventory_threshold: 10,
    };

    const teammates = ((members ?? []) as { user_id: string; email: string }[])
        .filter((member) => member.user_id !== user.id)
        .map((member) => member.email);

    const handle =
        ((business.business_handles ?? []) as { handle: string; is_current: boolean }[]).find(
            (one) => one.is_current,
        )?.handle ?? null;

    const siteHost = siteUrl.replace(/^https?:\/\//, "");

    // Theirs, not the business's: the same row the account pages
    // read. Shown here because this is where somebody looks for it,
    // and changed there, because one copy of a thing is enough.
    const identities = (user.identities ?? []).map((identity) => identity.provider);
    const signInName =
        typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";

    const elsewhere = [
        {
            href: `/business/${businessId}/edit`,
            icon: FiBriefcase,
            title: "Business profile",
            line: "Name, address, hours",
        },
        {
            href: `/business/${businessId}/billing`,
            icon: FiCreditCard,
            title: "Billing",
            line: "Your plan, payments and receipts",
        },
        {
            href: `/business/${businessId}/team`,
            icon: FiUsers,
            title: "Team",
            line: "Invites and roles",
        },
    ];

    return (
        <div>
            <h1 className="font-heading text-[clamp(30px,4vw,40px)] font-extrabold leading-[1] tracking-[-1.2px]">
                Settings
            </h1>
            <p className="mt-3 max-w-2xl text-[#D9D4C8]">
                Your sign-in, what we email you about, and the big switches.
            </p>

            {error && errorMessages[error] && (
                <Alert variant="destructive" className="mt-8">
                    <AlertTitle>Something went wrong</AlertTitle>
                    <AlertDescription>{errorMessages[error]}</AlertDescription>
                </Alert>
            )}

            <div className="mt-8 flex flex-wrap items-start gap-6">
                <div className="flex min-w-0 flex-[3_1_440px] flex-col gap-6">
                    {/* 1. Theirs, not the business's. */}
                    <section className="rounded-[24px] bg-[#24221F] p-6 sm:p-7">
                        <h2 className="font-heading text-xl font-extrabold tracking-[-0.4px]">
                            Your sign-in
                        </h2>

                        <dl className="mt-5 flex flex-col gap-4">
                            <div>
                                <dt className="text-sm text-[#A8A39A]">Your name</dt>
                                <dd className="mt-1 text-[15px]">{signInName || "Not set"}</dd>
                            </div>

                            <div>
                                <dt className="text-sm text-[#A8A39A]">Email you sign in with</dt>
                                <dd className="mt-1 text-[15px]">{user.email}</dd>
                                <p className="mt-1 text-sm text-[#A8A39A]">
                                    We send your 6-digit code here.
                                </p>
                            </div>

                            {/* Status only. Supabase can link and unlink an
                                identity, but nothing in this app does it
                                yet -- components/social-sign-in.tsx only
                                signs in -- and a Connect button that does
                                nothing is worse than none. */}
                            <div>
                                <dt className="text-sm text-[#A8A39A]">Also sign in with</dt>
                                <dd className="mt-2 flex flex-wrap gap-2">
                                    {["google", "apple"].map((provider) => (
                                        <span
                                            key={provider}
                                            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${
                                                identities.includes(provider)
                                                    ? "bg-brand-accent text-brand-on-accent"
                                                    : "bg-brand-paper/10 text-[#A8A39A]"
                                            }`}
                                        >
                                            {provider === "google" ? "Google" : "Apple"}
                                            {identities.includes(provider) ? " · connected" : " · not connected"}
                                        </span>
                                    ))}
                                </dd>
                            </div>
                        </dl>

                        <Button
                            render={<Link href="/account/profile" />}
                            nativeButton={false}
                            variant="outline"
                            className="mt-5 border-brand-paper/25 bg-transparent text-brand-paper hover:bg-brand-paper/10 hover:text-brand-paper"
                        >
                            Change these
                            <FiArrowRight aria-hidden="true" />
                        </Button>
                    </section>

                    {/* 2. The three the product sends. */}
                    <section className="rounded-[24px] bg-[#24221F] p-6 sm:p-7">
                        <h2 className="font-heading text-xl font-extrabold tracking-[-0.4px]">
                            What we tell you about
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-[#A8A39A]">
                            Emails to every owner and admin of {business.name}.
                        </p>

                        <div className="mt-3">
                            <NotificationSwitches businessId={businessId} initial={notifications} />
                        </div>
                    </section>

                    {/* 3. */}
                    <section className="rounded-[24px] bg-[#24221F] p-6 sm:p-7">
                        <h2 className="font-heading text-xl font-extrabold tracking-[-0.4px]">
                            Your handle
                        </h2>

                        <div className="mt-4">
                            <ChangeHandle businessId={businessId} handle={handle} siteHost={siteHost} />
                        </div>
                    </section>

                    {/* 4. Closing is the real version of the mockup's
                        "Hide my page for now": one flag, reversible,
                        nothing deleted (20261207150000). Owner only,
                        here and in the database. */}
                    {isOwner && (
                        <section className="rounded-[24px] bg-[#24221F] p-6 sm:p-7">
                            <h2 className="font-heading text-xl font-extrabold tracking-[-0.4px]">
                                Take a break
                            </h2>

                            {business.closed_at ? (
                                <>
                                    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D9D4C8]">
                                        {business.name} is hidden from customers. Its offers are not
                                        showing and nobody new can join its stamp card. Nothing has
                                        been deleted, and everything people already collected is
                                        still theirs.
                                    </p>
                                    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#A8A39A]">
                                        Opening it again puts it back as it was. Your plan is not
                                        restored with it — it was cancelled when you closed, so
                                        you would need to start it again on Billing.
                                    </p>

                                    <div className="mt-5">
                                        <ReopenBusiness businessId={businessId} />
                                    </div>
                                </>
                            ) : (
                                <>
                                    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#D9D4C8]">
                                        Hides {business.name} from customers: it leaves the
                                        listings, its offers stop showing and nobody new can join
                                        its stamp card. Nothing is deleted, people keep what they
                                        have collected, and you can open it again whenever you
                                        like. Anything else you run is untouched.
                                    </p>

                                    <div className="mt-5">
                                        <CloseBusiness
                                            businessId={businessId}
                                            businessName={business.name}
                                            teammates={teammates}
                                            hasSubscription={Boolean(subscription)}
                                            cardHolders={cardHolders ?? 0}
                                            posters={posters ?? 0}
                                            followers={followers ?? 0}
                                        />
                                    </div>
                                </>
                            )}
                        </section>
                    )}

                    {/* The footer's links, for a phone: there is no footer
                        bar in the dashboard, because one would sit on top
                        of the tab bar (docs/restyle/mockups/83). Sign out
                        is not here -- the account menu has it. */}
                    <div className="lg:hidden">
                        <HelpAndLegalLinks />
                    </div>
                </div>

                {/* 6. */}
                <aside className="flex min-w-0 flex-[1_1_260px] flex-col gap-3 rounded-[24px] bg-[#24221F] p-6">
                    <h2 className="font-heading text-lg font-extrabold tracking-[-0.3px]">
                        Looking for something else?
                    </h2>

                    {elsewhere.map((link) => {
                        const Icon = link.icon;

                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                className="group flex items-start gap-3 rounded-[14px] p-3 hover:bg-brand-paper/5"
                            >
                                <span
                                    aria-hidden="true"
                                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-paper/10"
                                >
                                    <Icon className="size-4" />
                                </span>

                                <span className="min-w-0">
                                    <span className="block text-[15px] font-semibold">{link.title}</span>
                                    <span className="block text-sm text-[#A8A39A]">{link.line}</span>
                                </span>
                            </Link>
                        );
                    })}
                </aside>
            </div>

            <div className="mt-10 hidden lg:block">
                <HelpAndLegalLinks />
            </div>
        </div>
    );
}

export default function BusinessSettingsPage(props: PageProps) {
    return (
        <Suspense fallback={<CardStackLoading cards={2} eyebrow={false} action={false} />}>
            <SettingsContent {...props} />
        </Suspense>
    );
}

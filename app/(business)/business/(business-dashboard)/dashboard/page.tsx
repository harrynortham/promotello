import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FiArrowRight, FiCheck, FiPlus } from "react-icons/fi";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { AppFooter } from "@/components/site/footers";
import { UserMenu } from "@/components/site/user-menu";
import { BIO_DEFAULT_ACCENT, inkOn } from "@/lib/bio-sections";
import { freeFor } from "@/lib/billing";
import { daysAgo } from "@/lib/dates";
import { trialOnOffer } from "@/lib/founding-places";
import { storedImage } from "@/lib/images";
import { stillRunning } from "@/lib/offers";
import { placesYouRun } from "@/lib/previews";
import {
    nextStep,
    setupFlowSteps,
    setupProgress,
    setupSteps,
    type SetupState,
} from "@/lib/setup-steps";
import { profileFromUser } from "@/lib/user-profile";
import { createClient } from "@/utils/supabase/server";
import { Button } from "@/components/ui/button";

// The shop chooser (docs/restyle/mockups/113, 114 and 115). Only
// somebody with no shop or several ever sees it: one shop goes
// straight to its overview, which is the redirect below.

type Membership = { role: string; businesses: Row | Row[] | null };

type Row = {
    id: string;
    name: string;
    logo_url: string | null;
    bio_accent: string | null;
    description: string | null;
    approval_status: string;
    closed_at: string | null;
    review_note: string | null;
    review_requested_at: string | null;
    handle_chosen_at: string | null;
    bio_link_copied_at: string | null;
    business_handles: { handle: string; is_current: boolean }[] | null;
    business_previews: { claimed_at: string | null } | { claimed_at: string | null }[] | null;
};

type Shop = Row & {
    handle: string | null;
    liveOffers: number;
    usedThisWeek: number;
    setup: SetupState;
};

// No sidebar and no bottom tabs: nothing is chosen yet, so there is
// nothing for them to be about. A logo and the menu under your name,
// and the slim footer the rest of the signed-in screens wear.
function Frame({
    children,
    menu,
}: {
    children: React.ReactNode;
    menu?: React.ReactNode;
}) {
    return (
        <div className="flex min-h-screen flex-col bg-brand-ink text-brand-paper">
            {/* The same bar as the marketing header: the same wordmark
                at the same size, the same 80px height, the same
                gutter. Somebody arriving here from /pricing should not
                see the logo move. */}
            <header className="px-6">
              <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4">
                <Link href="/" aria-label="Promotello home" className="shrink-0">
                    <Image
                        src="/brand/promotello-horizontal-white.svg"
                        alt="Promotello"
                        width={180}
                        height={48}
                        priority
                        className="h-auto w-36 sm:w-44"
                    />
                </Link>

                {menu}
              </div>
            </header>

            <main className="flex-1 px-6 pb-16 pt-8 sm:pt-12">
              <div className="mx-auto max-w-7xl">
                {children}
              </div>
            </main>

            {/* AppFooter draws no gutter of its own -- the dashboard
                layout gives it one -- so it gets the same one the
                header and the page have. */}
            <div className="px-6 pb-5">
              <div className="mx-auto max-w-7xl">
                <AppFooter />
              </div>
            </div>
        </div>
    );
}

function LoadingState() {
    return (
        <Frame>
            <Skeleton className="h-11 w-80 bg-white/10" />
            <Skeleton className="mt-4 h-6 w-64 bg-white/10" />

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((one) => (
                    <Skeleton key={one} className="h-60 rounded-[26px] bg-white/10" />
                ))}
            </div>
        </Frame>
    );
}

// The line under the name: what this shop is doing, in its own
// numbers. Nothing invented -- a shop with nothing yet says so.
function lineFor(shop: Shop) {
    if (shop.closed_at) {
        return "Hidden from customers. Open it to switch it back on.";
    }

    if (shop.approval_status === "suspended") {
        return shop.review_note?.trim()
            ? `Paused by us. ${shop.review_note.trim()}`
            : "Paused by us. Check your email for why.";
    }

    const live = shop.approval_status === "approved";

    if (!live) {
        const { done, total } = setupProgress(setupSteps(shop.setup));

        return `${done} of ${total} setup steps done`;
    }

    const offers = `${shop.liveOffers} live ${shop.liveOffers === 1 ? "offer" : "offers"}`;

    return `${offers} · ${shop.usedThisWeek} used this week`;
}

function pillFor(shop: Shop) {
    if (shop.closed_at) return "Closed for now";
    if (shop.approval_status === "suspended") return "Paused";
    if (shop.approval_status === "approved") return "Live";

    return "Still setting up";
}

// Where the card goes, and what its button says. A shop still being
// built opens on the next thing to do rather than on a dashboard of
// empty screens.
function openingFor(shop: Shop) {
    const live = shop.approval_status === "approved" || shop.closed_at;

    if (live) {
        return { href: `/business/${shop.id}`, action: "Open" };
    }

    const step = nextStep(setupFlowSteps(shop.setup));

    return {
        href: step ? `/business/setup/${shop.id}?step=${step.id}` : `/business/${shop.id}`,
        action: "Carry on",
    };
}

function ShopCard({ shop }: { shop: Shop }) {
    const quiet = Boolean(shop.closed_at) || shop.approval_status === "suspended";
    const accent = shop.bio_accent ?? BIO_DEFAULT_ACCENT;
    const { href, action } = openingFor(shop);
    const logo = storedImage(shop.logo_url);

    return (
        <li
            className={`group relative flex flex-col gap-5 rounded-[26px] p-6 transition hover:-translate-y-0.5 ${
                quiet ? "border-2 border-dashed border-white/20 bg-[#24221F]" : ""
            }`}
            // Its own colour, which is how a shop is told apart at a
            // glance. Ink on all eight (docs/restyle/DESIGN.md), and
            // inkOn() is the arithmetic that agrees rather than a rule
            // typed in beside it.
            style={quiet ? undefined : { backgroundColor: accent, color: inkOn(accent) }}
        >
            <div className="flex items-start justify-between gap-4">
                {logo ? (
                    <Image
                        src={logo}
                        alt=""
                        width={56}
                        height={56}
                        className="size-14 shrink-0 rounded-full border border-black/10 object-cover"
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className={`flex size-14 shrink-0 items-center justify-center rounded-full font-heading text-2xl font-extrabold ${
                            quiet ? "bg-white/10 text-brand-paper" : "bg-black/10"
                        }`}
                    >
                        {shop.name.charAt(0).toUpperCase()}
                    </span>
                )}

                <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        quiet ? "bg-white/10 text-brand-paper/80" : "bg-black/10"
                    }`}
                >
                    {pillFor(shop)}
                </span>
            </div>

            <div className="min-w-0">
                <h2 className="font-heading text-[26px] font-extrabold leading-[1.05] tracking-[-0.8px]">
                    {/* The whole card is the link. */}
                    <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
                        {shop.name}
                    </Link>
                </h2>

                {shop.handle && (
                    <p className={`mt-1 text-sm ${quiet ? "text-brand-paper/55" : "opacity-65"}`}>
                        @{shop.handle}
                    </p>
                )}
            </div>

            <p className={`text-sm leading-6 ${quiet ? "text-brand-paper/70" : "opacity-80"}`}>
                {lineFor(shop)}
            </p>

            <span
                className={`mt-auto inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
                    quiet ? "bg-brand-paper text-brand-ink" : "bg-brand-ink text-brand-paper"
                }`}
            >
                {action}
                <FiArrowRight aria-hidden="true" className="transition group-hover:translate-x-0.5" />
            </span>
        </li>
    );
}

function AddAnother() {
    return (
        <li className="group relative flex min-h-[220px] flex-col items-start justify-center gap-3 rounded-[26px] border-2 border-dashed border-white/20 p-6 transition hover:border-white/35">
            <span
                aria-hidden="true"
                className="flex size-12 items-center justify-center rounded-full bg-white/10"
            >
                <FiPlus className="size-5" />
            </span>

            <h2 className="font-heading text-[22px] font-extrabold tracking-[-0.6px]">
                <Link
                    href="/business/setup/new"
                    className="after:absolute after:inset-0 focus-visible:outline-none"
                >
                    Add another place
                </Link>
            </h2>

            <p className="text-sm leading-6 text-brand-paper/60">
                A second branch, or a different business altogether.
            </p>
        </li>
    );
}

// Each one has to be true today.
//
// The middle line used to say nothing was public until we had checked
// the page, usually the same day. That stopped being how it works in
// 20270409090000: a page with a description, an address and hours
// publishes itself, and we read it afterwards.
//
// The mockup words it "as soon as you finish the three questions",
// which assumes you already know which three. Nothing on this screen
// says, and somebody who has not started cannot know -- so it says
// what finishing means instead.
const promises = [
    "Free to start. No card needed.",
    "Your page goes live the moment you finish setting it up. No waiting on us.",
    "Add staff, more offers and a second place whenever you like.",
];

const firstSteps = (trialLength: string) => [
    {
        title: "Your page",
        description: "Name, handle and colour. One link for your Instagram bio.",
        note: null,
    },
    {
        title: "Your first offer",
        description: "Something small is plenty: a free side, a second coffee.",
        note: null,
    },
    {
        title: "A poster for your window",
        description: "People scan it, grab the offer and walk in.",
        note: null,
    },
    {
        title: "Your stamp card",
        description: "Stamps that live in their phone, so they come back.",
        note: `On Pro · free for ${trialLength}`,
    },
];

function NoShopYet({ firstName, trialLength }: { firstName: string | null; trialLength: string }) {
    return (
        // Two columns on anything wide enough, the cream card on the
        // right (docs/restyle/mockups/115). It wraps underneath on a
        // phone, which is what the mockup's own flex-wrap does.
        <div className="flex flex-wrap items-start gap-8">
            <div className="flex min-w-0 flex-[1.1_1_380px] flex-col gap-[22px]">
                <div className="flex flex-col gap-2">
                    <h1 className="font-heading text-[clamp(38px,5.4vw,56px)] font-extrabold leading-[0.95] tracking-[-1.8px]">
                        {firstName ? `Welcome, ${firstName}. ` : "Welcome. "}
                        Let&rsquo;s get your place on the street.
                    </h1>

                    <p className="text-[17px] leading-7 text-[#D9D4C8]">
                        Tell us what you do, where you are and when you&rsquo;re open, and
                        your page is live. The rest you can do with a coffee.
                    </p>
                </div>

                <div>
                    <Button variant="primary" render={<Link href="/business/setup/new" />} nativeButton={false}>
                        Set up my place
                    </Button>
                </div>

                <ul className="flex flex-col gap-2.5">
                    {promises.map((line) => (
                        <li key={line} className="flex items-start gap-2.5 text-[15px] leading-[1.4]">
                            {/* A filled lime disc, which is the same tick
                                the stamp card fills in. */}
                            <span
                                aria-hidden="true"
                                className="mt-px flex size-[22px] shrink-0 items-center justify-center rounded-full bg-brand-accent"
                            >
                                <FiCheck className="size-3 stroke-[4] text-brand-on-accent" />
                            </span>
                            {line}
                        </li>
                    ))}
                </ul>

                {/* The mockup offers "Been sent a preview of your shop?
                    Claim it here" here. Left out on purpose: the only
                    way in is /business/preview/<token>, and the token is
                    in their email. There is no page to send somebody who
                    has not got the link, so the line would be an
                    invitation to nowhere. */}
                <p className="text-[15px] text-[#D9D4C8]">
                    Been invited to join a team? Open the link in your invitation email.
                </p>
            </div>

            <section className="flex min-w-0 flex-[1_1_380px] flex-col rounded-[26px] bg-brand-paper p-[26px] text-brand-ink">
                <h2 className="mb-2 font-heading text-[26px] font-extrabold leading-none tracking-[-0.6px]">
                    From sign-up to your first regulars
                </h2>

                <ol className="flex flex-col">
                    {firstSteps(trialLength).map((step, index) => (
                        <li
                            key={step.title}
                            className="flex items-start gap-3.5 border-t border-[#CFC8B8] py-3.5"
                        >
                            {/* Dashed, like a stamp not yet collected
                                (docs/restyle/DESIGN.md). */}
                            <span
                                aria-hidden="true"
                                className="flex size-[34px] shrink-0 items-center justify-center rounded-full border-[3px] border-dashed border-brand-ink text-sm font-semibold"
                            >
                                {index + 1}
                            </span>

                            <div className="flex min-w-0 flex-col">
                                <p className="font-heading text-lg font-extrabold tracking-[-0.4px]">
                                    {step.title}
                                </p>
                                <p className="mt-1 text-sm leading-6 text-[#4F4A42]">
                                    {step.description}
                                </p>
                                {step.note && (
                                    // Ink pill, lime text
                                    // (docs/restyle/mockups/115), which is
                                    // the one place lime is text: on ink it
                                    // reads, and DESIGN.md allows it there.
                                    <span className="mt-2 inline-flex self-start rounded-full bg-brand-ink px-2 py-[3px] text-[11px] font-semibold uppercase tracking-[1px] text-brand-accent">
                                        {step.note}
                                    </span>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>
            </section>
        </div>
    );
}

async function ChooserContent() {
    await connection();

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        // The chooser itself, which is where they were (L12).
        redirect("/login?next=/business/dashboard");
    }

    const { data: memberships, error } = await supabase
        .from("business_members")
        .select(
            `
                role,
                businesses (
                    id,
                    name,
                    logo_url,
                    bio_accent,
                    description,
                    approval_status,
                    closed_at,
                    review_note,
                    review_requested_at,
                    handle_chosen_at,
                    bio_link_copied_at,
                    business_handles ( handle, is_current ),
                    business_previews ( claimed_at )
                )
            `,
        )
        .eq("user_id", user.id);

    const profile = profileFromUser(
        user,
        (path) => supabase.storage.from("profile-images").getPublicUrl(path).data.publicUrl,
    );

    if (error) {
        // No list, so no five situations to build one from: the menu
        // falls back to its plain form rather than guessing that they
        // run nothing and offering them a free page.
        return (
            <Frame menu={<UserMenu user={profile} area="business" signOutRedirect="/" look="ring" />}>
                <Alert kind="error">
                    <AlertTitle>Unable to load your places</AlertTitle>
                    <AlertDescription>Please refresh the page and try again.</AlertDescription>
                </Alert>
            </Frame>
        );
    }

    // A preview nobody has claimed is managed on the lead, not here:
    // listing it would bury the shops they actually run.
    const seats = (memberships ?? []) as unknown as Membership[];

    const mine = placesYouRun(seats)
        .map((seat) => ({
            role: seat.role,
            row: (Array.isArray(seat.businesses) ? seat.businesses[0] : seat.businesses) as Row,
        }))
        .filter((one): one is { role: string; row: Row } => Boolean(one.row?.name));

    const rows: Row[] = mine.map((one) => one.row);

    // The same menu the marketing header shows, built from the same
    // five situations (docs/ACCOUNT-MENU.md, mockup 123). It used to
    // be the older two-list menu, whose first row was "Business
    // dashboard" -- the page you are already standing on.
    const [{ count: cardsHeld }, { count: vouchersHeld }] = await Promise.all([
        supabase.from("stamp_cards").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase
            .from("offer_redemptions")
            .select("id", { count: "exact", head: true })
            .eq("user_id", user.id),
    ]);

    const menu = (
        <UserMenu
            user={profile}
            area="business"
            signOutRedirect="/"
            look="ring"
            situation={{
                shops: mine.map((one) => ({
                    id: one.row.id,
                    name: one.row.name,
                    role: one.role,
                    handle:
                        (one.row.business_handles ?? []).find((handle) => handle.is_current)?.handle ??
                        null,
                    stillSettingUp:
                        one.row.approval_status === "pending" && !one.row.review_requested_at,
                })),
                holdsCards: (cardsHeld ?? 0) > 0,
                holdsVouchers: (vouchersHeld ?? 0) > 0,
            }}
        />
    );

    const fullName =
        typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";
    const firstName = fullName.split(" ")[0] || null;

    if (rows.length === 0) {
        return (
            <Frame menu={menu}>
                <NoShopYet firstName={firstName} trialLength={freeFor(await trialOnOffer())} />
            </Frame>
        );
    }

    // One shop is not a choice: its overview is their dashboard.
    if (rows.length === 1) {
        redirect(`/business/${rows[0].id}`);
    }

    const today = new Date().toISOString().slice(0, 10);
    const weekAgo = daysAgo(7);

    const shops: Shop[] = await Promise.all(
        rows.map(async (row) => {
            const [
                { count: liveOffers },
                { count: usedThisWeek },
                { count: locations },
                { count: hours },
                { count: posters },
                { count: offers },
            ] = await Promise.all([
                supabase
                    .from("offers")
                    .select("id", { count: "exact", head: true })
                    .eq("business_id", row.id)
                    .eq("approval_status", "approved")
                    // Neither pause counts as live. The picker said "1
                    // live offer" about one nobody could claim -- the
                    // business's own switch or the one a downgrade sets
                    // (M13).
                    .is("paused_at", null)
                    .is("plan_paused_at", null)
                    .is("draft_at", null)
                    .or(stillRunning(today)),
                supabase
                    .from("offer_redemptions")
                    .select("id, offers!inner ( business_id )", { count: "exact", head: true })
                    .eq("offers.business_id", row.id)
                    .gte("redeemed_at", weekAgo),
                supabase
                    .from("business_locations")
                    .select("id", { count: "exact", head: true })
                    .eq("business_id", row.id),
                supabase
                    .from("business_hours")
                    .select("id", { count: "exact", head: true })
                    .eq("business_id", row.id),
                // Printed, not made: a code in the dashboard has never
                // been in a window.
                supabase
                    .from("qr_codes")
                    .select("id", { count: "exact", head: true })
                    .eq("business_id", row.id)
                    .is("archived_at", null)
                    .not("poster_printed_at", "is", null),
                supabase
                    .from("offers")
                    .select("id", { count: "exact", head: true })
                    .eq("business_id", row.id),
            ]);

            return {
                ...row,
                handle: (row.business_handles ?? []).find((one) => one.is_current)?.handle ?? null,
                liveOffers: liveOffers ?? 0,
                usedThisWeek: usedThisWeek ?? 0,
                // The same eight the checklist works down, read the same
                // way (lib/setup-steps.ts), so this screen and Today
                // never disagree about how far along a shop is.
                setup: {
                    choseHandle: Boolean(row.handle_chosen_at),
                    choseColour: Boolean(row.bio_accent),
                    hasLogo: Boolean(row.logo_url),
                    hasDescription: Boolean(row.description?.trim()),
                    hasAddress: Boolean(locations),
                    hasHours: Boolean(hours),
                    copiedLink: Boolean(row.bio_link_copied_at),
                    hasOffer: Boolean(offers),
                    hasPoster: Boolean(posters),
                    sentForReview:
                        Boolean(row.review_requested_at) || row.approval_status === "approved",
                },
            };
        }),
    );

    return (
        <Frame menu={menu}>
            <h1 className="font-heading text-[clamp(32px,5vw,46px)] font-extrabold leading-[0.98] tracking-[-1.4px]">
                {firstName ? `Good to see you, ${firstName}.` : "Good to see you."}
            </h1>

            <p className="mt-3 text-lg text-brand-paper/70">Which one are you working on?</p>

            <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {shops.map((shop) => (
                    <ShopCard key={shop.id} shop={shop} />
                ))}

                <AddAnother />
            </ul>
        </Frame>
    );
}

export default function BusinessDashboardPage() {
    return (
        <Suspense fallback={<LoadingState />}>
            <ChooserContent />
        </Suspense>
    );
}

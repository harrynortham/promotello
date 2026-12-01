import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { FiArrowRight, FiPrinter } from "react-icons/fi";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FormAndPreviewLoading } from "@/components/dashboard-skeletons";
import { businessHasPro, hasEverSubscribed } from "@/lib/billing";
import { readStarter, starterToShow } from "@/lib/starter";
import { freeFor } from "@/lib/billing";
import { trialOnOffer } from "@/lib/founding-places";
import { CardsAtAGlance, type CardAtAGlance } from "./cards-at-a-glance";
import { createClient } from "@/utils/supabase/server";
import { StampCardHowItWorks } from "./how-it-works";
import { StampCardCardBuilder } from "./program-form";

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<{
        error?: string;
        saved?: string;
        closed?: string;
        reopened?: string;
        // One page each, because the two lists are read for different
        // reasons and nobody wants the other one jumping.
        collecting?: string;
        issued?: string;
    }>;
};

type StampCardCardRow = {
    id: string;
    program_id: string;
    card_code: string;
    stamps: number;
    rewards_redeemed: number;
    created_at: string;
    last_stamped_at: string | null;
    finished_at: string | null;
};

type Program = {
    id: string;
    name: string;
    closed_at: string | null;
    stamps_required: number;
    reward: string;
    terms: string | null;
    is_active: boolean;
    card_colour: string | null;
    card_header: string | null;
    card_accent: string | null;
    stamp_icon: string | null;
};

const errorMessages: Record<string, string> = {
    invalid: "Choose between 3 and 20 stamps and describe the reward in 2 to 80 characters.",
    pro: "Stamp cards are part of Pro. Upgrade to start a stamp card.",
    save: "We couldn't save the stamp card. Please try again.",
    name: "You have had a card with that name before, so this one needs a different name — even a closed card keeps hold of its own.",
    frozen: "Customers are collecting that card, so its stamps and reward stay as they are. Start a new card to change the deal.",
    code: "That doesn't look like a card code. Codes are 10 letters and numbers.",
    another: "Another card is on offer, and only one at a time can take new joiners. Stop handing that one out first.",
};


// A page of a list, and what to say underneath it. Both lists on this
// page are short enough to hold in memory — the stats above them are
// counted from the same rows — so this is about what a person can read
// at once, not about what the database hands back.
const PER_PAGE = { collecting: 5, issued: 10 };

function pageOf<Row>(rows: Row[], requested: string | undefined, size: number) {
    const totalPages = Math.max(1, Math.ceil(rows.length / size));
    const asked = Number(requested ?? "1");
    const page = Number.isInteger(asked) && asked >= 1 && asked <= totalPages ? asked : 1;

    return { page, totalPages, rows: rows.slice((page - 1) * size, page * size) };
}

// Prev and next, with the other list's page carried along so moving
// down one doesn't reset the other.
function Pager({
    label,
    basePath,
    param,
    page,
    totalPages,
    keep,
}: {
    label: string;
    basePath: string;
    param: "collecting" | "issued";
    page: number;
    totalPages: number;
    keep: string;
}) {
    if (totalPages <= 1) return null;

    const href = (to: number) => `${basePath}?${param}=${to}${keep}#${param}`;

    return (
        <nav aria-label={label} className="mt-5 flex items-center justify-between gap-3">
            {page > 1 ? (
                <Button render={<Link href={href(page - 1)} />} nativeButton={false} variant="outline" size="sm">
                    Previous
                </Button>
            ) : (
                <span />
            )}

            <span className="text-sm text-[#A8A39A]">
                Page {page} of {totalPages}
            </span>

            {page < totalPages ? (
                <Button render={<Link href={href(page + 1)} />} nativeButton={false} variant="outline" size="sm">
                    Next
                </Button>
            ) : (
                <span />
            )}
        </nav>
    );
}


async function StampCardContent({ params, searchParams }: PageProps) {
    await connection();

    const [{ businessId }, { error, saved, closed, reopened, collecting, issued }] = await Promise.all([
        params,
        searchParams,
    ]);
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login?next=/business/dashboard");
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

    const canManage = ["owner", "admin"].includes(membership.role);

    const [{ data: programs }, { data: business }, hasPro, trialSpent, starter, { data: cardPosters }] = await Promise.all([
        supabase
            .from("stamp_card_programs")
            .select("id, name, closed_at, stamps_required, reward, terms, is_active, card_colour, card_header, card_accent, stamp_icon")
            .eq("business_id", businessId)
            .order("is_active", { ascending: false })
            .order("created_at", { ascending: true }),
        supabase
            .from("businesses")
            .select("name, logo_url, slug, approval_status")
            .eq("id", businessId)
            .maybeSingle(),
        businessHasPro(supabase, businessId),
        // One trial per business: "free for 30 days" is not on offer to
        // somebody who has already had theirs.
        hasEverSubscribed(supabase, businessId),

        // The card we drew in their preview email. Used only as the
        // starting state of a first card (docs/LAUNCH-FUNNEL.md).
        readStarter(supabase, businessId),

        // Posters pointing at a card of theirs. A card with none is only
        // reachable from the business page, which for a shop that joined
        // last week is close to nobody — so the card that was supposed to
        // bring people back cannot be joined by anyone who has not already
        // found them.
        supabase
            .from("qr_codes")
            .select("stamp_card_program_id")
            .eq("business_id", businessId)
            .is("archived_at", null)
            .not("stamp_card_program_id", "is", null),
    ]);

    const { data: glance } = await supabase.rpc("business_stamp_cards", {
        requested_business_id: businessId,
    });

    const atAGlance = ((glance?.cards ?? []) as CardAtAGlance[]);

    const allCards = (programs ?? []) as Program[];

    const fromEmail = starterToShow(starter, {
        // Only this half matters here; the offer has its own page.
        hasOffer: true,
        hasStampCard: allCards.length > 0,
    });
    // One card is on offer. The others are cards people are still
    // finishing: closed to new joiners, stamped until their holders are
    // done, because a card in someone's wallet is a promise.
    const program = allCards.find((card) => card.is_active && !card.closed_at) ?? null;
    // Whether a poster opens the card they are handing out. Posters left
    // pointing at a card they have since closed do not count: the card on
    // offer is the one that needs a way in.
    const pointedAtCard = (cardPosters ?? []).some(
        (poster) => poster.stamp_card_program_id === program?.id,
    );
    const stillCollecting = allCards.filter((card) => card.id !== program?.id);
    const collectingPage = pageOf(stillCollecting, collecting, PER_PAGE.collecting);

    let cardList: StampCardCardRow[] = [];

    if (allCards.length > 0) {
        const { data: holders } = await supabase
            .from("stamp_cards")
            .select("id, program_id, card_code, stamps, rewards_redeemed, created_at, last_stamped_at, finished_at")
            .in("program_id", allCards.map((card) => card.id))
            .order("created_at", { ascending: false });

        cardList = (holders ?? []) as StampCardCardRow[];


    }

    const issuedPage = pageOf(cardList, issued, PER_PAGE.issued);
    const basePath = `/business/${businessId}/stamp-card`;

    return (
        <div className="text-brand-paper">
            <div>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex flex-col gap-2">
                        <h1 className="m-0 font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                            Reward your regulars
                        </h1>
                        <p className="max-w-2xl text-[15px] leading-[1.5] text-[#A8A39A]">
                            A digital stamp card customers keep on their phone.
                            Staff scan the customer&apos;s card to add a stamp,
                            so nobody can stamp their own.
                        </p>
                    </div>

                    {/* Stacked on a phone, the guide under "How it
                        works"; side by side on anything wider, with the
                        guide to its left — which is what the reversed row
                        is for. */}
                    <div className="flex shrink-0 flex-col items-stretch gap-2 sm:flex-row-reverse sm:items-center sm:gap-3">
                        <StampCardHowItWorks />

                        {/* For whoever is on the counter rather than on
                            this page: one sheet, printed once, stuck up. */}
                        <Button
                            render={<Link href={`/staff-guide/${businessId}`} />}
                            nativeButton={false}
                            variant="ghost"
                            size="lg"
                        >
                            <FiPrinter aria-hidden="true" />
                            Print the staff guide
                        </Button>
                    </div>
                </div>

                {error && errorMessages[error] && (
                    <Alert kind="error" className="mt-8">
                        <AlertTitle>Something went wrong</AlertTitle>
                        <AlertDescription>{errorMessages[error]}</AlertDescription>
                    </Alert>
                )}

                {saved && !error && (
                    <Alert kind="success" className="mt-8">
                        <AlertTitle>Stamp card saved</AlertTitle>
                        {/* The business page is the quiet half of this: it
                            reaches people already looking us up. A poster
                            by the counter reaches the ones standing in front
                            of the staff, which is where a stamp card is
                            actually handed out — so the moment the card
                            exists is the moment to say so. */}
                        <AlertDescription>
                            <p>
                                Customers can join it from your business page. The poster is
                                how most will: one by the counter, pointed at this card, and a
                                scan puts it straight on their phone.
                            </p>

                            <Button
                                render={<Link href={`/business/${businessId}/posters/new?for=stampCard`} />}
                                nativeButton={false}
                                size="sm"
                                className="mt-4 bg-brand-ink text-white hover:bg-brand-ink/90"
                            >
                                Make a poster for this card
                                <FiArrowRight aria-hidden="true" />
                            </Button>
                        </AlertDescription>
                    </Alert>
                )}

                {closed && !error && (
                    <Alert kind="warning" className="mt-8">
                        <AlertTitle>That card is no longer handed out</AlertTitle>
                        <AlertDescription>
                            Nobody new can join it. The customers holding one finish it
                            and claim their reward once, then move to the card you hand
                            out next. You can hand this one out again from the card itself.
                        </AlertDescription>
                    </Alert>
                )}

                {reopened && !error && (
                    <Alert kind="success" className="mt-8">
                        <AlertTitle>That card is on offer again</AlertTitle>
                        <AlertDescription>
                            It is back on your business page and customers can join it.
                            Anyone who finished it while it was closed is collecting on
                            it again.
                        </AlertDescription>
                    </Alert>
                )}

                {!program ? (
                    canManage ? (
                        <StampCardCardBuilder
                            businessId={businessId}
                            businessName={business?.name ?? "Your business"}
                            businessLogoUrl={business?.logo_url ?? null}
                            suggested={fromEmail.card}
                            program={null}
                            submitLabel="Start stamp card"
                            locked={!hasPro}
                            trialLength={freeFor(await trialOnOffer())}
                trialSpent={trialSpent}
                        />
                    ) : (
                        <p className="mt-8 text-[#A8A39A]">Ask a business owner or admin to set up the stamp card.</p>
                    )
                ) : (
                    <>
                    </>
                )}

                {/* A card that outlived the plan that bought it. The
                    builder's locked state only covers a business with no
                    card at all, so this one fell through every branch and
                    the page read as though nothing had changed —
                    "On offer", a member count, and a stamp box that works.
                    A business wondering why nobody new is joining looks
                    here first. */}
                {program && !hasPro && canManage && (
                    <Alert kind="plan" className="mt-8">
                        <AlertTitle>Your card is closed to new customers</AlertTitle>

                        <AlertDescription>
                            A stamp card is part of Pro. Everyone already collecting
                            keeps their stamps and you can carry on stamping them —
                            but nobody new can join until you are back on Pro.
                        </AlertDescription>

                        <AlertAction>
                            <Link href={`/business/${businessId}/billing`}>See the plans</Link>
                        </AlertAction>
                    </Alert>
                )}

                {/* A card on offer that no poster opens. Not an error:
                    somebody scanning any poster of theirs lands on the
                    business page, where this card is there to join. A
                    poster aimed at the card is a shorter walk — the card
                    goes straight onto the phone — which is what this
                    says, rather than pretending there is no way in.

                    Keyed on a poster existing rather than being printed,
                    so it goes the moment they make one; the dashboard
                    checklist carries it from there to the printer. */}
                {program && hasPro && !pointedAtCard && !saved && canManage && (
                    <Alert kind="info" className="mt-8">
                        <AlertTitle>No poster opens this card yet</AlertTitle>

                        <AlertDescription>
                            <p className="text-brand-ink/75">
                                A poster aimed at the card puts it straight on a
                                customer&rsquo;s phone while they are standing at the
                                counter. Without one they have to find your page first,
                                which is a longer walk and most people don&rsquo;t take it.
                            </p>

                            <Button
                                render={<Link href={`/business/${businessId}/posters/new?for=stampCard`} />}
                                nativeButton={false}
                                size="sm"
                                className="mt-4 bg-brand-ink text-white hover:bg-brand-ink/90"
                            >
                                Make a poster for this card
                                <FiArrowRight aria-hidden="true" />
                            </Button>
                        </AlertDescription>
                    </Alert>
                )}

                {/* Everything the business has, not only what it is
                    handing out: with every card closed there is still a
                    code to look up, numbers to read, and a card to put
                    back on offer. */}
                {allCards.length > 0 && (
                    <section className="mt-10">
                        <CardsAtAGlance
                            businessId={businessId}
                            businessName={business?.name ?? "Your place"}
                            cards={atAGlance}
                            canManage={canManage}
                            takingJoiners={hasPro}
                        />

                        {/* Scanning lives on Home now (mockups 128 to
                            130). A person with a customer in front of
                            them should not be on the page that is
                            mostly history. */}
                        <p className="mt-6 text-[13px] text-[#A8A39A]">
                            Need to stamp a card?{" "}
                            <Link
                                href={`/business/${businessId}?scan=1`}
                                className="underline underline-offset-4"
                            >
                                Go to Home
                            </Link>
                            .
                        </p>
                    </section>
                )}

                {cardList.length > 0 && (
                    <section id="issued" className="mt-10 scroll-mt-24">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <h3 className="text-lg font-semibold">Stamp cards issued</h3>

                                <p className="mt-1 max-w-2xl text-sm text-[#A8A39A]">
                                    Every card a customer is carrying, on any of your
                                    cards, with how far along it is. The code is what
                                    they show you to be stamped.
                                </p>
                            </div>

                            <p className="text-sm text-[#A8A39A]">
                                {cardList.length} {cardList.length === 1 ? "card" : "cards"}
                            </p>
                        </div>

                        <Card className="mt-4 border-[#3A3731]">
                            <CardContent>
                            <ul className="divide-y divide-brand-ink/10">
                                {issuedPage.rows.map((card) => {
                                    // The card it is on, which is not
                                    // always the one being handed out:
                                    // a business sees out every closed
                                    // card its customers still hold.
                                    const its = allCards.find((one) => one.id === card.program_id);
                                    const finished = card.finished_at !== null;
                                    const complete = !finished && card.stamps >= (its?.stamps_required ?? 0);

                                    return (
                                        <li
                                            key={card.id}
                                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
                                        >
                                            <div className="flex flex-wrap items-center gap-3">
                                                <span className="font-mono text-sm font-semibold tracking-[0.15em]">
                                                    {card.card_code}
                                                </span>

                                                {complete && (
                                                    <span className="rounded-full bg-brand-accent/10 px-2.5 py-0.5 text-xs font-semibold text-brand-accent-text">
                                                        Reward ready
                                                    </span>
                                                )}

                                                {finished && (
                                                    <span className="rounded-full bg-brand-ink/5 px-2.5 py-0.5 text-xs font-semibold text-[#A8A39A]">
                                                        Finished
                                                    </span>
                                                )}

                                                {/* Which of them it is on, once there is
                                                    more than one to be on. */}
                                                {allCards.length > 1 && its && (
                                                    <span className="text-xs text-[#A8A39A]">{its.name}</span>
                                                )}

                                                {card.rewards_redeemed > 0 && (
                                                    <span className="text-xs text-[#A8A39A]">
                                                        {card.rewards_redeemed} redeemed
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#A8A39A]">
                                                <span className="font-medium text-brand-ink">
                                                    {card.stamps} of {its?.stamps_required ?? "?"} stamps
                                                </span>

                                                <span className="text-xs">
                                                    Issued {new Date(card.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                                                </span>

                                                {/* The card itself, and the stamp button with
                                                    it: the same page their phone's QR opens. */}
                                                <Button
                                                    render={<Link href={`/stamp/${card.card_code}`} />}
                                                    nativeButton={false}
                                                    variant="outline"
                                                    size="sm"
                                                >
                                                    Show card
                                                </Button>
                                            </div>
                                        </li>
                                    );
                                })}
                                </ul>

                                <Pager
                                    label="Stamp cards issued"
                                    basePath={basePath}
                                    param="issued"
                                    page={issuedPage.page}
                                    totalPages={issuedPage.totalPages}
                                    keep={collectingPage.page > 1 ? `&collecting=${collectingPage.page}` : ""}
                                />
                            </CardContent>
                        </Card>
                    </section>
                )}
            </div>
        </div>
    );
}

export default function StampCardPage(props: PageProps) {
    return (
        <Suspense fallback={<FormAndPreviewLoading />}>
            <StampCardContent {...props} />
        </Suspense>
    );
}

import { requireManager } from "@/lib/manager-only";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormAndPreviewLoading } from "@/components/dashboard-skeletons";
import { businessHasPro } from "@/lib/billing";
import { CardsAtAGlance, type CardAtAGlance } from "./cards-at-a-glance";
import { createClient } from "@/utils/supabase/server";
import { CardsIssued } from "./cards-issued";
import { HelpingPanels } from "./helping-panels";
import { NoCardYet } from "./no-card-yet";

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
                <Button render={<Link href={href(page - 1)} />} nativeButton={false} variant="onInk" size="sm">
                    Previous
                </Button>
            ) : (
                <span />
            )}

            <span className="text-sm text-[#A8A39A]">
                Page {page} of {totalPages}
            </span>

            {page < totalPages ? (
                <Button render={<Link href={href(page + 1)} />} nativeButton={false} variant="onInk" size="sm">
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

    // A member of the team has Home and "Used and stamped" and nothing
    // else (docs/ACCOUNT-MENU.md). The rail draws none of this, but the
    // address worked, and RLS then refused every write in silence (M8).
    await requireManager(supabase, businessId, user.id);

    const canManage = ["owner", "admin"].includes(membership.role);

    const [{ data: programs }, { data: business }, hasPro, { data: cardPosters }] = await Promise.all([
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
                            Stamp card
                        </h1>
                        {/* The line under the heading changes with the
                            state: 151 sells the idea to a business that
                            has never had a card, and 94, 152 and 153 --
                            which all have one -- answer the question
                            that comes next instead. */}
                        <p className="m-0 max-w-[640px] text-[17px] leading-[1.5] text-[#D9D4C8]">
                            {allCards.length === 0
                                ? "Reward the people who keep coming back."
                                : "One card on offer at a time. Older cards keep working for the people already holding them."}
                        </p>
                    </div>

                    {/* Mockups 94 and 152: a lime "Start a new card" at
                        the end of the header row, shown once there is a
                        card to replace. With none, 151's panel carries
                        its own, and with none on offer, 153's does. */}
                    {program && canManage && (
                        <Button variant="primary" className="shrink-0" render={<Link href={`${basePath}/new`} />} nativeButton={false}>
                            Start a new card
                        </Button>
                    )}
                </div>

                {error && errorMessages[error] && (
                    <Alert kind="error" className="mt-8">
                        <AlertTitle>That didn&apos;t work</AlertTitle>
                        <AlertDescription>{errorMessages[error]}</AlertDescription>
                    </Alert>
                )}

                {/* Saved and kept. Not "on offer": nobody can see it,
                    and the panel under this one says so. The way out is
                    the thing it needs, which is being handed out. */}
                {saved === "later" && !error && (
                    <Alert kind="success" className="mt-8">
                        <AlertTitle>Your stamp card is saved</AlertTitle>

                        <AlertDescription>
                            <p>
                                Nobody can see it yet. Hand it out when you&apos;re ready and
                                customers can start collecting from their next visit.
                            </p>
                        </AlertDescription>
                    </Alert>
                )}

                {saved === "1" && !error && (
                    <Alert kind="success" className="mt-8">
                        <AlertTitle>Your stamp card is on offer</AlertTitle>
                        {/* The page is the quiet half of this: it reaches
                            people already looking us up. A poster reaches
                            the ones in front of the staff, which is where a
                            stamp card is actually handed out -- so the
                            moment the card exists is the moment to say so. */}
                        <AlertDescription>
                            <p>
                                Customers can add it from your page. Most will from a
                                poster: one where people pay, and a scan puts the card
                                straight on their phone.
                            </p>

                        </AlertDescription>

                        <AlertAction>
                            <Link href={`/business/${businessId}/posters/new?for=stamp_card`}>
                                Make a poster for this card
                            </Link>
                        </AlertAction>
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

                {/* No card at all, which is not the same as none on
                    offer: a business whose only card is closed has had
                    one, and mockup 153 speaks to it instead. */}
                {allCards.length === 0 ? (
                    canManage ? (
                        <NoCardYet
                            businessId={businessId}
                            businessName={business?.name ?? "Your business"}
                            businessLogoUrl={business?.logo_url ?? null}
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
                            <p>
                                A poster aimed at the card puts it straight on a
                                customer&rsquo;s phone while they&rsquo;re paying. Without
                                one they have to find your page first.
                            </p>

                        </AlertDescription>

                        <AlertAction>
                            <Link href={`/business/${businessId}/posters/new?for=stamp_card`}>
                                Make a poster for this card
                            </Link>
                        </AlertAction>
                    </Alert>
                )}

                {/* Everything the business has, not only what it is
                    handing out: with every card closed there is still a
                    code to look up, numbers to read, and a card to put
                    back on offer. */}
                {allCards.length > 0 && (
                    <section className="mt-10 flex flex-col items-start gap-[18px] lg:grid lg:grid-cols-[minmax(0,1fr)_366px]">
                      <div className="w-full">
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
                      </div>

                      {/* Mockups 152 and 153: swapping cards and the
                          printed sheet, down the right of the card on a
                          desktop. On a phone 156 puts them last, under
                          the issued list, which is why this is one grid
                          and not three stacked sections. */}
                      <div className="order-last w-full lg:order-none">
                        <HelpingPanels businessId={businessId} hasCard />
                      </div>

                      {cardList.length > 0 && (
                        <section id="issued" className="w-full scroll-mt-24 lg:col-span-2">
                        <CardsIssued
                            total={cardList.length}
                            cards={issuedPage.rows.map((card) => ({
                                id: card.id,
                                card_code: card.card_code,
                                stamps: card.stamps,
                                rewards_redeemed: card.rewards_redeemed,
                                created_at: card.created_at,
                                finished_at: card.finished_at,
                                required:
                                    allCards.find((one) => one.id === card.program_id)
                                        ?.stamps_required ?? 0,
                            }))}
                            pager={
                                <Pager
                                    label="Stamp cards issued"
                                    basePath={basePath}
                                    param="issued"
                                    page={issuedPage.page}
                                    totalPages={issuedPage.totalPages}
                                    keep={
                                        collectingPage.page > 1
                                            ? `&collecting=${collectingPage.page}`
                                            : ""
                                    }
                                />
                            }
                        />
                        </section>
                      )}
                    </section>
                )}

                {/* Mockup 151: with no card yet, how it works and the
                    printed sheet run across the foot. With one, they
                    are up beside the card instead and say something
                    else -- see HelpingPanels. */}
                {allCards.length === 0 && (
                    <HelpingPanels businessId={businessId} hasCard={false} />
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

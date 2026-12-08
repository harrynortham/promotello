import { Suspense } from "react";
import { stillRunning } from "@/lib/offers";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { PostersLoading } from "@/components/dashboard-skeletons";
import { REVIEW_POSTER_LIMIT, businessHasPro } from "@/lib/billing";
import { followPromises } from "@/lib/follow-promises";
import { qrLink, qrSvg } from "@/lib/qr";
import { requestOrigin } from "@/lib/request-origin";
import { createClient } from "@/utils/supabase/server";
import { qrTarget, todayInUk, type QrStampCardProgram, type QrOffer } from "@/lib/qr-target";
import { restoreQrCode } from "./actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { freeFor } from "@/lib/billing";
import { trialOnOffer } from "@/lib/founding-places";
import { PosterList, type PosterRow } from "./poster-list";
import { Button } from "@/components/ui/button";

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<{
        error?: string;
        created?: string;
        pointed?: string;
        restored?: string;
        restyled?: string;
        // "stamp_card", or an offer's id: what the business said it wanted a
        // poster for on the way here. Sent by the stamp card page, the
        // dashboard checklist and the screen after a new offer.
        for?: string;
    }>;
};

type QrCode = {
    id: string;
    code: string;
    label: string;
    created_at: string;
    archived_at: string | null;
    former_target: string | null;
    poster_layout: string | null;
    poster_size: string | null;
    follows: boolean | null;
    reviews: boolean | null;
    stamp_card_program_id: string | null;
    offers: QrOffer | QrOffer[] | null;
    stamp_card_programs: QrStampCardProgram | QrStampCardProgram[] | null;
};

// PostgREST gives an embedded row either way round depending on the join.
function one<T>(value: T | T[] | null | undefined): T | null {
    if (Array.isArray(value)) return value[0] ?? null;
    return value ?? null;
}

const errorMessages: Record<string, string> = {
    label: "Give the poster a name between 2 and 60 characters, like “Front window”.",
    limit: "The Free plan includes 1 poster. Upgrade to Pro for one in every spot.",
    review_limit: `${REVIEW_POSTER_LIMIT} review posters is the limit: one for the window, one by the door, one for a table.`,
    approval: "A poster can be made once your page is approved. We check every new business, usually the same day.",
    create: "We couldn't make that poster. Please try again.",
    delete: "We couldn't retire that poster. Please try again.",
    point: "We couldn't point that poster somewhere else. Please try again.",
    restore: "We couldn't bring that poster back. Please try again.",
};


function scanWindows() {
    const now = Date.now();

    return {
        since30: new Date(now - 30 * 86_400_000).toISOString(),
        since7: new Date(now - 7 * 86_400_000).toISOString(),
        today: todayInUk(new Date(now)),
    };
}

// What a code opens, as a phrase that reads inside a sentence. The list
// below says the same thing in its own shape; this is the one place
// those words are chosen.
function describeTarget(target: ReturnType<typeof qrTarget>) {
    if (target.kind === "offer" && target.name) {
        return `your “${target.name}” offer`;
    }

    if (target.kind === "card") {
        return "your stamp card, ready to join";
    }

    if (target.kind === "follow") {
        return "a follow — one scan and they are on your list";
    }

    if (target.kind === "review") {
        return "your Google reviews, ready to write one";
    }

    return "your business page";
}

async function QrContent({ params, searchParams }: PageProps) {
    await connection();

    const [{ businessId }, { error, created, pointed, restored, restyled, for: openOn }] = await Promise.all([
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
        .select("role, businesses ( name )")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership) {
        notFound();
    }

    // Not requireManager(): posters are the documented exception.
    // docs/ACCOUNT-MENU.md -- "a member prints one again, and does not
    // point it somewhere else, change its look or take it down" -- so
    // the list and the print screen are theirs to use, and the three
    // that change a poster turn them away on their own routes. The
    // canManage flag below is what draws the difference.
    //
    // I guarded this page in M8 and broke that; the poster role test
    // caught it.

    const canManage = ["owner", "admin"].includes(membership.role);
    const { since30, since7, today } = scanWindows();

    const [{ data: codes }, { data: offers }, { data: business }, { data: stampCard }, hasPro, origin, promises] = await Promise.all([
        supabase
            .from("qr_codes")
            .select(
                "id, code, label, created_at, archived_at, former_target, poster_layout, poster_size, follows, reviews, stamp_card_program_id, offers ( title, discount, approval_status, expires_at, paused_at, plan_paused_at ), stamp_card_programs ( name, is_active, closed_at )",
            )
            .eq("business_id", businessId)
            // Retired codes come too: the poster is still in a window, so
            // it still resolves and still counts, and the business is the
            // only one who can take it down.
            .order("created_at", { ascending: true }),
        supabase
            .from("offers")
            .select("id, title, discount, description, approval_status")
            .eq("business_id", businessId)
            .in("approval_status", ["approved", "pending"])
            .or(stillRunning(today))
            .is("plan_paused_at", null)
            .order("created_at", { ascending: false }),
        supabase
            .from("businesses")
            .select("name, slug, logo_url, approval_status, google_review_url, business_locations ( region, city )")
            .eq("id", businessId)
            .maybeSingle(),
        // The card being handed out, for a poster by the till.
        supabase
            .from("stamp_card_programs")
            .select("id, name, stamps_required, reward, terms, card_colour, card_header, card_accent, stamp_icon")
            .eq("business_id", businessId)
            .eq("is_active", true)
            .is("closed_at", null)
            .maybeSingle(),
        businessHasPro(supabase, businessId),
        requestOrigin(),
        followPromises(businessId),
    ]);

    const allCodes = (codes ?? []) as unknown as QrCode[];
    // The poster just made, so the message can name it rather than say
    // that something happened. Older links carry "1" and still work.
    const madeCode = created ? allCodes.find((code) => code.id === created) ?? null : null;
    const qrCodes = allCodes.filter((code) => !code.archived_at);
    const codeIds = allCodes.map((code) => code.id);

    // Recent scans for the 7 and 30 day counts, plus an all-time count per code.
    // Team-only, so this is the business reading its own row.

    const [{ data: recentScans }, totals] = await Promise.all([
        codeIds.length
            ? supabase.from("qr_scans").select("qr_code_id, scanned_at").in("qr_code_id", codeIds).gte("scanned_at", since30)
            : Promise.resolve({ data: [] as { qr_code_id: string; scanned_at: string }[] }),
        Promise.all(
            codeIds.map(async (id) => {
                const { count } = await supabase
                    .from("qr_scans")
                    .select("id", { count: "exact", head: true })
                    .eq("qr_code_id", id);
                return [id, count ?? 0] as const;
            }),
        ),
    ]);

    // A retired code nobody scans is simply gone. One that is still being
    // scanned is a poster someone forgot to take down, which is worth saying.
    const retiredInUse = allCodes.filter(
        (code) =>
            code.archived_at &&
            (recentScans ?? []).some((scan) => scan.qr_code_id === code.id),
    );

    const totalById = Object.fromEntries(totals);
    const svgs = await Promise.all(qrCodes.map((code) => qrSvg(qrLink(origin, code.code))));
    // Review posters are free and sit outside the one the Free plan
    // includes (20270311090000), so they are not counted against it.
    const atFreeLimit = !hasPro && qrCodes.filter((code) => !code.reviews).length >= 1;

    // The poster preview: their own branding, their newest offer, and a
    // code that opens their page, so it is the real thing in miniature.
    const location = Array.isArray(business?.business_locations)
        ? business.business_locations[0]
        : business?.business_locations;
    // A code can only be made once the business is live, and can only
    // point at an offer that is. Both are shown either way, so it is
    // clear what is coming rather than simply missing.
    const isLive = business?.approval_status === "approved";
    const previewLink = business?.slug ? `${origin}/businesses/${business.slug}` : origin;
    const previewSvg = await qrSvg(previewLink);

    const rowFor = (code: (typeof allCodes)[number]): PosterRow => ({
        id: code.id,
        label: code.label,
        layout: code.poster_layout ?? "classic",
        size: code.poster_size,
        target: qrTarget(
            {
                archived_at: code.archived_at,
                former_target: code.former_target,
                follows: code.follows,
                reviews: code.reviews,
                offers: one(code.offers),
                stamp_card_programs: one(code.stamp_card_programs),
            },
            todayInUk(),
            hasPro,
        ),
        scansThisWeek: (recentScans ?? []).filter(
            (scan) => scan.qr_code_id === code.id && scan.scanned_at >= since7,
        ).length,
        scansAllTime: totalById[code.id] ?? 0,
        archivedAt: code.archived_at,
        stillScanned: retiredInUse.some((one) => one.id === code.id),
    });

    const base = `/business/${businessId}/posters`;

    const posters = qrCodes.map(rowFor);
    const takenDown = allCodes.filter((code) => code.archived_at).map(rowFor);

    const said = created
        ? { kind: "success" as const, title: "Poster saved", body: "Print it and put it up. The code works the moment it is on the wall." }
        : pointed
            ? { kind: "success" as const, title: "Pointed somewhere new", body: "Nothing to reprint — the code on the paper never changes." }
            : restyled
                ? {
                      kind: "success" as const,
                      title: "The new look is saved",
                      body: "The code and the link are the same, so the sheet on the wall still works. Print it again only if you want the new look on paper.",
                  }
                : restored
                ? { kind: "success" as const, title: "That poster works again", body: "The same code, back in your list and counting scans." }
                : error
                    ? { kind: "error" as const, title: "That didn't work", body: errorMessages[error] ?? errorMessages.create }
                    : null;

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                    <h1 className="m-0 font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                        QR posters
                    </h1>
                    <p className="m-0 max-w-[640px] text-[17px] text-[#D9D4C8]">
                        Every poster in your place, and how many people scanned it.
                    </p>
                </div>

                {canManage && (
                    <Button variant="primary" render={<Link href={`${base}/new`} />} nativeButton={false}>
                        Make a poster
                    </Button>
                )}
            </div>

            {said && (
                <Alert kind={said.kind}>
                    <AlertTitle>{said.title}</AlertTitle>
                    <AlertDescription>{said.body}</AlertDescription>
                </Alert>
            )}

            {posters.length === 0 && takenDown.length === 0 ? (
                <section className="flex flex-col gap-3 rounded-[24px] bg-[#24221F] p-[26px]">
                    <h2 className="m-0 font-heading text-[22px] font-extrabold">
                        Nothing in your window yet
                    </h2>
                    <p className="m-0 max-w-[640px] text-[15px] leading-[1.5] text-[#A8A39A]">
                        {isLive
                            ? "A poster by the door is the quickest way to turn somebody walking past into somebody walking in."
                            : "Make it now, put it up when your page is live. We check every new business, usually the same day, and the code starts working the moment yours goes through."}
                    </p>
                    {canManage && (
                        <Button variant="primary" className="mt-2 w-fit" render={<Link href={`${base}/new`} />} nativeButton={false}>
                            Make a poster
                        </Button>
                    )}
                </section>
            ) : (
                <PosterList
                    base={base}
                    posters={posters}
                    takenDown={takenDown}
                    canManage={canManage}
                    restore={restoreQrCode}
                    planLine={
                        atFreeLimit
                            ? {
                                  title: "One poster on Free.",
                                  body: `Your Free plan covers one poster. Review cards don't count towards it. Pro covers as many as you like, free for ${freeFor(await trialOnOffer())}.`,
                              }
                            : null
                    }
                />
            )}
        </div>
    );
}

export default function PostersPage(props: PageProps) {
    return (
        <Suspense fallback={<PostersLoading />}>
            <QrContent {...props} />
        </Suspense>
    );
}

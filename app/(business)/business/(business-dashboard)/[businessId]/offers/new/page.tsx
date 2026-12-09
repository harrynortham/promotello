import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NewOfferLoading } from "@/components/dashboard-skeletons";
import {
    FREE_LIVE_OFFER_LIMIT,
    businessHasPro,
    isLiveOffer,
    businessTier,
} from "@/lib/billing";
import { PLACE_KIND, kindForCategory } from "@/lib/starter-offers";
import { readStarter } from "@/lib/starter";
import { qrTarget, todayInUk } from "@/lib/qr-target";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";
import NewOfferForm from "./new-offer-form";

type PageProps = {
    params: Promise<{
        businessId: string;
    }>;
    searchParams: Promise<{
        created?: string;
        // Arrived from "Use this offer" on the dashboard, or from the
        // last step of setup.
        from?: string;
        // Which of the three starters that step offered. An index and
        // not the words themselves: the text is then one of ours by
        // construction rather than whatever was in the address bar.
        starter?: string;
        // What they wrote instead of taking a starter. Their own
        // sentence, so it cannot come from an index -- and the step
        // was already sending it while this page threw it away, which
        // meant writing your own offer on the last step of setup and
        // then finding an empty form.
        //
        // The reason above does not apply to it: the concern there is
        // whose words a starter's copy is, and these are theirs, shown
        // back into a field they are about to edit. Capped at the
        // field's own 160 so the address bar cannot make it longer
        // than the form allows.
        own?: string;
    }>;
};

// The three starters setup offered, by the kind of place. Resolved
// here from the index rather than taken from the address bar, so the
// words are one of ours. Still only a suggestion: it lands in the
// editor as "Something else" for them to confirm, because the type
// is what an offer promises (docs/LAUNCH-FUNNEL.md).
function starterFromSetup(category: string | null, index: string | undefined) {
    const which = Number(index);

    if (!Number.isInteger(which) || which < 0 || which > 2) return null;

    return PLACE_KIND[kindForCategory(category)].offers[which] ?? null;
}

async function NewOfferPageContent({ params, searchParams }: PageProps) {
    await connection();

    const [{ businessId }, { created, from, starter, own }] = await Promise.all([params, searchParams]);
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/login?next=/business/${businessId}/offers/new`);
    }

    const { data: membership, error } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (error || !membership) {
        redirect("/business/dashboard");
    }

    const allowedRoles = ["owner", "admin"];

    if (!allowedRoles.includes(membership.role)) {
        redirect(`/business/${businessId}/offers`);
    }

    // Whether this one can go live, rather than whether they may
    // write it. A Free business with its one offer already running can
    // still write the next and save it for later -- the form says so
    // and the plan limit skips drafts (20270331090000).
    let canPutLive = true;

    if (!created && !(await businessHasPro(supabase, businessId))) {
        const { data: offers } = await supabase
            .from("offers")
            .select("approval_status, expires_at, plan_paused_at")
            .eq("business_id", businessId);

        canPutLive = (offers ?? []).filter(isLiveOffer).length < FREE_LIVE_OFFER_LIMIT;
    }

    // New offers default to the business's own category; the name and logo
    // are for the live preview card.
    const { data: business } = await supabase
        .from("businesses")
        .select("name, logo_url, category_id, category, bio_accent")
        .eq("id", businessId)
        .maybeSingle();

    // The Free plan includes one poster. If it is already spent, the
    // screen after this offer must not tell them to put it on a poster —
    // they cannot. What they can do is point the poster they have at this
    // offer instead, which costs nothing and needs no reprint, so the
    // screen offers that and mentions Pro second.
    // Whether a poster has actually been printed. The screen after
    // publishing said "A poster that opens your page is up today, and
    // this offer is on it" to everybody -- spentPoster is null both for
    // a business with no poster and for one on Pro, so the claim was
    // made to businesses with nothing in the window at all (L2).
    const { count: printedPosters } = await supabase
        .from("qr_codes")
        .select("id", { count: "exact", head: true })
        .eq("business_id", businessId)
        .is("archived_at", null)
        .not("poster_printed_at", "is", null);

    const spentPoster = await (async () => {
        if (await businessHasPro(supabase, businessId)) {
            return null;
        }

        const { data: codes } = await supabase
            .from("qr_codes")
            .select(`
                id,
                archived_at,
                former_target,
                offers ( title, approval_status, expires_at, paused_at, plan_paused_at ),
                stamp_card_programs ( name, is_active, closed_at )
            `)
            .eq("business_id", businessId)
            .is("archived_at", null)
            .limit(1);

        const code = (codes ?? [])[0];

        if (!code) {
            return null;
        }

        // PostgREST gives an embedded row either way round depending on
        // the join, the same as the QR page allows for.
        const one = <T,>(value: T | T[] | null | undefined): T | null =>
            Array.isArray(value) ? value[0] ?? null : value ?? null;

        const target = qrTarget(
            {
                former_target: code.former_target,
                offers: one(code.offers),
                stamp_card_programs: one(code.stamp_card_programs),
            },
            todayInUk(),
            false,
        );

        return { codeId: code.id as string, pointsAt: target.name };
    })();

    // Whether anybody actually follows them. The screen after submitting
    // used to promise "your followers are getting an email about it" to
    // a business that signed up an hour ago and has none — the one
    // moment it should be describing what will really happen.
    //
    // Counted with the admin client, because the only select policy on
    // business_followers is user_id = auth.uid(): a person can see who
    // they follow, and a business cannot see who follows it. Asking
    // through the owner's own client answers 1 when they follow
    // themselves and 0 otherwise, whatever the real number is. Same
    // reason lib/closing-notices.ts and the admin business page use it.
    const { count: followers } = await createAdminClient()
        .from("business_followers")
        .select("user_id", { count: "exact", head: true })
        .eq("business_id", businessId);

    // The line from their preview email, where they followed the button
    // that offers it. Only the title: the type decides what the offer
    // promises, and guessing that from a sentence would put a promise on
    // their page that they never made (docs/LAUNCH-FUNNEL.md).
    const theirOwn = own?.replace(/\s+/g, " ").trim().slice(0, 160) || null;

    const suggestedTitle =
        from === "email"
            ? (await readStarter(supabase, businessId)).offer
            : from === "setup"
              ? (theirOwn ?? starterFromSetup(business?.category ?? null, starter))
              : null;

    return (
        <NewOfferForm
            businessId={businessId}
            businessLogoUrl={business?.logo_url ?? null}
            businessName={business?.name ?? null}
            accent={business?.bio_accent ?? null}
            defaultCategoryId={business?.category_id ?? null}
            suggestedTitle={suggestedTitle}
            followers={followers ?? 0}
            spentPoster={spentPoster}
            hasPrintedPoster={Boolean(printedPosters)}
            canSchedule={(await businessTier(supabase, businessId).catch(() => "free")) === "growth"}
            canPutLive={canPutLive}
        />
    );
}


export default function NewOfferPage(props: PageProps) {
    return (
        <Suspense fallback={<NewOfferLoading />}>
            <NewOfferPageContent {...props} />
        </Suspense>
    );
}
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { bioAccent } from "@/lib/bio-sections";
import { stillRunning } from "@/lib/offers";
import { createClient } from "@/utils/supabase/server";

import { NothingFollowed } from "./nothing-followed";
import { PlacesList, type FollowedPlace } from "./places-list";

// Places you follow (mockups 78 and 161).
//
// Following is how somebody hears when a place they like puts an
// offer up, and the only screen that showed who they followed used
// to be a list of switches inside /account/emails -- which is about
// email, not about the places. The switch is on both now, writing the
// same column.

export const metadata = { title: "Places" };

type Row = {
    business_id: string;
    emails_enabled: boolean;
    businesses: {
        id: string;
        name: string;
        logo_url: string | null;
        bio_accent: string | null;
        business_handles: { handle: string; is_current: boolean }[] | null;
        business_locations: { region: string | null; city: string | null }[] | null;
    } | null;
};

async function Places() {
    await connection();


    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const today = new Date().toISOString().slice(0, 10);

    const [{ data: followed }, { data: held }] = await Promise.all([
        supabase
            .from("business_followers")
            .select(
                `business_id, emails_enabled,
                 businesses (
                    id, name, logo_url, bio_accent,
                    business_handles ( handle, is_current ),
                    business_locations ( region, city )
                 )`,
            )
            .eq("user_id", user.id),
        // What they are already holding, so a place they have taken
        // the offer from does not keep calling it new.
        supabase.from("offer_redemptions").select("offer_id, offers ( business_id )").eq("user_id", user.id),
    ]);

    const rows = ((followed ?? []) as unknown as Row[]).filter((row) => row.businesses);

    // A live offer they have not grabbed. Nothing in the product
    // records what somebody has seen, so "new" is what they could
    // still take rather than what has appeared since they last
    // looked.
    const grabbedFrom = new Set(
        ((held ?? []) as unknown as { offers: { business_id: string } | null }[])
            .map((row) => row.offers?.business_id)
            .filter(Boolean) as string[],
    );

    const { data: live } = await supabase
        .from("offers")
        .select("business_id")
        .eq("approval_status", "approved")
        .is("plan_paused_at", null)
        .or(stillRunning(today))
        .in("business_id", rows.map((row) => row.businesses!.id));

    const withLiveOffer = new Set(((live ?? []) as { business_id: string }[]).map((row) => row.business_id));

    const places: FollowedPlace[] = rows
        .map((row) => {
            const place = row.businesses!;
            const where = place.business_locations?.[0];

            return {
                businessId: row.business_id,
                name: place.name,
                // The page is at the handle, not the slug
                // (20270327090000). This read /@slug until today,
                // which is a 404 for every place whose name was ever
                // taken -- that is, most of them.
                handle: place.business_handles?.find((one) => one.is_current)?.handle ?? null,
                area: where?.region ?? where?.city ?? null,
                logoUrl: place.logo_url,
                accent: bioAccent(place.bio_accent),
                newOffer: withLiveOffer.has(place.id) && !grabbedFrom.has(place.id),
                emailsEnabled: row.emails_enabled,
            };
        })
        // The order the page already had. A place that closed or was
        // hidden keeps its row, which is also what it did before: it
        // is somewhere they chose to follow, and saying nothing about
        // it would be stranger than listing it.
        .sort((a, b) => a.name.localeCompare(b.name));

    if (places.length === 0) return <NothingFollowed />;

    return <PlacesList places={places} />;
}

// One block stood in for the whole page before: a 160px slab in the
// light-theme tint, where the page lists 137px rows the full width of
// the column with a 2px ink border. The heading above it is the
// page's own, so the skeleton is only what sits under it.
function PlacesLoading() {
    return (
        <div role="status" aria-label="Loading the places you follow" className="flex flex-col gap-3 lg:gap-6">
            {[1, 2, 3].map((row) => (
                <Skeleton key={row} className="h-[137px] rounded-[20px] bg-brand-ink/10" />
            ))}
        </div>
    );
}

export default function PlacesPage() {
    return (
        // The customer's lists share the home page's 1120 column on a
        // desktop (222), with the rows three across inside it.
        <div className="flex max-w-[1120px] flex-col gap-[18px] py-6 lg:gap-6">
            <header className="flex flex-col gap-1">
                <h1 className="m-0 font-heading text-[38px] font-extrabold leading-[0.96] tracking-[-1.2px] lg:text-[64px] lg:leading-[0.94] lg:tracking-[-2.2px]">
                    Places you follow
                </h1>

                <p className="m-0 text-[16px] leading-[normal] text-[#4F4A42] lg:text-[18px]">
                    You hear first when they drop something new.
                </p>
            </header>

            <Suspense fallback={<PlacesLoading />}>
                <Places />
            </Suspense>
        </div>
    );
}

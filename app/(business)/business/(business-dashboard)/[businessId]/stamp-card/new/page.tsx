import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormPageLoading } from "@/components/dashboard-skeletons";
import { freeFor } from "@/lib/billing";
import { trialOnOffer } from "@/lib/founding-places";
import { readStarter, starterToShow } from "@/lib/starter";
import { loadStampCardEditor } from "../stamp-card-data";
import { NewCardSteps } from "../new-card-steps";

// Another card, for a business that already has one. The first is still
// built on the stamp card page itself, where there is nothing else to see.

type PageProps = { params: Promise<{ businessId: string }> };


async function NewStampCardCard({ params }: PageProps) {
    await connection();

    const { businessId } = await params;
    const editor = await loadStampCardEditor(businessId);
    const back = `/business/${businessId}/stamp-card`;

    if (!editor.canManage) {
        redirect(back);
    }

    // The card being offered, if there is one. Starting a new card
    // closes that one to new joiners rather than changing it: the people
    // holding it were promised what it says.
    const { data: place } = await editor.supabase
        .from("businesses")
        .select("bio_accent")
        .eq("id", businessId)
        .maybeSingle();

    const { data: current } = await editor.supabase
        .from("stamp_card_programs")
        .select("id, name, stamps_required, reward")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .is("closed_at", null)
        .maybeSingle();

    // The card we drew in their preview email, which seeds a first card
    // (docs/LAUNCH-FUNNEL.md). It followed the builder here from the
    // stamp card page.
    const fromEmail = starterToShow(await readStarter(editor.supabase, businessId), {
        hasOffer: true,
        // A card they already have is not a card this seeds.
        hasStampCard: current !== null,
    });

    // Every name this business has used. A card keeps its name for
    // good, so the unique index refuses a repeat -- and it refused it
    // on the last step, after all three were filled in, then threw the
    // typing away on the redirect (H5). The wizard checks it on step
    // one instead; this is only to be helpful, the index is the rule.
    const { data: used } = await editor.supabase
        .from("stamp_card_programs")
        .select("name")
        .eq("business_id", businessId);

    const { count: holders } = current
        ? await editor.supabase
            .from("stamp_cards")
            .select("id", { count: "exact", head: true })
            .eq("program_id", current.id)
        : { count: 0 };

    return (
        // One gap down the page rather than a margin on whichever
        // thing happens to be second. The steps carried none at all,
        // so "1 of 3" sat flush against the notice above it -- and
        // against the back button on a business whose first card this
        // is, where there is no notice. mt-6 is what the edit page
        // next door puts under the same back button.
        <div className="flex flex-col gap-6 text-brand-paper">
            {/* self-start, because a flex column stretches its
                children across: the button went full width and its own
                justify-center then put "Stamp cards" in the middle of
                the page. The notice and the steps do want the width. */}
            <Button className="self-start" render={<Link href={back} />} nativeButton={false} variant="quietOnInk" size="sm">
                <FiArrowLeft aria-hidden="true" />
                Stamp cards
            </Button>

            {current && (
                <Alert kind="info">
                    <AlertTitle>
                        {current.name} stops being handed out
                    </AlertTitle>

                    <AlertDescription>
                        {holders
                            ? `${holders} ${holders === 1 ? "customer is" : "customers are"} collecting ${current.stamps_required} stamps for ${current.reward.charAt(0).toLowerCase() + current.reward.slice(1)}. They finish that card and claim what they were promised, once: it doesn't start again, and the moment it's full they're given this new one, with their next stamp going on it.`
                            : `Nobody is collecting it yet, so nothing is lost. It stops being offered the moment this one starts.`}
                    </AlertDescription>
                </Alert>
            )}

            <NewCardSteps
                businessId={businessId}
                businessName={editor.businessName}
                businessLogoUrl={editor.businessLogoUrl}
                placeColour={place?.bio_accent ?? null}
                canPublish={editor.hasPro}
                suggested={fromEmail.card}
                trialSpent={editor.trialSpent}
                trialLength={freeFor(await trialOnOffer())}
                swapping={
                    current ? { name: current.name, holding: holders ?? 0 } : null
                }
                takenNames={(used ?? []).map((one) => one.name)}
            />
        </div>
    );
}

export default function NewStampCardCardPage(props: PageProps) {
    return (
        <Suspense fallback={<FormPageLoading dark fields={5} />}>
            <NewStampCardCard {...props} />
        </Suspense>
    );
}

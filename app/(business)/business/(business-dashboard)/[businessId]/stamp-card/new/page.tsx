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
import { loadStampCardEditor } from "../stamp-card-data";
import { StampCardCardBuilder } from "../program-form";

// Another card, for a business that already has one. The first is still
// built on the stampCard page itself, where there is nothing else to see.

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

    const { count: holders } = current
        ? await editor.supabase
            .from("stamp_cards")
            .select("id", { count: "exact", head: true })
            .eq("program_id", current.id)
        : { count: 0 };

    return (
        <div className="text-brand-ink">
            <Button render={<Link href={back} />} nativeButton={false} variant="ghost" size="sm">
                <FiArrowLeft aria-hidden="true" />
                Stamp cards
            </Button>

            <header className="mt-6">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-accent-text">
                    {current ? "Change the deal" : "New stamp card"}
                </p>

                <h1 className="mt-3 text-4xl font-semibold tracking-tight">
                    {current ? "Start a new card" : "Start your stamp card"}
                </h1>

                <p className="mt-3 max-w-2xl text-brand-ink/65">
                    {current
                        ? "A card in someone's wallet is a promise, so its stamps and reward don't change. A new one takes its place for anyone joining from now on."
                        : "A digital stamp card customers keep on their phone. Decide what it takes and what they get."}
                </p>
            </header>

            {current && (
                <Alert kind="info" className="mt-8">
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

            <StampCardCardBuilder
                placeColour={place?.bio_accent ?? null}
                businessId={businessId}
                businessName={editor.businessName}
                businessLogoUrl={editor.businessLogoUrl}
                program={null}
                replacing={Boolean(current)}
                submitLabel={current ? "Start the new card" : "Start this card"}
                locked={!editor.hasPro}
                trialLength={freeFor(await trialOnOffer())}
                trialSpent={editor.trialSpent}
            />
        </div>
    );
}

export default function NewStampCardCardPage(props: PageProps) {
    return (
        <Suspense fallback={<FormPageLoading fields={5} />}>
            <NewStampCardCard {...props} />
        </Suspense>
    );
}

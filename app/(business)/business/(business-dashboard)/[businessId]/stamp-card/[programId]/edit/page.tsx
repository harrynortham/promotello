import { businessHasPro } from "@/lib/billing";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormPageLoading } from "@/components/dashboard-skeletons";
import { loadStampCardEditor } from "../../stamp-card-data";
import { ProgramSettingsForm, type Program } from "../../program-form";
import { HandOutADraft, StartHandingOutAgain, StopHandingOut } from "../../handing-out";

// One card, to change or pause. Changing the stamps changes everyone's
// card, which is why this says so where the button is.

type PageProps = { params: Promise<{ businessId: string; programId: string }> };


async function EditStampCardCard({ params }: PageProps) {
    await connection();

    const { businessId, programId } = await params;
    const editor = await loadStampCardEditor(businessId);
    const back = `/business/${businessId}/stamp-card`;

    if (!editor.canManage) {
        redirect(back);
    }

    const { data: place } = await editor.supabase
        .from("businesses")
        .select("bio_accent")
        .eq("id", businessId)
        .maybeSingle();

    const [{ data }, { count: holders }, { data: onOffer }, hasPro] = await Promise.all([
        editor.supabase
            .from("stamp_card_programs")
            .select("id, name, closed_at, stamps_required, reward, terms, is_active, card_colour, card_header, card_accent, stamp_icon")
            .eq("id", programId)
            .eq("business_id", businessId)
            .maybeSingle(),
        editor.supabase
            .from("stamp_cards")
            .select("id", { count: "exact", head: true })
            .eq("program_id", programId),
        // Whichever card is taking joiners, since only one may: a closed
        // card can only go back on offer if that is this one or nothing.
        editor.supabase
            .from("stamp_card_programs")
            .select("id, name")
            .eq("business_id", businessId)
            .eq("is_active", true)
            .is("closed_at", null)
            .limit(1)
            .maybeSingle(),
        // Free includes building a card; handing one out is Growth. The
        // trigger refuses it either way, so this is only so the dialog
        // can say why before they press.
        businessHasPro(editor.supabase, businessId),
    ]);

    if (!data) {
        notFound();
    }

    const program = data as Program;
    // Once somebody holds this card, what it promises stops moving. The
    // name and the look are not the promise.
    const issued = (holders ?? 0) > 0;
    // Never handed out: switched off with nobody holding one and no
    // closing date. A card that was on offer and then stopped has
    // holders, a closed_at, or both, and is not a draft.
    const draft = !program.is_active && !program.closed_at && !issued;

    return (
        <div className="text-brand-ink">
            <Button render={<Link href={back} />} nativeButton={false} variant="quietOnInk" size="sm">
                <FiArrowLeft aria-hidden="true" />
                Stamp cards
            </Button>

            <header className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-accent-text">
                        {draft
                            ? "Draft card"
                            : !program.is_active
                                ? "Stopped card"
                                : program.closed_at
                                    ? "Still being collected"
                                    : "The card on offer"}
                    </p>

                    <h1 className="mt-3 text-4xl font-semibold tracking-tight">{program.name}</h1>

                    <p className="mt-3 max-w-2xl text-brand-ink/65">
                        Collect {program.stamps_required} stamps, get{" "}
                        {program.reward.charAt(0).toLowerCase() + program.reward.slice(1)}.
                    </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-3">
                    {/* Stopping hands it out no more; the people holding
                        one carry on collecting. There is no un-promising
                        a card, so there is no pause — but there is a way
                        back, while nothing else has taken its place. */}
                    {program.is_active && !program.closed_at && (
                        <StopHandingOut
                            businessId={businessId}
                            programId={program.id}
                            programName={program.name}
                            holders={holders ?? 0}
                        />
                    )}

                    {/* Saved for later and never handed out. is_active
                        is false, which is also what the off switch
                        writes, so this used to read "Stopped card" and
                        offer nothing at all -- a card that could only
                        be put on offer by making it again, which
                        failed on its own name (H5). */}
                    {draft && (
                        <HandOutADraft
                            businessId={businessId}
                            programId={program.id}
                            programName={program.name}
                            openCardName={onOffer && onOffer.id !== program.id ? onOffer.name : null}
                            canHandOut={hasPro}
                        />
                    )}

                    {program.is_active && program.closed_at && (
                        <StartHandingOutAgain
                            businessId={businessId}
                            programId={program.id}
                            programName={program.name}
                            openCardName={onOffer && onOffer.id !== program.id ? onOffer.name : null}
                        />
                    )}
                </div>
            </header>

            <ProgramSettingsForm
                placeColour={place?.bio_accent ?? null}
                businessId={businessId}
                businessName={editor.businessName}
                businessLogoUrl={editor.businessLogoUrl}
                program={program}
                lockTerms={issued}
                submitLabel="Save changes"
                notice={
                    issued ? (
                        <Alert kind="info" className="mb-6">
                            <AlertTitle>The deal on this card is settled</AlertTitle>

                            <AlertDescription>
                                {holders} {holders === 1 ? "customer is" : "customers are"}{" "}
                                collecting it, so the stamps, the reward and the terms stay
                                as they are — the same way a paper card in a wallet does.
                                Its name and its colours are yours to change.{" "}
                                <Link
                                    href={`/business/${businessId}/stamp-card/new`}
                                    className="font-medium text-brand-accent-text"
                                >
                                    Start a new card
                                </Link>{" "}
                                to change the deal.
                            </AlertDescription>
                        </Alert>
                    ) : null
                }
            />
        </div>
    );
}

export default function EditStampCardCardPage(props: PageProps) {
    return (
        <Suspense fallback={<FormPageLoading dark fields={5} />}>
            <EditStampCardCard {...props} />
        </Suspense>
    );
}

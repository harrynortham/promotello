"use client";

import { whatWentWrong } from "@/lib/save-errors";
import { imageProblem, uploadOfferImage } from "@/lib/offer-schema";
import Link from "next/link";
import type { FieldErrors } from "react-hook-form";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { OfferEditorShell } from "@/components/offer-editor-shell";
import { EDITOR_FIELDS, OfferEditorFields } from "@/components/offer-editor-fields";
import type { OfferKind } from "@/lib/offer-kinds";
import {
    offerRow,
    offerSchema,
    type OfferInput,
    type OfferValues,
} from "@/components/offer-fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { availabilityParts } from "@/lib/schedule";
import { createClient } from "@/utils/supabase/client";
import { FiArrowRight } from "react-icons/fi";

import { announceNewOffer } from "./actions";

type NewOfferFormProps = {
    businessId: string;
    businessLogoUrl: string | null;
    businessName?: string | null;
    accent?: string | null;
    // False on Free with an offer already live.
    canPutLive: boolean;
    defaultCategoryId: string | null;
    // The offer line from their preview email, when they came in by
    // "Use this offer" on the dashboard.
    suggestedTitle?: string | null;
    // How many people follow this business. Nought for anybody who has
    // just signed up, which is most people seeing this screen.
    followers: number;
    // The business's top-level category, for picking offers to start
    // from. Null shows the ones that suit any trade.
    // Set only on Free, and only once the plan's one poster is spent:
    // which poster it is and what it currently opens. Telling somebody
    // here to put this offer on a poster would be telling them to do
    // something their plan refuses.
    spentPoster: { codeId: string; pointsAt: string | null } | null;
    // Whether a poster has actually been printed, so the screen
    // after publishing can say what is true (L2).
    hasPrintedPoster: boolean;
    canSchedule: boolean;
};

const schema = offerSchema();

export default function NewOfferForm({
    businessId,
    defaultCategoryId,
    suggestedTitle = null,
    followers,
    spentPoster,
    hasPrintedPoster,
    canPutLive,
    canSchedule,
    businessName,
    accent,
}: NewOfferFormProps) {
    // Free runs one live offer. The trigger refuses a second, so the
    // button says so first rather than after they have written it;
    // "Save for later" still works, because a draft is not live.
    const canPublish = canPutLive;
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // An offer goes up when the shop presses publish (837c9cd). It is
    // live the moment this is true, so everything below it is written
    // in the past tense -- nobody is waiting for anybody.
    //
    // This comment used to say the opposite, and said so for long
    // enough that the copy underneath drifted back to the review
    // queue. If publishing ever goes behind review again, change the
    // words here as well as the branch.
    const created = searchParams.get("created");
    const createdOffer = created === "live" || created === "draft";
    const createdDraft = created === "draft";

    // The Free plan includes one poster. Once it is spent, "put it on a
    // poster" is advice they cannot take, so the step says what they have
    // and what another would cost.
    //
    // Not "point it at this offer instead": a poster's printed words are
    // written when it is made and can never be changed, so re-aiming a
    // live one leaves a sheet in the window selling one offer and a code
    // opening another. The customer holding the phone is the one who
    // pays for that. A poster whose offer has simply ended is a different
    // thing and already lands well — the business page says "That offer
    // has ended" and points at what is on.
    const posterStep = spentPoster
        ? `The Free plan includes one poster, and yours ${spentPoster.pointsAt ? `points at ${spentPoster.pointsAt}` : "is already up"}. Pro gives you one for every spot, so each offer can have its own.`
        : hasPrintedPoster
            ? "A poster that opens your page is up today, and this offer is on it."
            // Said to a business with nothing in the window, which is
            // most of them on the day they write their first offer
            // (L2). An invitation rather than a claim.
            : "A poster in your window opens your page, and this offer is on it. It takes a minute to make one.";

    // The plans at the limit, where a second poster is the thing they
    // cannot have. Otherwise the designer — aimed at the business page,
    // not at this offer, because a code pointed at an offer still being
    // checked resolves to "That offer has ended" until it is approved.
    // The page poster has no such gap: it shows whatever is on.
    const posterHref = spentPoster
        ? `/business/${businessId}/billing`
        : `/business/${businessId}/posters/new`;
    const [errorMessage, setErrorMessage] = useState("");
    // The picture. A File rather than a form value, because it is
    // uploaded on save rather than validated by the schema -- and
    // OfferImageField has been written and connected to nothing since
    // the editor was rebuilt from mockup 57.
    const [photo, setPhoto] = useState<File | null>(null);
    // What the preview's card shows: the field hands the object URL
    // over with the file, so there is one of it. Nothing is uploaded
    // until Publish.
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [photoProblem, setPhotoProblem] = useState("");


    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm<OfferInput, unknown, OfferValues>({
        resolver: zodResolver(schema),
        defaultValues: {
            // The line from their preview email, where they came in by
            // "Use this offer". It used to land in the title box; the
            // editor has none, so it goes where a headline written out
            // in full belongs -- "Something else", with the words we
            // suggested already in it.
            //
            // Deliberately not guessed into a type. The type is what an
            // offer promises, and reading one out of a sentence would
            // put a promise on their page they never made
            // (docs/LAUNCH-FUNNEL.md). "Something else" says exactly
            // what we wrote and nothing more.
            title: suggestedTitle ?? "",
            discount: suggestedTitle ?? "",
            category: defaultCategoryId ?? "",
            // No type is chosen for them, unless they arrived with a
            // line from us -- then it is the one type that promises
            // only the words it is given.
            kind: suggestedTitle ? "other" : "",
            kindValue: "",
            kindQuantity: "",
            kindItem: "",
            kindCondition: "",
            description: "",
            // Open on the answer most offers have: any time, everyone.

            availableDays: [],
            availableFrom: "",
            availableUntil: "",
            audience: "everyone",
            enforceSchedule: false,
            expiresAt: "",
            maxRedemptions: "",
            terms: "",
        },
    });

    // The category's name for the preview; the field itself stores its id.

    const draft = useWatch({ control });

    // asDraft is "Save for later": the same offer, written down but
    // not in front of anybody (20270331090000).
    async function onSubmit(values: OfferValues, asDraft?: boolean | unknown) {
        const saveAsDraft = asDraft === true;
        setErrorMessage("");

        const supabase = createClient();

        const {
            data: { user },
            error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
            setErrorMessage("Please sign in before creating an offer.");
            return;
        }

        // The database sets the slug from the business name and title.
        // Uploaded before the row, so a failed upload does not leave an
        // offer pointing at nothing.
        let imageUrl: string | null = null;

        if (photo) {
            const wrong = imageProblem(photo);

            if (wrong) {
                setPhotoProblem(wrong);
                return;
            }

            const uploaded = await uploadOfferImage(supabase, businessId, photo);

            if (uploaded.error || !uploaded.url) {
                setPhotoProblem("That photo didn't upload. Try again, or publish without one.");
                return;
            }

            imageUrl = uploaded.url;
        }

        const { data: inserted, error } = await supabase.from("offers").insert({
            image_url: imageUrl,
            ...offerRow(values),
            business_id: businessId,
            created_by: user.id,
            slug: crypto.randomUUID(),
            redemption_count: 0,
            // Live when they press publish (20270401090000). The
            // insert policy pins it to approved, so this agrees with
            // the database rather than deciding it.
            approval_status: "approved",
            draft_at: saveAsDraft ? new Date().toISOString() : null,
        }).select("id").single();

        if (error || !inserted) {
            setErrorMessage(
                whatWentWrong(error, "creating an offer") || "We couldn't create the offer.",
            );
            return;
        }

        // Tells the business it is waiting, and nothing else: every offer
        // waits for a person (20261107090000). The comment here used to
        // say "Pro businesses' offers go live at once", which stopped
        // being true when that migration dropped the auto-approve
        // trigger, and announceNewOffer has said so plainly ever since.
        await announceNewOffer(inserted.id).catch(() => undefined);

        reset();
        // A draft is not live, so it does not say it is. Saving one
        // used to land on "Your offer is live", which is the opposite
        // of what just happened.
        router.replace(`${pathname}?created=${saveAsDraft ? "draft" : "live"}`, { scroll: false });
    }

    if (createdOffer) {
        return (
            <div className="flex items-center justify-center">
                <Card className="w-full max-w-lg border-brand-ink/10 text-center">
                    <CardContent className="p-8 sm:p-10">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-accent/15 text-2xl text-brand-accent-text">
                            ✓
                        </div>

                        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-brand-accent-text">
                            {createdDraft ? "Saved" : "It's up"}
                        </p>

                        <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-brand-ink">
                            {createdDraft ? "Saved for later" : "Your offer is live"}
                        </h1>

                        <p className="mt-4 leading-7 text-brand-ink/65">
                            {createdDraft ? (
                                <>
                                    It&apos;s in Drafts, where nobody can see it. Put it up when
                                    you&apos;re ready.
                                </>
                            ) : (
                                <>
                                    It&apos;s on your page now, and anybody with your link can grab
                                    it
                                    {followers > 0
                                        ? ". Your followers have been emailed."
                                        : "."}
                                </>
                            )}
                        </p>

                        {/* The waiting is two lines of reassurance, not a
                            numbered list of things to do: the only step on
                            that list they could act on was the poster, and
                            it sat third behind two rows of "wait". */}
                        <div className="mt-7 rounded-xl bg-brand-paper p-5 text-left">
                            <p className="text-sm font-semibold text-brand-ink">
                                {spentPoster ? "About your poster" : "Now put a poster up"}
                            </p>

                            <p className="mt-1.5 text-sm leading-6 text-brand-ink/75">
                                {posterStep}
                            </p>

                            <Button variant="primary"
                                size="lg"
                                render={<Link href={posterHref} />}
                                nativeButton={false}
                                className="mt-4 w-full sm:w-auto"
                            >
                                {spentPoster ? "See the plans" : "Make a poster"}
                                <FiArrowRight aria-hidden="true" />
                            </Button>
                        </div>

                        {/* outline, not onInk: this panel is a cream
                            card, and onInk is cream text on a
                            transparent background -- so both of these
                            were invisible on the screen somebody lands
                            on straight after publishing (M1). */}
                        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                            <Button
                                size="lg"
                                render={<Link href={`/business/${businessId}/offers`} />}
                                nativeButton={false}
                                variant="outline"
                            >
                                See your offers
                            </Button>

                            <Button
                                size="lg"
                                type="button"
                                variant="outline"
                                onClick={() => router.replace(pathname, { scroll: false })}
                            >
                                Create another
                            </Button>
                        </div>

                    </CardContent>
                </Card>
            </div>
        );
    }

    // Fields the editor draws complain under themselves. One it does not
    // draw has nowhere to do that, so those are said out loud here --
    // and something is always said, because a form that fails in
    // silence is a form somebody presses twice and then leaves.
    const sayWhatFailed = (fieldErrors: FieldErrors<OfferInput>) => {
        const unseen = Object.entries(fieldErrors).find(
            ([name, problem]) => !EDITOR_FIELDS.has(name) && problem?.message,
        );

        const message = unseen?.[1]?.message;

        setErrorMessage(
            typeof message === "string"
                ? message
                : "Something on this page needs fixing. The field will say what.",
        );
    };

    return (
        <div className="text-brand-paper">
            <div>
                <form onSubmit={handleSubmit(onSubmit, sayWhatFailed)} noValidate>
                    <OfferEditorShell
                        businessName={businessName}
                        accent={accent}
                        title="Drop an offer"
                        intro="A reason to walk in today. It takes a minute."
                        backHref={`/business/${businessId}/offers`}
                        busy={isSubmitting}
                        canPublish={canPublish}
                        publishLabel="Put it live"
                        onSaveDraft={() =>
                            // The same second argument as the publish
                            // path above. Without it a draft that
                            // failed validation went nowhere and said
                            // nothing: no request, no message, and the
                            // Drafts count stayed at zero.
                            void handleSubmit(
                                (values) => onSubmit(values, true),
                                sayWhatFailed,
                            )()
                        }
                        preview={{
                            kind: (draft.kind ?? "freebie") as OfferKind,
                            kindValue: draft.kindValue,
                            kindQuantity: draft.kindQuantity,
                            kindItem: draft.kindItem,
                            discount: draft.discount,
                            ...availabilityParts(draft),
                            condition: draft.kindCondition,
                            description: draft.description,
                            terms: draft.terms,
                            expiresAt: draft.expiresAt,
                            // Above the band, where the offer's own
                            // page draws it.
                            photo: photoUrl,
                        }}
                    >

                        <OfferEditorFields
                            imageProblem={photoProblem || undefined}
                            onImageChange={(file, previewUrl) => {
                                setPhoto(file);
                                setPhotoUrl(previewUrl);
                                setPhotoProblem("");
                            }}
                            register={register}
                            // The form carries fields this component
                            // never touches, so it takes them loosely.
                            control={control as never}
                            errors={errors}
                            kind={(draft.kind ?? "freebie") as OfferKind}
                            businessId={businessId}
                            canSchedule={canSchedule}
                        />

{errorMessage && (
                                <Alert kind="error">
                                    <AlertTitle>Unable to create offer</AlertTitle>

                                    <AlertDescription>
                                        {errorMessage}
                                    </AlertDescription>
                                </Alert>
                            )}
                    </OfferEditorShell>
                </form>
            </div>
        </div>
    );
}
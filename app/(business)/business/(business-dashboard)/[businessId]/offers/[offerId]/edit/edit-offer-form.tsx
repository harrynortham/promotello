"use client";

import { whatWentWrong } from "@/lib/save-errors";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@/components/ui/alert";
import {
    offerRow,
    offerSchema,
    type OfferInput,
    type OfferValues,
} from "@/components/offer-fields";
import { imageProblem, uploadOfferImage, weWroteIt } from "@/lib/offer-schema";
import { OfferEditorShell } from "@/components/offer-editor-shell";
import { EDITOR_FIELDS, OfferEditorFields } from "@/components/offer-editor-fields";
import type { OfferKind } from "@/lib/offer-kinds";
import { EditOfferLoading } from "@/components/dashboard-skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { availabilityParts } from "@/lib/schedule";
import { storedImage } from "@/lib/images";
import { createClient } from "@/utils/supabase/client";
import { tellUsTheOfferChanged } from "../../actions";

type EditOfferFormProps = {
    businessId: string;
    offerId: string;
    canSchedule: boolean;
    // Whose offer it is, for the preview's card.
    businessName?: string | null;
    accent?: string | null;
};

// What a person has to read before it reaches customers: the words, and
// the type the headline was built from.

type Offer = {
    title: string;
    category: string;
    category_id: string | null;
    discount: string;
    kind: string;
    kind_value: number | null;
    kind_quantity: number | null;
    kind_item: string | null;
    kind_condition: string | null;
    description: string;
    description_generated: boolean | null;
    availability: string;
    available_days: number[] | null;
    available_from: string | null;
    available_until: string | null;
    audience: string;
    expires_at: string;
    terms: string;
    approval_status: string;
    max_redemptions: number | null;
    redemption_count: number;
    image_url: string | null;
    schedule_days: number[] | null;
    schedule_start: string | null;
    schedule_end: string | null;
};

// Editing may keep an expiry date that has already passed.
const schema = offerSchema({ allowPastExpiry: true });

export default function EditOfferForm({
    businessId,
    businessName,
    accent,
    offerId,
    canSchedule,
}: EditOfferFormProps) {
    const router = useRouter();

    const [offer, setOffer] = useState<Offer | null>(null);
    // A change already sent for review. The offer below it is still the
    // one customers see; this is what it would become.
    // What else goes when the offer does: claimed vouchers are deleted
    // with it, and QR codes pointing at it fall back to the business page.
    const [attached, setAttached] = useState({ claims: 0, codes: 0 });
    const [isLoading, setIsLoading] = useState(true);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    // The picture, as on the create form: a File uploaded on save
    // rather than a form value. null means "leave what is there";
    // removing sets it to be cleared.
    const [photo, setPhoto] = useState<File | null>(null);
    // What the preview's card shows. The field hands it over with the
    // file -- an object URL for one just chosen, since nothing is
    // uploaded until Save -- so there is one of it and this does not
    // make a second.
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [photoProblem, setPhotoProblem] = useState("");
    const [clearPhoto, setClearPhoto] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        setError,
        control,
        formState: { errors, isSubmitting: isSaving },
    } = useForm<OfferInput, unknown, OfferValues>({ resolver: zodResolver(schema) });

    const draft = useWatch({ control });

    useEffect(() => {
        // Only the latest load fills the form (development runs effects
        // twice, and a late first load would undo what's been typed).
        let current = true;

        async function loadOffer() {
            const supabase = createClient();

            const [{ data, error }, claims, codes] = await Promise.all([
                supabase
                    .from("offers")
                .select(
                    `
            title,
            category,
            category_id,
            discount,
            kind,
            kind_value,
            kind_quantity,
            kind_item,
            kind_condition,
            description,
            description_generated,
            availability,
            available_days,
            available_from,
            available_until,
            audience,
            expires_at,
            terms,
            approval_status,
            max_redemptions,
            redemption_count,
            image_url,
            schedule_days,
            schedule_start,
            schedule_end
          `,
                )
                    .eq("id", offerId)
                    .eq("business_id", businessId)
                    .single(),
                supabase
                    .from("offer_redemptions")
                    .select("id", { count: "exact", head: true })
                    .eq("offer_id", offerId),
                supabase
                    .from("qr_codes")
                    .select("id", { count: "exact", head: true })
                    .eq("offer_id", offerId)
                    .is("archived_at", null),
            ]);

            if (!current) return;

            if (error || !data) {
                setErrorMessage("We couldn't load this offer.");
            } else {
                const loaded = data as Offer;
                setOffer(loaded);
                setAttached({ claims: claims.count ?? 0, codes: codes.count ?? 0 });

                // The form shows what they last wrote, even while it is
                // waiting, so a second save revises it rather than
                // starting from the published words again.
                // An offer the backfill could not read opens on
                // "Something else" with its headline in the box, and can
                // be moved to a real type from there.
                const kindOf = loaded;

                reset({
                    title: loaded.title,
                    category: loaded.category_id ?? "",
                    kind: kindOf.kind,
                    kindValue: kindOf.kind_value === null ? "" : String(kindOf.kind_value),
                    kindQuantity: kindOf.kind_quantity === null ? "" : String(kindOf.kind_quantity),
                    kindItem: kindOf.kind_item ?? "",
                    // "When they buy". It was in neither the type nor
                    // the select, so Edit opened with it empty and
                    // saving without noticing changed the offer: a free
                    // cookie with any latte became a free cookie (H7).
                    kindCondition: kindOf.kind_condition ?? "",
                    discount: kindOf.kind === "other" ? loaded.discount : "",
                    // Blank when we wrote it, so offerRow writes it
                    // again from the parts as they are now. Carrying
                    // the old sentence back in made it count as theirs
                    // and froze it: the headline changed to "Free
                    // cookie or brownie with any latte" and the poster,
                    // the public page and the staff redeem screen all
                    // still said "free cookie with any latte". Staff
                    // and customer reading two different deals.
                    description: weWroteIt(loaded) ? "" : loaded.description,
                    // No `when` at all. It answered the old "When can it
                    // be used?" radio, which the editor (mockup 57) does
                    // not have, and availabilityParts() throws the days
                    // and the times away when it reads "any" -- so an
                    // offer that had neither opened here, took a full
                    // week of pills and a closing time, and saved as
                    // "Any time" without a word.
                    availableDays: loaded.available_days ?? [],
                    availableFrom: (loaded.available_from ?? "").slice(0, 5),
                    availableUntil: (loaded.available_until ?? "").slice(0, 5),
                    audience: loaded.audience === "new_customers" ? "new_customers" : "everyone",
                    enforceSchedule: loaded.schedule_days !== null,
                    expiresAt: loaded.expires_at,
                    maxRedemptions: loaded.max_redemptions === null ? "" : String(loaded.max_redemptions),
                    terms: loaded.terms,
                });
            }

            setIsLoading(false);
        }

        loadOffer();

        return () => {
            current = false;
        };
    }, [businessId, offerId, reset]);

    async function onSubmit(values: OfferValues) {
        if (!offer) return;

        setErrorMessage("");

        if (values.maxRedemptions !== null && values.maxRedemptions < offer.redemption_count) {
            setError("maxRedemptions", {
                message: `The limit can't be lower than the ${offer.redemption_count} already claimed.`,
            });
            return;
        }

        const supabase = createClient();

        const row = offerRow(values);

        // What the offer promises: read by a person before customers see
        // it. Everything saves straight away now; these are read only
        // to see whether the change is one worth a notice.
        const {
            title,
            discount,
            description,
            terms,
            kind,
            kind_value,
            kind_quantity,
            kind_item,
            kind_condition,
        } = row;
        const isLive = offer.approval_status === "approved";
        // Still worth telling us about, and no longer worth holding
        // back. The edit goes live with everything else
        // (20270401090000); this decides whether a notice is sent.
        const rewritten =
            title !== offer.title ||
            discount !== offer.discount ||
            description !== offer.description ||
            terms !== offer.terms ||
            kind !== offer.kind ||
            kind_value !== offer.kind_value ||
            kind_quantity !== offer.kind_quantity ||
            kind_item !== offer.kind_item ||
            // The condition is part of what the offer promises, so
            // changing it is a rewrite. It could not be reached from
            // here until H7 loaded it.
            kind_condition !== offer.kind_condition;
        const tellUs = isLive && rewritten;

        // Everything, every time. It used to withhold the rewritten
        // words and leave the old ones in front of customers until
        // somebody here answered, which could be a day with a
        // shop's offer saying the wrong thing.
        // Uploaded first, so a failed upload does not change the offer.
        let imageUrl: string | null | undefined;

        if (photo) {
            const wrong = imageProblem(photo);

            if (wrong) {
                setPhotoProblem(wrong);
                return;
            }

            const uploaded = await uploadOfferImage(supabase, businessId, photo);

            if (uploaded.error || !uploaded.url) {
                setPhotoProblem("That photo didn't upload. Try again, or save without changing it.");
                return;
            }

            imageUrl = uploaded.url;
        } else if (clearPhoto) {
            imageUrl = null;
        }

        const { data: saved, error } = await supabase
            .from("offers")
            .update(imageUrl === undefined ? row : { ...row, image_url: imageUrl })
            .eq("id", offerId)
            .eq("business_id", businessId)
            // .select() so a refusal is visible. RLS does not error on
            // an update it will not allow -- it changes no rows and
            // reports success, and this form then redirected to the
            // list as though the save had happened. A member of the
            // team could edit an offer, press Save changes, and be
            // shown their unchanged offer back (M8).
            .select("id");

        if (error) {
            setErrorMessage(whatWentWrong(error, "saving an offer"));
            return;
        }

        if (!saved?.length) {
            setErrorMessage("Your role can't change offers. Ask whoever owns the page.");
            return;
        }

        if (tellUs) {
            await tellUsTheOfferChanged(offerId);
        }

        router.push(`/business/${businessId}/offers`);
        router.refresh();
    }

    async function handleDelete() {
        setIsDeleting(true);
        setErrorMessage("");

        const supabase = createClient();

        const { error } = await supabase
            .from("offers")
            .delete()
            .eq("id", offerId)
            .eq("business_id", businessId);

        if (error) {
            setErrorMessage(whatWentWrong(error, "saving an offer"));
            setIsDeleting(false);
            setIsDeleteDialogOpen(false);
            return;
        }

        router.push(`/business/${businessId}/offers`);
        router.refresh();
    }

    // The same shape the page showed while it waited for the plan: this
    // is the second half of one wait, not a different screen.
    if (isLoading) {
        return <EditOfferLoading />;
    }

    if (!offer) {
        return (
            <div>
                <Card className="border-red-200">
                    <CardContent className="p-8">
                        <Alert kind="error">
                            <AlertTitle>Offer unavailable</AlertTitle>
                            <AlertDescription>
                                {errorMessage || "Offer not found."}
                            </AlertDescription>
                        </Alert>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="text-brand-paper">
            <div>
                <form onSubmit={handleSubmit(onSubmit, (fieldErrors) => {
                        // Fields the editor draws complain under
                        // themselves. One it does not draw has nowhere
                        // to do that, and used to fail in silence -- so
                        // only those are said out loud here, and only
                        // when there is nothing else on screen to read.
                        const unseen = Object.entries(fieldErrors).find(
                            ([name, problem]) =>
                                !EDITOR_FIELDS.has(name) && problem?.message,
                        );

                        const message = unseen?.[1]?.message;
                        setErrorMessage(typeof message === "string" ? message : "");
                    })} noValidate>
                    <OfferEditorShell
                        businessName={businessName}
                        accent={accent}
                        title="Edit offer"
                        intro="Change it and the new words are live straight away."
                        backHref={`/business/${businessId}/offers`}
                        busy={isSaving || isDeleting}
                        canPublish
                        publishLabel="Save changes"
                        preview={{
                            kind: (draft.kind ?? "freebie") as OfferKind,
                            kindValue: draft.kindValue,
                            kindQuantity: draft.kindQuantity,
                            kindItem: draft.kindItem,
                            discount: draft.discount,
                            condition: draft.kindCondition,
                            description: draft.description,
                            terms: draft.terms,
                            ...availabilityParts(draft),
                            expiresAt: draft.expiresAt,
                            // The offer's own page draws the photo
                            // above the band, so the preview has to:
                            // the card the editor shows is meant to
                            // be the one the customer opens.
                            photo:
                                photoUrl ??
                                (clearPhoto ? null : storedImage(offer.image_url)),
                        }}
                    >
                        <OfferEditorFields
                            savedImageUrl={clearPhoto ? null : offer.image_url}
                            imageProblem={photoProblem || undefined}
                            onImageChange={(file, previewUrl) => {
                                setPhoto(file);
                                setPhotoUrl(previewUrl);
                                setPhotoProblem("");
                                if (file) setClearPhoto(false);
                            }}
                            onImageRemove={() => {
                                setPhoto(null);
                                setPhotoUrl(null);
                                setClearPhoto(true);
                            }}
                            register={register}
                            control={control as never}
                            errors={errors}
                            kind={(draft.kind ?? "freebie") as OfferKind}
                            businessId={businessId}
                            canSchedule={canSchedule}
                        />

                            {errorMessage && (
                                <Alert kind="error">
                                    <AlertTitle>Unable to save changes</AlertTitle>

                                    <AlertDescription>
                                        {errorMessage}
                                    </AlertDescription>
                                </Alert>
                            )}

                            {/* The shell carries Save changes; this is
                                the one action it has no place for. */}
                            <div className="flex">
                                <Button size="sm"
                                    type="button"
                                    disabled={isSaving || isDeleting}
                                    onClick={() => setIsDeleteDialogOpen(true)}
                                    variant="danger"
                                >
                                    Delete offer
                                </Button>
                            </div>
                    </OfferEditorShell>
                </form>

                <Dialog
                    open={isDeleteDialogOpen}
                    onOpenChange={setIsDeleteDialogOpen}
                >
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Delete this offer?</DialogTitle>

                            <DialogDescription>
                                This can&rsquo;t be undone. The offer and its page go for
                                good.
                            </DialogDescription>
                        </DialogHeader>

                        {/* The two things people don't think of: the
                            offers customers are holding, and the poster
                            already stuck in the window. */}
                        <ul className="space-y-2 text-sm text-brand-ink/75">
                            {attached.claims > 0 && (
                                <li>
                                    <strong className="font-semibold text-brand-ink">
                                        {attached.claims === 1
                                            ? "1 customer has claimed it."
                                            : `${attached.claims} customers have claimed it.`}
                                    </strong>{" "}
                                    Their copy goes with the offer and can&rsquo;t be
                                    redeemed afterwards.
                                </li>
                            )}

                            {attached.codes > 0 && (
                                <li>
                                    <strong className="font-semibold text-brand-ink">
                                        {attached.codes === 1
                                            ? "1 QR code points at it."
                                            : `${attached.codes} QR codes point at it.`}
                                    </strong>{" "}
                                    The code keeps working: a scan lands on your business
                                    page, with a note that the offer has ended, so nobody
                                    reaches a dead end. From your QR page you can point
                                    the poster at another offer without reprinting it.
                                </li>
                            )}

                            {attached.claims === 0 && attached.codes === 0 && (
                                <li>
                                    Nobody has claimed it and no QR code points at it, so
                                    nothing else is affected.
                                </li>
                            )}
                        </ul>

                        <DialogFooter>
                            <Button
                                size="lg"
                                type="button"
                                variant="onInk"
                                onClick={() => setIsDeleteDialogOpen(false)}
                                disabled={isDeleting}
                            >
                                Cancel
                            </Button>

                            <Button
                                size="lg"
                                type="button"
                                variant="danger"
                                onClick={handleDelete}
                                disabled={isDeleting}
                            >
                                {isDeleting ? "Deleting…" : "Delete offer"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
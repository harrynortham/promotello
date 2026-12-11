// The offer form's rules and the row it writes, with no React in them.
//
// Lifted out of components/offer-fields.tsx so they can be unit tested:
// the unit runner loads .ts only, which is why a schema this central had
// no test and why "Any small print?" could be required for months while
// the field said it was optional.

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

import { offerInOneSentence } from "@/lib/offer-sentence";
import {
    HEADLINE_MAX,
    CONDITION_MAX,
    ITEM_MAX,
    OFFER_KINDS,
    isOfferKind,
    kindTakes,
    offerHeadline,
    offerKind,
    type OfferKind,
} from "@/lib/offer-kinds";
import { availabilityLine, availabilityParts, enforcedSchedule, weekdayOrder } from "@/lib/schedule";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";
import { optionalText, requiredText } from "@/lib/validation";
import { createClient } from "@/utils/supabase/client";

function todayInUk() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIME_ZONE }).format(new Date());
}

// The type and its inputs, as text because that is what an input holds;
// kindRow() turns them into numbers and nulls. Each is checked by
// checkKind() below, but only when the chosen type asks for it. Shared
// so the admin's correction form has the same rules as the business's.
export const kindFields = {
    kind: z.string().min(1, "Choose a type of offer."),
    kindValue: z.string().trim(),
    kindQuantity: z.string().trim(),
    kindItem: z.string().trim(),
    // What they have to buy to get it; empty when there is nothing.
    //
    // Optional, because not every form that shares these fields asks
    // for it: the admin correction form (20270403090000 added this
    // column after that form was written) sends no kindCondition at
    // all, and a required string turned that into "expected string,
    // received undefined" on a field it does not draw.
    kindCondition: z
        .string()
        .trim()
        .max(CONDITION_MAX, `Keep this under ${CONDITION_MAX} characters.`)
        .optional(),
    // Only "Something else" writes the headline by hand.
    discount: z.string().trim(),
};

export function offerKindSchema() {
    return z.object(kindFields).superRefine(checkKind);
}

export type KindInput = z.input<ReturnType<typeof offerKindSchema>>;

// When it can be used and who it is for. "when" is the radio; the days
// and times under it only mean anything for the two it names, and
// offerRow() clears them when it doesn't.
export const availabilityFields = {
    // The editor has no "When can it be used?" radio any more
    // (mockup 57): the day pills and the time fields are the answer.
    // Optional so the screens that still ask can keep asking.
    when: z.enum(["any", "days", "times"]).optional(),
    availableDays: z.array(z.number()),
    availableFrom: z.string(),
    availableUntil: z.string(),
    audience: z.enum(["everyone", "new_customers"]),
    // Growth only: the window the till enforces as well as prints.
    enforceSchedule: z.boolean(),
};

export function offerAvailabilitySchema() {
    return z.object(availabilityFields).superRefine(checkAvailability);
}

export type AvailabilityInput = z.input<ReturnType<typeof offerAvailabilitySchema>>;

// What an admin can put right on a live offer without the business: the
// type, and when it can be used. Same fields, same rules.
export function offerCorrectionSchema() {
    return z
        .object({ ...kindFields, ...availabilityFields })
        .superRefine(checkKind)
        .superRefine(checkAvailability);
}

export type CorrectionInput = z.input<ReturnType<typeof offerCorrectionSchema>>;

function checkAvailability(
    values: { when?: string; availableDays: number[]; availableFrom: string; availableUntil: string },
    ctx: z.RefinementCtx,
) {
    // Before anything that depends on how the form asked, because it is
    // true of any two times: an end earlier in the day than the start
    // is the next morning -- happy hour from 6pm until 1am -- and the
    // same time twice is the one case that cannot mean that.
    //
    // It sat below the `when` gates, which the editor does not set, so
    // the editor let it through and the database refused the insert
    // with its own constraint name in front of the business (H8).
    if (values.availableFrom && values.availableUntil && values.availableFrom === values.availableUntil) {
        ctx.addIssue({
            code: "custom",
            path: ["availableUntil"],
            message: "The start and end times are the same.",
        });
    }

    if (values.when === "any") return;

    // The editor (mockup 57) dropped the "When can it be used?" radio,
    // so `when` is simply absent there. Every day pill starts switched
    // on and an empty list means "every day" -- availabilityParts()
    // turns it into no days at all, which reads as "Any time".
    //
    // Without this the pills looked full, the form refused to save and
    // the only explanation was an error on a field the editor does not
    // draw, so "Put it live" did nothing and said nothing.
    if (values.when === undefined || values.when === null || values.when === "") return;

    if (values.availableDays.length === 0) {
        ctx.addIssue({ code: "custom", path: ["availableDays"], message: "Pick at least one day." });
    }

    if (values.when !== "times") return;

    if (!values.availableFrom && !values.availableUntil) {
        ctx.addIssue({ code: "custom", path: ["availableFrom"], message: "Add a start or an end time." });
        return;
    }

}

export function offerSchema({ minRedemptions = 1, allowPastExpiry = false } = {}) {
    return z.object({
        // Neither is asked for any more: the editor (mockup 57) has no
        // title box and no category picker. The headline the business
        // chooses becomes the title in offerRow below, and the category
        // comes from the business itself.
        //
        // They have to stay optional rather than be deleted, because
        // both still ride along in the form's values -- and while they
        // were required, every publish failed validation on a field
        // that was not on screen, so the button did nothing and said
        // nothing.
        title: z.string().max(160, "Keep the title under 160 characters.").optional(),
        category: z.string().optional(),
        ...kindFields,
        ...availabilityFields,
        // Optional: the offer already says itself, and offerRow falls
        // back to that sentence when this is left empty. The column
        // is still not null, so something always lands in it.
        description: z.string().trim().max(5000, "Keep the description under 5000 characters."),
        // Empty runs until they stop it (20270404090000).
        expiresAt: z
            .string()
            .refine(
                (value) => value === "" || allowPastExpiry || value >= todayInUk(),
                "Choose today or a later date.",
            ),
        maxRedemptions: z
            .string()
            .trim()
            .refine((value) => !value || /^\d+$/.test(value), "Use a whole number, or leave it empty for unlimited.")
            .transform((value) => (value ? Number(value) : null))
            .refine((value) => value === null || value >= Math.max(minRedemptions, 1), {
                message:
                    minRedemptions > 1
                        ? `The limit can't be lower than the ${minRedemptions} already claimed.`
                        : "Use a number greater than zero.",
            }),
        // Optional, which is what the field says: "Any small print?
        // Shown under 'Offer terms' on the offer's own page. Leave it
        // empty if there isn't one." It was required, so an offer
        // written from scratch
        // could not be saved at all -- the publish button failed on a
        // rule the screen promised did not apply, including the offer
        // somebody writes on the last step of setup.
        //
        // offerRow below already turns an empty value into "Each
        // customer can grab it once.", a line that could never run.
        terms: optionalText("The small print", 5000),
    }).superRefine(checkKind).superRefine(checkAvailability);
}

export type OfferInput = z.input<ReturnType<typeof offerSchema>>;
export type OfferValues = z.output<ReturnType<typeof offerSchema>>;

// What the chosen type needs, and nothing else: a percentage is not asked
// for on a freebie. Messages land under their own field and say what to
// do, the way lib/validation.ts writes them.
function checkKind(
    values: { kind: string; kindValue: string; kindQuantity: string; kindItem: string; kindCondition?: string; discount: string },
    ctx: z.RefinementCtx,
) {
    const kind = values.kind;

    // Nothing picked yet: "Choose a type of offer." has already been said.
    if (!isOfferKind(kind)) return;

    function problem(path: string, message: string) {
        ctx.addIssue({ code: "custom", path: [path], message });
    }

    if (kindTakes(kind, "value")) {
        const amount = Number(values.kindValue);
        const given = values.kindValue !== "" && Number.isFinite(amount);

        if (kind === "percent_off") {
            if (!given || !Number.isInteger(amount) || amount < 1 || amount > 100) {
                problem("kindValue", "Enter a percentage between 1 and 100.");
            }
        } else if (!given || amount <= 0) {
            problem("kindValue", "Enter an amount, like 5 or 2.50.");
        }
    }

    if (kindTakes(kind, "quantity")) {
        const quantity = Number(values.kindQuantity);

        if (
            values.kindQuantity === "" ||
            !Number.isInteger(quantity) ||
            quantity < 2 ||
            quantity > 10
        ) {
            problem("kindQuantity", "Enter how many they get, between 2 and 10.");
        }
    }

    if (kindTakes(kind, "item")) {
        if (offerKind(kind).itemRequired && !values.kindItem) {
            problem(
                "kindItem",
                kind === "freebie"
                    ? "Enter what's free, like pastry or side."
                    : "Enter what the price is for, like beard trim.",
            );
        }

        if (values.kindItem.length > ITEM_MAX) {
            problem("kindItem", `That can be up to ${ITEM_MAX} characters.`);
        }
    }

    if (kind === "other") {
        if (!values.discount) {
            problem("discount", "Enter the offer as it should appear, like 3rd half price.");
        }

        if (values.discount.length > HEADLINE_MAX) {
            problem("discount", `The offer can be up to ${HEADLINE_MAX} characters.`);
        }
    }
}

type KindFields = {
    kind?: string | null;
    kindValue?: string | null;
    kindQuantity?: string | null;
    kindItem?: string | null;
    kindCondition?: string | null;
    discount?: string | null;
};

// The type's inputs as the columns hold them: a number, or null where the
// type doesn't use it, so switching type never leaves a stale number
// behind.
function kindParts(values: KindFields) {
    const kind: OfferKind = isOfferKind(values.kind) ? values.kind : "other";
    const amount = (values.kindValue ?? "").trim();
    const count = (values.kindQuantity ?? "").trim();
    const item = (values.kindItem ?? "").trim();
    const condition = (values.kindCondition ?? "").trim();

    return {
        kind,
        value: kindTakes(kind, "value") && amount !== "" ? Number(amount) : null,
        quantity: kindTakes(kind, "quantity") && count !== "" ? Number(count) : null,
        item: (kindTakes(kind, "item") && item.slice(0, ITEM_MAX)) || null,
        condition: (kindTakes(kind, "item") && condition.slice(0, CONDITION_MAX)) || null,
        text: values.discount ?? "",
    };
}

// The headline as it will read, for the line under the inputs and the
// preview card. Empty until there is something true to say.
export function draftHeadline(values: KindFields) {
    return offerHeadline(kindParts(values));
}

// The four columns and the headline built from them.
export function kindRow(values: KindFields) {
    const parts = kindParts(values);

    return {
        // Built, never typed, so "20% offer" can't happen.
        discount: offerHeadline(parts),
        kind: parts.kind,
        kind_value: parts.value,
        kind_quantity: parts.quantity,
        kind_item: parts.item,
        kind_condition: parts.condition,
    };
}

// The offers row for the values and schedule. Scheduled offers describe
// their days and times unless the business wrote its own availability.
export function offerRow(values: OfferValues) {
    const parts = availabilityParts(values);

    const kind = kindRow(values);

    // The editor asks what the offer is, not how to advertise it
    // (mockup 57): there is no title, description or terms box any
    // more. They are still columns every other surface reads, so they
    // are written from the same parts the ticket is -- one wording,
    // not two that can disagree.
    return {
        title: kind.discount,
        // `|| null`, not `?? null`: the field holds "" when the
        // business has no category, and "" is not a uuid -- Postgres
        // refused the whole insert, so those businesses could not
        // create an offer at all.
        category_id: values.category || null,
        ...kind,
        // Theirs when they write one. Otherwise the offer says itself,
        // which is better than an empty line on the card.
        description:
            values.description?.trim() ||
            offerInOneSentence({
                headline: kindParts(values),
                availability: parts,
                expiresAt: values.expiresAt,
            }),
        // Which of those two it was. Edit reads it to decide whether to
        // write the sentence again from the parts as they now are, or
        // leave words a business chose alone (H7, 20270521090000).
        description_generated: !values.description?.trim(),
        // Built, never typed, so every card says it the same way.
        availability: availabilityLine(parts),
        available_days: parts.days,
        available_from: parts.from,
        available_until: parts.until,
        audience: parts.audience,
        // The same answer again, in the columns the till reads — only
        // when the business asked for it to be enforced.
        ...enforcedSchedule(parts, values.enforceSchedule),
        // Null, not "", or the date column refuses it.
        expires_at: values.expiresAt || null,
        // Theirs when they write one; otherwise the line the editor
        // prints under the cap, which is what redeem_offer() has
        // always enforced anyway.
        terms: values.terms?.trim() || "Each customer can grab it once.",
        max_redemptions: values.maxRedemptions,
    };
}

const imageTypes = ["image/jpeg", "image/png", "image/webp"];

// Why an image can't be used, or null if it's fine.
export function imageProblem(file: File | null) {
    if (!file) return null;
    if (!imageTypes.includes(file.type)) return "Please upload a JPG, PNG or WebP image.";
    if (file.size > 5 * 1024 * 1024) return "The image must be smaller than 5MB.";
    return null;
}

export async function uploadOfferImage(supabase: SupabaseClient, businessId: string, file: File) {
    const extension = file.name.split(".").pop() ?? "jpg";
    const path = `${businessId}/offer-${crypto.randomUUID()}.${extension}`;

    const { error } = await supabase.storage
        .from("offer-images")
        .upload(path, file, { upsert: false, contentType: file.type });

    if (error) return { error: error.message };

    return { url: supabase.storage.from("offer-images").getPublicUrl(path).data.publicUrl };
}

// Whether the description on an offer is one we wrote (H7).
//
// The editor's Description box is optional: left empty, offerRow writes
// the offer as a sentence instead, so the card is never bare. Edit then
// loaded that sentence back into the box, which made it theirs -- and
// from that moment it was frozen. Change the headline and the poster's
// line, the public page's "About this offer" and the staff redeem
// screen's "WHAT THEY GET" all kept the old deal, so the customer and
// the person serving them were reading two different offers.
//
// description_generated records it from now on (20270521090000). Rows
// written before that column have it false, so they are also checked
// the only other way there is: an offer whose stored description is
// exactly the sentence its own columns produce was not typed by
// anybody. A business that typed that sentence word for word is
// indistinguishable, and nothing is lost if we rewrite it to itself.
export function weWroteIt(offer: {
    description: string;
    description_generated?: boolean | null;
    kind: string;
    kind_value: number | null;
    kind_quantity: number | null;
    kind_item: string | null;
    kind_condition: string | null;
    available_days: number[] | null;
    available_from: string | null;
    available_until: string | null;
    audience: string;
    expires_at: string | null;
}) {
    if (offer.description_generated) return true;
    if (!offer.description.trim()) return true;

    const parts = availabilityParts({
        availableDays: offer.available_days ?? [],
        availableFrom: (offer.available_from ?? "").slice(0, 5),
        availableUntil: (offer.available_until ?? "").slice(0, 5),
        audience: offer.audience === "new_customers" ? "new_customers" : "everyone",
    });

    const ours = offerInOneSentence({
        headline: kindParts({
            kind: offer.kind,
            kindValue: offer.kind_value === null ? "" : String(offer.kind_value),
            kindQuantity: offer.kind_quantity === null ? "" : String(offer.kind_quantity),
            kindItem: offer.kind_item ?? "",
            kindCondition: offer.kind_condition ?? "",
            discount: offer.description,
        }),
        availability: parts,
        expiresAt: offer.expires_at,
    });

    return offer.description.trim() === ours.trim();
}

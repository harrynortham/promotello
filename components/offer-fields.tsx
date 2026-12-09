"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FiLock } from "react-icons/fi";
import type {
    Control,
    FieldErrors,
    UseFormRegister,
    UseFormGetValues,
    UseFormRegisterReturn,
    UseFormSetValue,
} from "react-hook-form";
import { useWatch } from "react-hook-form";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { OfferSection } from "@/components/offer-editor-shell";
import { offerInOneSentence } from "@/lib/offer-sentence";
import { CategorySelect, nativeSelectClassName } from "@/components/category-select";
import { invalidProps } from "@/components/field-error";
import {
    getCategoryGroups,
    offerTitleExample,
    type CategoryGroup,
} from "@/lib/categories";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/utils/supabase/client";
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
import { requiredText } from "@/lib/validation";
import { Alert, AlertDescription, AlertFieldError } from "@/components/ui/alert";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// The fields, rules and image upload shared by the new and edit offer
// forms.
//
// Two things on this form are built rather than typed, for the same
// reason — a business shouldn't have to word them, and we shouldn't have
// to read what they wrote:
//
// - "The offer" is a type and the numbers that type needs; the headline
//   comes from lib/offer-kinds.ts.
// - "When can it be used?" and "Who is it for?" are pickers; the line
//   comes from availabilityLine() in lib/schedule.ts.
//
// The days and times are also what the till enforces, for a business on
// Growth that asks for it — one answer, not the two the form used to
// ask for.

// The rules and the row now live in lib/offer-schema.ts, where a test
// can reach them. Imported for the components below, and re-exported so
// every caller is unchanged.
import {
    draftHeadline,
    kindRow,
    offerRow,
    imageProblem,
    uploadOfferImage,
    type KindInput,
    type AvailabilityInput,
    type CorrectionInput,
    type OfferInput,
    type OfferValues,
} from "@/lib/offer-schema";


export {
    kindFields,
    offerKindSchema,
    availabilityFields,
    offerAvailabilitySchema,
    offerCorrectionSchema,
    offerSchema,
    draftHeadline,
    kindRow,
    offerRow,
    imageProblem,
    uploadOfferImage,
} from "@/lib/offer-schema";
export type {
    KindInput,
    AvailabilityInput,
    CorrectionInput,
    OfferInput,
    OfferValues,
} from "@/lib/offer-schema";


function Required() {
    return <span className="text-brand-accent-text">*</span>;
}

// What each type calls its inputs. The label says what to type, so the
// example underneath doesn't have to do both jobs.
const kindInputWords: Record<
    OfferKind,
    {
        value?: { label: string; placeholder: string; unit: "%" | "£"; step: string };
        quantity?: { label: string; placeholder: string };
        item?: { label: string; placeholder: string };
    }
> = {
    percent_off: {
        value: { label: "Percentage off", placeholder: "20", unit: "%", step: "1" },
        item: { label: "What it's on (optional)", placeholder: "pints" },
    },
    money_off: {
        value: { label: "Amount off", placeholder: "5", unit: "£", step: "0.01" },
        item: { label: "What it's on (optional)", placeholder: "a cut and finish" },
    },
    two_for_one: {
        item: { label: "What it's on (optional)", placeholder: "cocktails" },
    },
    multi_buy: {
        quantity: { label: "How many", placeholder: "2" },
        value: { label: "For a total of", placeholder: "15", unit: "£", step: "0.01" },
    },
    fixed_price: {
        value: { label: "Price", placeholder: "8", unit: "£", step: "0.01" },
        item: { label: "What it's for", placeholder: "beard trim" },
    },
    freebie: {
        item: { label: "What's free", placeholder: "pastry" },
    },
    other: {},
};

// A number with its unit beside it, so "20" reads as 20% and not £20.
function AmountInput({
    id,
    unit,
    step,
    placeholder,
    registration,
    invalid,
}: {
    id: string;
    unit: "%" | "£";
    step: string;
    placeholder: string;
    registration: UseFormRegisterReturn;
    invalid: { "aria-invalid"?: true; "aria-describedby"?: string };
}) {
    return (
        <div className="relative">
            {unit === "£" && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-brand-ink/60 md:text-sm"
                >
                    £
                </span>
            )}

            <Input
                id={id}
                type="number"
                inputMode="decimal"
                min={unit === "%" ? 1 : 0}
                step={step}
                placeholder={placeholder}
                className={unit === "£" ? "pl-7" : "pr-8"}
                {...registration}
                {...invalid}
            />

            {unit === "%" && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-base text-brand-ink/60 md:text-sm"
                >
                    %
                </span>
            )}
        </div>
    );
}

// The type, then only the inputs that type needs, then the headline they
// add up to. Typed on the kind fields alone, so the offer forms and the
// admin's correction form share it.
export function OfferKindFields({
    register,
    errors,
    control,
}: {
    register: UseFormRegister<KindInput>;
    errors: FieldErrors<KindInput>;
    control: Control<KindInput, unknown, unknown>;
}) {
    const draft = useWatch({ control, name: ["kind", "kindValue", "kindQuantity", "kindItem", "discount"] });
    const [kind, kindValue, kindQuantity, kindItem, discount] = draft;
    const chosen = isOfferKind(kind) ? kind : null;
    const spec = chosen ? offerKind(chosen) : null;
    const words = chosen ? kindInputWords[chosen] : null;
    const headline = chosen
        ? draftHeadline({ kind, kindValue, kindQuantity, kindItem, discount })
        : "";

    return (
        <div className="space-y-2">
            <Label htmlFor="kind">
                Type of offer <Required />
            </Label>

            <select
                id="kind"
                className={nativeSelectClassName}
                {...register("kind")}
                {...invalidProps("kind-error", errors.kind)}
            >
                <option value="" disabled>
                    Choose a type
                </option>

                {OFFER_KINDS.map((option) => (
                    <option key={option.kind} value={option.kind}>
                        {option.label}
                    </option>
                ))}
            </select>

            <AlertFieldError id="kind-error">{errors.kind?.message}</AlertFieldError>

            {chosen && spec && words && (
                <div className="space-y-3 pt-1">
                    {(words.quantity || words.value) && (
                        <div className={words.quantity && words.value ? "grid grid-cols-2 gap-3" : undefined}>
                            {words.quantity && (
                                <div className="space-y-2">
                                    <Label htmlFor="kindQuantity">{words.quantity.label}</Label>

                                    <Input
                                        id="kindQuantity"
                                        type="number"
                                        inputMode="numeric"
                                        min={2}
                                        max={10}
                                        step="1"
                                        placeholder={words.quantity.placeholder}
                                        {...register("kindQuantity")}
                                        {...invalidProps("kindQuantity-error", errors.kindQuantity)}
                                    />

                                    <AlertFieldError id="kindQuantity-error">{errors.kindQuantity?.message}</AlertFieldError>
                                </div>
                            )}

                            {words.value && (
                                <div className="space-y-2">
                                    <Label htmlFor="kindValue">{words.value.label}</Label>

                                    <AmountInput
                                        id="kindValue"
                                        unit={words.value.unit}
                                        step={words.value.step}
                                        placeholder={words.value.placeholder}
                                        registration={register("kindValue")}
                                        invalid={invalidProps("kindValue-error", errors.kindValue)}
                                    />

                                    <AlertFieldError id="kindValue-error">{errors.kindValue?.message}</AlertFieldError>
                                </div>
                            )}
                        </div>
                    )}

                    {words.item && (
                        <div className="space-y-2">
                            <Label htmlFor="kindItem">
                                {words.item.label} {spec.itemRequired && <Required />}
                            </Label>

                            <Input
                                id="kindItem"
                                maxLength={ITEM_MAX}
                                placeholder={words.item.placeholder}
                                {...register("kindItem")}
                                {...invalidProps("kindItem-error", errors.kindItem)}
                            />

                            <AlertFieldError id="kindItem-error">{errors.kindItem?.message}</AlertFieldError>
                        </div>
                    )}

                    {chosen === "other" && (
                        <div className="space-y-2">
                            <Label htmlFor="discount">
                                The offer <Required />
                            </Label>

                            <Input
                                id="discount"
                                maxLength={HEADLINE_MAX}
                                placeholder="3rd half price"
                                {...register("discount")}
                                {...invalidProps("discount-error", errors.discount)}
                            />

                            <AlertFieldError id="discount-error">{errors.discount?.message}</AlertFieldError>

                            <p className="text-xs leading-5 text-muted-foreground">
                                Use this only if none of the others fit. It won&apos;t
                                appear in the type filter.
                            </p>
                        </div>
                    )}

                    {chosen !== "other" && (
                        <p className="text-xs leading-5 text-muted-foreground">
                            For example: {spec.example}.
                        </p>
                    )}

                    {headline && (
                        <p className="text-xs leading-5 text-brand-ink/70">
                            On your card:{" "}
                            <strong className="font-semibold text-brand-ink">{headline}</strong>
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const whenOptions = [
    { value: "any", label: "Any time you're open" },
    { value: "days", label: "Certain days" },
    { value: "times", label: "Certain days and times" },
] as const;

const audienceOptions = [
    { value: "everyone", label: "Everyone" },
    { value: "new_customers", label: "New customers only" },
] as const;

// A radio that reads as a row you can press anywhere on, rather than a
// dot with some words beside it.
function Choice({
    id,
    value,
    label,
    registration,
}: {
    id: string;
    value: string;
    label: string;
    registration: UseFormRegisterReturn;
}) {
    return (
        <label
            htmlFor={id}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-brand-ink/10 px-3 py-2.5 text-sm transition has-checked:border-brand-accent-text has-checked:bg-brand-accent/5"
        >
            <input
                id={id}
                type="radio"
                value={value}
                className="size-4 shrink-0 accent-brand-accent"
                {...registration}
            />
            {label}
        </label>
    );
}

// When it can be used, who it is for, and whether the till holds anyone
// to it. The line underneath is what the card will say.
//
// The days and times are not a Growth feature: every business can say
// when its offer runs. What Growth buys is the tick-box — having staff
// held to it at the till.
export function OfferAvailabilityFields({
    register,
    errors,
    control,
    setValue,
    getValues,
    businessId,
    canSchedule,
    currentLine,
    hideEnforcement = false,
}: {
    register: UseFormRegister<AvailabilityInput>;
    errors: FieldErrors<AvailabilityInput>;
    control: Control<AvailabilityInput, unknown, unknown>;
    setValue: UseFormSetValue<AvailabilityInput>;
    getValues: UseFormGetValues<AvailabilityInput>;
    businessId: string;
    canSchedule: boolean;
    // An offer whose line was written before these pickers existed. The
    // note says what customers see now, because saving replaces it.
    currentLine?: string | null;
    // For a form that writes what the card says and nothing else — the
    // admin's. Whether staff are held to the window is the business's to
    // ask for, on its own plan.
    hideEnforcement?: boolean;
}) {
    // The enforce box isn't watched: it changes nothing on screen, and
    // the line it would affect is the same either way.
    const draft = useWatch({
        control,
        name: ["when", "availableDays", "availableFrom", "availableUntil", "audience"],
    });
    const [when, availableDays, availableFrom, availableUntil, audience] = draft;
    const days = availableDays ?? [];
    const chosen = when === "days" || when === "times";
    const line = availabilityLine(
        availabilityParts({ when, availableDays: days, availableFrom, availableUntil, audience }),
    );

    // Read from the form rather than from what was last rendered: two
    // chips pressed in the same frame would otherwise both start from
    // the same days, and the first press would be lost.
    function toggleDay(day: number) {
        const current = getValues("availableDays") ?? [];
        const next = current.includes(day) ? current.filter((value) => value !== day) : [...current, day];

        setValue("availableDays", next.sort((a, b) => a - b), { shouldValidate: true, shouldDirty: true });
    }

    return (
        <div className="space-y-5">
            {currentLine && (
                <Alert kind="info"><AlertDescription>
                    Customers currently see: &ldquo;{currentLine}&rdquo;. Choose the days
                    and times below and saving will replace it.
                </AlertDescription></Alert>
            )}

            <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-medium">
                    When can it be used? <Required />
                </legend>

                <div className="grid gap-2 sm:grid-cols-3">
                    {whenOptions.map((option) => (
                        <Choice
                            key={option.value}
                            id={`when-${option.value}`}
                            value={option.value}
                            label={option.label}
                            registration={register("when")}
                        />
                    ))}
                </div>

                {chosen && (
                    <div className="space-y-4 pt-2">
                        <div>
                            <p className="text-sm font-medium">Days</p>

                            <div className="mt-2 flex flex-wrap gap-2">
                                {weekdayOrder.map((day) => {
                                    const on = days.includes(day);

                                    return (
                                        <button
                                            key={day}
                                            type="button"
                                            aria-pressed={on}
                                            onClick={() => toggleDay(day)}
                                            className={`cursor-pointer rounded-full border px-3 py-1 text-sm transition ${on ? "border-brand-accent-text bg-brand-accent text-brand-on-accent" : "border-brand-ink/15 bg-white hover:border-brand-ink/40"}`}
                                        >
                                            {dayLabels[day]}
                                        </button>
                                    );
                                })}
                            </div>

                            <AlertFieldError id="availableDays-error">{errors.availableDays?.message}</AlertFieldError>
                        </div>

                        {when === "times" && (
                            <div className="grid max-w-sm grid-cols-2 gap-3">
                                <div className="space-y-2">
                                    <Label htmlFor="availableFrom">From</Label>

                                    <Input
                                        id="availableFrom"
                                        type="time"
                                        {...register("availableFrom")}
                                        {...invalidProps("availableFrom-error", errors.availableFrom)}
                                    />

                                    <AlertFieldError id="availableFrom-error">{errors.availableFrom?.message}</AlertFieldError>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="availableUntil">Until</Label>

                                    <Input
                                        id="availableUntil"
                                        type="time"
                                        {...register("availableUntil")}
                                        {...invalidProps("availableUntil-error", errors.availableUntil)}
                                    />

                                    <AlertFieldError id="availableUntil-error">{errors.availableUntil?.message}</AlertFieldError>
                                </div>
                            </div>
                        )}

                        {/* Leaving one end empty is an answer: "until 10am"
                            runs from opening, "from 5pm" until closing. */}
                        {when === "times" && (
                            <p className="text-xs leading-5 text-muted-foreground">
                                Leave one empty for an open end: until 10am, or from 5pm.
                            </p>
                        )}

                        {hideEnforcement ? null : canSchedule ? (
                            <label
                                htmlFor="enforceSchedule"
                                className="flex cursor-pointer items-start gap-3 rounded-xl border border-brand-ink/10 p-4 text-sm"
                            >
                                <input
                                    id="enforceSchedule"
                                    type="checkbox"
                                    className="mt-0.5 size-4 shrink-0 accent-brand-accent"
                                    {...register("enforceSchedule")}
                                />

                                <span>
                                    <span className="font-medium">
                                        Only let staff redeem it at these times
                                    </span>

                                    <span className="mt-1 block text-brand-ink/65">
                                        Anyone can claim it whenever they see it. Outside
                                        these times their voucher won&apos;t mark as used,
                                        and the screen tells them when to come back — so
                                        your staff never have to. Times are UK time.
                                    </span>
                                </span>
                            </label>
                        ) : (
                            <div className="flex gap-3 rounded-xl border border-dashed border-brand-ink/20 p-4 text-sm">
                                <FiLock aria-hidden="true" className="mt-0.5 shrink-0 text-brand-ink/65" />

                                <div className="text-brand-ink/65">
                                    <p>
                                        <strong className="text-brand-ink">
                                            Want the voucher to say no for you?
                                        </strong>{" "}
                                        As it stands these times are a request. Someone can
                                        turn up at six on a Saturday with this voucher, and
                                        it is your staff who have to decide whether to
                                        argue — most will just let it go, and the discount
                                        lands on your busiest hour instead of your quietest.
                                    </p>

                                    <p className="mt-2">
                                        On Growth, scanning it outside these times shows
                                        &ldquo;Not valid right now&rdquo; and when to come
                                        back, with no button to mark it used. Nobody behind
                                        the counter has to be the one refusing.{" "}
                                        <Link
                                            href={`/business/${businessId}/billing`}
                                            className="font-medium text-brand-accent-text underline"
                                        >
                                            See Growth
                                        </Link>
                                        .
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </fieldset>

            <fieldset className="space-y-2">
                <legend className="mb-2 text-sm font-medium">Who is it for?</legend>

                <div className="grid gap-2 sm:grid-cols-2">
                    {audienceOptions.map((option) => (
                        <Choice
                            key={option.value}
                            id={`audience-${option.value}`}
                            value={option.value}
                            label={option.label}
                            registration={register("audience")}
                        />
                    ))}
                </div>
            </fieldset>

            <p className="text-xs leading-5 text-brand-ink/70">
                On your card:{" "}
                <strong className="font-semibold text-brand-ink">{line}</strong>
            </p>

        </div>
    );
}

export function OfferFields({
    register,
    errors,
    control,
    setValue,
    getValues,
    businessId,
    canSchedule,
    defaultCategoryId,
    currentLine,
    minRedemptions = 0,
}: {
    register: UseFormRegister<OfferInput>;
    errors: FieldErrors<OfferInput>;
    control: Control<OfferInput, unknown, OfferValues>;
    setValue: UseFormSetValue<OfferInput>;
    getValues: UseFormGetValues<OfferInput>;
    businessId: string;
    canSchedule: boolean;
    defaultCategoryId?: string | null;
    // The line a legacy offer shows today; see OfferAvailabilityFields.
    currentLine?: string | null;
    // Already claimed, when editing.
    minRedemptions?: number;
}) {
    // The categories, loaded the same way the picker loads them, so the
    // example follows whatever the business chooses rather than the
    // category it started on.
    const [groups, setGroups] = useState<CategoryGroup[]>([]);

    useEffect(() => {
        let watching = true;

        getCategoryGroups(createClient())
            .then((loaded) => {
                if (watching) setGroups(loaded);
            })
            .catch(() => undefined);

        return () => {
            watching = false;
        };
    }, []);

    const chosenCategory = useWatch({ control, name: "category" });
    const titleExample = offerTitleExample(
        (chosenCategory as string) || defaultCategoryId,
        groups,
    );

    return (
        <>
            <OfferSection title="The offer">
            <div className="space-y-2">
                <Label htmlFor="title">
                    Offer title <Required />
                </Label>
                <Input
                    id="title"
                    maxLength={160}
                    // An example from this business's own trade, which
                    // follows the category as they change it.
                    placeholder={titleExample}
                    {...register("title")}
                    {...invalidProps("title-error", errors.title)}
                />
                <AlertFieldError id="title-error">{errors.title?.message}</AlertFieldError>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="category">
                        Category <Required />
                    </Label>
                    <CategorySelect
                        id="category"
                        name="category"
                        defaultValue={defaultCategoryId}
                        registration={register("category")}
                        invalid={invalidProps("category-error", errors.category)}
                    />
                    <AlertFieldError id="category-error">{errors.category?.message}</AlertFieldError>
                </div>

                {/* react-hook-form's generics are invariant, so the big
                    form's register and control don't describe themselves
                    as the smaller form's. The field names and rules are
                    the same object (kindFields) either way, which is what
                    makes this safe. */}
                <OfferKindFields
                    register={register as unknown as UseFormRegister<KindInput>}
                    errors={errors as FieldErrors<KindInput>}
                    control={control as unknown as Control<KindInput, unknown, unknown>}
                />
            </div>

            <div className="space-y-2">
                <Label htmlFor="description">
                    Description <Required />
                </Label>
                <Textarea
                    id="description"
                    maxLength={5000}
                    rows={5}
                    placeholder="Describe what customers will receive."
                    {...register("description")}
                    {...invalidProps("description-error", errors.description)}
                />
                <AlertFieldError id="description-error">{errors.description?.message}</AlertFieldError>
            </div>

            {/* Same invariance as the kind picker above: the names and
                rules are the same object (availabilityFields). */}
            </OfferSection>

            <OfferSection title="When it works">
            <OfferAvailabilityFields
                register={register as unknown as UseFormRegister<AvailabilityInput>}
                errors={errors as FieldErrors<AvailabilityInput>}
                control={control as unknown as Control<AvailabilityInput, unknown, unknown>}
                setValue={setValue as unknown as UseFormSetValue<AvailabilityInput>}
                getValues={getValues as unknown as UseFormGetValues<AvailabilityInput>}
                businessId={businessId}
                canSchedule={canSchedule}
                currentLine={currentLine}
            />
            </OfferSection>

            <OfferSection title="Limits">
            <div className="space-y-2">
                <Label htmlFor="expiresAt">
                    Expiry date <Required />
                </Label>
                <Input
                    id="expiresAt"
                    type="date"
                    {...register("expiresAt")}
                    {...invalidProps("expiresAt-error", errors.expiresAt)}
                />
                <AlertFieldError id="expiresAt-error">{errors.expiresAt?.message}</AlertFieldError>
            </div>

            <div className="space-y-2">
                <Label htmlFor="maxRedemptions">Maximum redemptions</Label>
                <Input
                    id="maxRedemptions"
                    type="number"
                    min={Math.max(minRedemptions, 1)}
                    step="1"
                    placeholder="Leave empty for unlimited"
                    {...register("maxRedemptions")}
                    {...invalidProps("maxRedemptions-error", errors.maxRedemptions)}
                />
                <AlertFieldError id="maxRedemptions-error">{errors.maxRedemptions?.message}</AlertFieldError>
                <p className="text-xs leading-5 text-brand-ink/70">
                    {minRedemptions > 0
                        ? "The limit cannot be lower than the number already claimed. Leave empty for unlimited redemptions."
                        : "Set a limit to create scarcity or control your campaign budget. Leave this empty for unlimited redemptions."}
                </p>
            </div>

            <div className="space-y-2">
                <Label htmlFor="terms">
                    Terms and conditions <Required />
                </Label>
                <Textarea
                    id="terms"
                    maxLength={5000}
                    rows={5}
                    placeholder="Valid once per customer. Cannot be combined with other offers."
                    {...register("terms")}
                    {...invalidProps("terms-error", errors.terms)}
                />
                <AlertFieldError id="terms-error">{errors.terms?.message}</AlertFieldError>
            </div>
            </OfferSection>
        </>
    );
}

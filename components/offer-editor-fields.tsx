"use client";

import { OfferImageField } from "@/components/offer-image-field";
import Link from "next/link";
import {
    Children,
    cloneElement,
    isValidElement,
    type ReactElement,
} from "react";
import { AlertFieldError } from "@/components/ui/alert";
import { Controller, type Control, type UseFormRegister } from "react-hook-form";

import {
    CONDITION_MAX,
    ITEM_MAX,
    OFFER_KINDS,
    kindTakes,
    type OfferKind,
} from "@/lib/offer-kinds";
import { AREA, FIELD } from "@/components/dark-field";
import { cn } from "@/lib/utils";

// The three sections of docs/restyle/mockups/57 (desktop) and 55
// (phone), which ask what the offer is rather than asking a shop to
// write an advert.
//
// What is not here is the point: no title, no category, no
// description, no image, no terms box. The mockup has none of them,
// and the offer is the headline -- the rest is built from these
// fields when it saves, so every other surface still has what it
// reads today.

const PILL =
    "inline-flex min-h-[46px] items-center justify-center rounded-full border-2 border-brand-paper px-[18px] text-[15px] font-semibold transition-colors";
const PILL_ON = "bg-brand-paper text-brand-ink";
const PILL_OFF = "bg-transparent text-brand-paper hover:bg-brand-paper/10";

// The dashboard's one field (243 to 245). This was a cream field on
// a dark page, which is the thing those mockups replaced.
const INPUT = FIELD;

const LABEL = "text-sm font-semibold text-brand-paper";
const HINT = "text-[13px] text-[#A8A39A]";

// Monday first, the way a week is run.
const DAYS = [
    { value: 1, label: "Mon" },
    { value: 2, label: "Tue" },
    { value: 3, label: "Wed" },
    { value: 4, label: "Thu" },
    { value: 5, label: "Fri" },
    { value: 6, label: "Sat" },
    { value: 0, label: "Sun" },
];

// Every field this component draws, each of which shows its own error
// under itself. A schema field missing from here has nowhere on screen
// to complain, so the form says it out loud instead -- see the
// onInvalid handlers in the two offer forms.
export const EDITOR_FIELDS = new Set([
    "kind",
    "kindValue",
    "kindQuantity",
    "kindItem",
    "kindCondition",
    "discount",
    "description",
    "availableDays",
    "availableFrom",
    "availableUntil",
    "audience",
    "enforceSchedule",
    "maxRedemptions",
    "expiresAt",
    "terms",
]);

const AUDIENCES = [
    { value: "everyone", label: "Everyone" },
    { value: "new_customers", label: "New customers only" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="flex flex-col gap-[18px] rounded-3xl bg-[#24221F] p-[26px]">
            <h2 className="font-heading text-[22px] font-extrabold tracking-tight text-brand-paper">
                {title}
            </h2>
            {children}
        </section>
    );
}

function Field({
    htmlFor,
    label,
    hint,
    error,
    children,
}: {
    // Optional: a Field wrapping a picker or a group has no single
    // control to point a label at, and a label pointing at one of
    // several is worse than none (M12).
    htmlFor?: string;
    label: string;
    hint?: string;
    error?: string;
    children: React.ReactNode;
}) {
    const base = htmlFor ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const hintId = hint ? `${base}-hint` : undefined;
    const errorId = error ? `${base}-error` : undefined;

    // The hint and the error describe the control, so they have to be
    // announced with it. They were text sitting beside it and nothing
    // pointed at them: a screen reader read the label and the box and
    // stopped, so "Leave it empty if there isn't one." -- the line
    // whose whole job is to say a required-looking field is optional
    // -- was never heard, and neither was the mistake under it. The
    // control belongs to the caller, so the ids are handed down here,
    // to the one child the label already points at. A Field may hold
    // more than one (the expiry date has a pill beside it), and a
    // Field wrapping a picker or a group has no single control at
    // all, which is why this is by id rather than by position.
    const described = [hintId, errorId].filter(Boolean).join(" ");

    type Described = {
        id?: string;
        "aria-describedby"?: string;
        "aria-invalid"?: boolean;
    };

    const control = htmlFor
        ? Children.map(children, (child) => {
              if (!isValidElement(child)) return child;

              const props = child.props as Described;
              if (props.id !== htmlFor) return child;

              return cloneElement(child as ReactElement<Described>, {
                  "aria-describedby":
                      [props["aria-describedby"], described]
                          .filter(Boolean)
                          .join(" ") || undefined,
                  // Which is also what draws the coral border the dark
                  // field carries for it (245).
                  "aria-invalid": error ? true : props["aria-invalid"],
              });
          })
        : children;

    return (
        <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
            {/* A real label where there is one control to point at, and
                a plain span where the Field wraps a picker or a group
                -- a label pointing at one of several is worse than
                none (M12). */}
            {htmlFor ? (
                <label htmlFor={htmlFor} className={LABEL}>
                    {label}
                </label>
            ) : (
                <span className={LABEL}>{label}</span>
            )}
            {control}
            {hint && (
                <span id={hintId} className={HINT}>
                    {hint}
                </span>
            )}
            {error && <AlertFieldError id={`${base}-error`}>{error}</AlertFieldError>}
        </div>
    );
}

export type EditorErrors = Partial<Record<string, { message?: string }>>;

// Only the fields the mockup shows; a form may carry more.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type EditorValues = any;

export function OfferEditorFields({
    register,
    control,
    errors,
    kind,
    businessId,
    canSchedule,
    savedImageUrl,
    imageProblem: imageError,
    onImageChange,
    onImageRemove,
}: {
    // Loosely typed on purpose: the create and edit forms carry
    // different extra fields, and this component only touches the
    // ones the mockup shows.
    register: UseFormRegister<EditorValues>;
    control: Control<EditorValues>;
    errors: EditorErrors;
    kind: OfferKind;
    businessId: string;
    // Whether the business is on Growth, which is what the till
    // enforcement is sold as.
    canSchedule: boolean;
    // The picture. OfferImageField has existed, fully written, since
    // before the editor was rebuilt from mockup 57 -- which dropped it,
    // so no business has been able to put a photo on an offer since,
    // while every card is drawn around one and all 35 offers in the
    // database have one.
    //
    // A File rather than a form value, so the forms own it: they are
    // the ones that upload it and write image_url.
    savedImageUrl?: string | null;
    imageProblem?: string;
    onImageChange: (file: File | null, previewUrl: string | null) => void;
    onImageRemove?: () => void;
}) {
    const reg = register as unknown as UseFormRegister<Record<string, unknown>>;
    const ctl = control as unknown as Control<Record<string, unknown>>;

    return (
        <>
            <Section title="The offer">
                <Controller
                    control={ctl}
                    name="kind"
                    render={({ field }) => (
                        <div className="flex flex-wrap gap-2">
                            {OFFER_KINDS.map((spec) => (
                                <button
                                    key={spec.kind}
                                    type="button"
                                    aria-pressed={field.value === spec.kind}
                                    onClick={() => field.onChange(spec.kind)}
                                    className={cn(
                                        PILL,
                                        field.value === spec.kind ? PILL_ON : PILL_OFF,
                                    )}
                                >
                                    {spec.label}
                                </button>
                            ))}
                        </div>
                    )}
                />

                <div className="flex flex-wrap gap-3.5">
                    {kindTakes(kind, "quantity") && (
                        <Field
                            htmlFor="kindQuantity"
                            label="How many?"
                            error={errors.kindQuantity?.message}
                        >
                            <input
                                id="kindQuantity"
                                type="number"
                                min={2}
                                max={10}
                                inputMode="numeric"
                                placeholder="2"
                                className={INPUT}
                                {...reg("kindQuantity")}
                            />
                        </Field>
                    )}

                    {kindTakes(kind, "value") && (
                        <Field
                            htmlFor="kindValue"
                            label={kind === "percent_off" ? "How much off?" : "How much?"}
                            error={errors.kindValue?.message}
                        >
                            <input
                                id="kindValue"
                                type="number"
                                min={0}
                                step="0.01"
                                inputMode="decimal"
                                placeholder={kind === "percent_off" ? "20" : "5"}
                                className={INPUT}
                                {...reg("kindValue")}
                            />
                        </Field>
                    )}

                    {kindTakes(kind, "text") && (
                        <Field
                            htmlFor="discount"
                            label="What's the offer?"
                            hint="However you'd say it on a chalkboard."
                            error={errors.discount?.message}
                        >
                            <input
                                id="discount"
                                type="text"
                                placeholder="3rd half price"
                                className={INPUT}
                                {...reg("discount")}
                            />
                        </Field>
                    )}

                    {kindTakes(kind, "item") && (
                        <Field
                            htmlFor="kindItem"
                            label="What do they get?"
                            error={errors.kindItem?.message}
                        >
                            <input
                                id="kindItem"
                                type="text"
                                maxLength={ITEM_MAX}
                                placeholder="A flat white"
                                className={INPUT}
                                {...reg("kindItem")}
                            />
                        </Field>
                    )}

                    {/* Only where there is something to buy it with. */}
                    {kindTakes(kind, "item") && (
                        <Field
                            htmlFor="kindCondition"
                            label="When they buy"
                            hint="Leave it empty if there's nothing to buy."
                            error={errors.kindCondition?.message}
                        >
                            <input
                                id="kindCondition"
                                type="text"
                                maxLength={CONDITION_MAX}
                                placeholder="Any breakfast"
                                className={INPUT}
                                {...reg("kindCondition")}
                            />
                        </Field>
                    )}
                </div>

                {/* No Field wrapper: ImagePicker brings its own label,
                    hint and error slot. */}
                <OfferImageField
                    savedImageUrl={savedImageUrl}
                    error={imageError}
                    onChange={onImageChange}
                    onRemove={onImageRemove}
                />

                <div className="flex">
                {/* Not "the line under the offer on the card": the card
                    from 214 has one line under its headline and that line
                    is when the offer can be used, which is the thing that
                    stops somebody turning up on a Sunday. So this never
                    appeared where the hint sent people looking -- not on
                    the preview beside this field, and not on the card at
                    the top of the offer's own page. It does appear, under
                    "What you get", in all three places that show it: the
                    offer's page, the customer's voucher and the voucher
                    email. The hint now names that heading. */}
                <Field
                    htmlFor="description"
                    label="Description"
                    hint={`The sentence under "What you get" on the offer's own page.`}
                    error={errors.description?.message}
                >
                    <textarea
                        id="description"
                        rows={3}
                        maxLength={2000}
                        placeholder="Made on the morning, gone by lunch."
                        className={AREA}
                        {...reg("description")}
                    />
                </Field>
                </div>
            </Section>

            <Section title="When it works">
                <Controller
                    control={ctl}
                    name="availableDays"
                    render={({ field }) => {
                        const chosen: number[] = Array.isArray(field.value) ? field.value : [];

                        return (
                            <div className="flex flex-col gap-1.5">
                                <span className={LABEL}>Which days?</span>

                                <div className="flex flex-wrap gap-2">
                                    {DAYS.map((day) => {
                                        // Nothing picked means every day, so
                                        // every day looks picked.
                                        const on =
                                            chosen.length === 0 || chosen.includes(day.value);

                                        return (
                                            <button
                                                key={day.value}
                                                type="button"
                                                aria-pressed={on}
                                                onClick={() =>
                                                    field.onChange(
                                                        on
                                                            ? (chosen.length === 0
                                                                  ? DAYS.map((d) => d.value)
                                                                  : chosen
                                                              ).filter((d) => d !== day.value)
                                                            : [...chosen, day.value],
                                                    )
                                                }
                                                className={cn(
                                                    PILL,
                                                    "min-w-12 px-3",
                                                    on ? PILL_ON : PILL_OFF,
                                                )}
                                            >
                                                {day.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    }}
                />

                <div className="flex flex-wrap gap-3.5">
                    <Field htmlFor="availableFrom" label="From" error={errors.availableFrom?.message}>
                        <input
                            id="availableFrom"
                            type="time"
                            className={INPUT}
                            {...reg("availableFrom")}
                        />
                    </Field>

                    <Field
                        htmlFor="availableUntil"
                        label="Until"
                        error={errors.availableUntil?.message}
                    >
                        <input
                            id="availableUntil"
                            type="time"
                            className={INPUT}
                            {...reg("availableUntil")}
                        />
                    </Field>
                </div>

                {/* The times above are a request until this is on.
                    Dropped by the restyle -- mockup 57 draws the days
                    and the hours but neither this nor the pitch beside
                    it -- which left Growth's quiet hours advertised on
                    /business with no way to switch them on. */}
                {canSchedule ? (
                    <label
                        htmlFor="enforceSchedule"
                        className="flex cursor-pointer items-start gap-3 rounded-[14px] border-2 border-brand-paper/25 p-4 text-sm text-brand-paper"
                    >
                        <input
                            id="enforceSchedule"
                            type="checkbox"
                            className="mt-0.5 size-4 shrink-0 accent-brand-accent"
                            {...reg("enforceSchedule")}
                        />

                        <span>
                            <span className="font-semibold">
                                Only let staff redeem it at these times
                            </span>

                            <span className={cn("mt-1 block", HINT)}>
                                Anyone can claim it whenever they see it. Outside these
                                times their voucher won&apos;t mark as used, and the screen
                                tells them when to come back — so your staff never have to.
                                Times are UK time.
                            </span>
                        </span>
                    </label>
                ) : (
                    <div className="rounded-[14px] border-2 border-dashed border-brand-paper/25 p-4 text-sm">
                        <p className="font-semibold text-brand-paper">
                            Want the voucher to say no for you?
                        </p>

                        <p className={cn("mt-1", HINT)}>
                            As it stands these times are a request. Someone can turn up at
                            six on a Saturday with this voucher, and it is your staff who
                            have to decide whether to argue.
                        </p>

                        <p className={cn("mt-2", HINT)}>
                            On Growth, scanning it outside these times shows &ldquo;Not
                            valid right now&rdquo; and when to come back, with no button to
                            mark it used.{" "}
                            <Link
                                href={`/business/${businessId}/billing`}
                                className="font-semibold text-brand-accent underline"
                            >
                                See Growth
                            </Link>
                        </p>
                    </div>
                )}

                <Controller
                    control={ctl}
                    name="audience"
                    render={({ field }) => (
                        <div className="flex flex-col gap-1.5">
                            <span className={LABEL}>Who&apos;s it for?</span>

                            <div className="flex flex-wrap gap-2">
                                {AUDIENCES.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        aria-pressed={field.value === option.value}
                                        onClick={() => field.onChange(option.value)}
                                        className={cn(
                                            PILL,
                                            field.value === option.value ? PILL_ON : PILL_OFF,
                                        )}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                />
            </Section>

            <Section title="Limits">
                <div className="flex flex-wrap gap-3.5">
                    <Field
                        htmlFor="maxRedemptions"
                        label="How many can be grabbed?"
                        hint="Leave it open, or cap it at a number."
                        error={errors.maxRedemptions?.message}
                    >
                        <input
                            id="maxRedemptions"
                            type="number"
                            min={1}
                            inputMode="numeric"
                            placeholder="No limit"
                            className={INPUT}
                            {...reg("maxRedemptions")}
                        />
                    </Field>

                    <Controller
                        control={ctl}
                        name="expiresAt"
                        render={({ field }) => {
                            const runsOn = !field.value;

                            return (
                                <Field
                                    htmlFor="expiresAt"
                                    label="When does it end?"
                                    hint="Each customer can grab it once."
                                    error={errors.expiresAt?.message}
                                >
                                    <input
                                        id="expiresAt"
                                        type="date"
                                        value={typeof field.value === "string" ? field.value : ""}
                                        onChange={(event) => field.onChange(event.target.value)}
                                        onBlur={field.onBlur}
                                        className={INPUT}
                                    />

                                    {/* Empty is a real answer here, so it
                                        says so rather than looking unfilled. */}
                                    <button
                                        type="button"
                                        aria-pressed={runsOn}
                                        onClick={() => field.onChange("")}
                                        className={cn(PILL, "mt-1", runsOn ? PILL_ON : PILL_OFF)}
                                    >
                                        Runs until I stop it
                                    </button>
                                </Field>
                            );
                        }}
                    />
                </div>

                <div className="flex">
                <Field
                    htmlFor="terms"
                    label="Any small print?"
                    hint={`Shown under "Offer terms" on the offer's own page. Leave it empty if there isn't one.`}
                    error={errors.terms?.message}
                >
                    <textarea
                        id="terms"
                        rows={3}
                        maxLength={5000}
                        placeholder="Not with any other offer."
                        className={AREA}
                        {...reg("terms")}
                    />
                </Field>
                </div>
            </Section>
        </>
    );
}

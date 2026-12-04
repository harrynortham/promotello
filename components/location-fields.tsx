"use client";

import { useEffect, useRef, useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

import { FieldError, invalidProps } from "@/components/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEFAULT_COUNTRY, normalisePostcode } from "@/lib/places/postcodes";
import { suggestAddress, type AddressSuggestion } from "@/lib/places/suggest-address";

// The dark setup flow (mockups 174 and 182) wants the same fields in
// the frame's own colours. A prop rather than a second copy of this
// component, and "light" by default so the screens already using it
// cannot change.
const darkField =
    "min-h-[52px] w-full rounded-[14px] border-2 border-[#4A463F] bg-[#151412] px-3.5 text-[16px] text-[#F4F0E6] outline-none focus:border-[#C8F53C] placeholder:text-[#8A857B]";

type LocationField = "city" | "region" | "postalCode";

// How long after they stop typing before the postcode is looked up. Long
// enough that a postcode typed straight through is one lookup, short
// enough that the fields are filled in before they reach them.
const SETTLE_MS = 500;

// Postcode, street, town and area, in the order the mockups put them.
//
// The postcode comes first because it is the one field that can fill the
// others in: it decides the council, and the council is the city
// (docs/MULTI-CITY.md). Town or city and Area are then plain text fields
// with the answer already in them, and every one of them is editable --
// nobody is told their own address is wrong.
//
// Submits `city` and `region` as names, as it always has, and the database
// matches them to a city and an area on save.
//
// `street` is the caller's own Address line 1 and 2, which sit between the
// postcode and the town: they belong to the form rather than to this
// component, and the private checkbox belongs under them.
//
// In a react-hook-form form, pass `fields` (register("city") and so on),
// `errors`, and `fill` so the form state follows what the postcode filled
// in. Without them it is a plain form with browser validation.
export function LocationFields({
    defaults,
    fields,
    errors,
    fill,
    street,
    optional = false,
    tone = "light",
}: {
    defaults?: { city?: string | null; area?: string | null; postalCode?: string | null };
    fields?: Record<LocationField, UseFormRegisterReturn>;
    errors?: Partial<Record<LocationField, { message?: string }>>;
    // Keeps react-hook-form's values in step with what was filled in.
    fill?: (values: { city?: string; region?: string }) => void;
    street?: React.ReactNode;
    // A business telling us where they are must give a postcode. Admin
    // looking at an address the crawler got wrong is in the opposite
    // position: the form would not submit while the box was empty, so a
    // junk address could be overwritten but never taken away, and it sat
    // there looking postable.
    optional?: boolean;
    // "dark" is the setup flow's frame; everything else is on cream and
    // leaves this alone.
    tone?: "light" | "dark";
}) {
    const dark = tone === "dark";
    const town = useRef<HTMLInputElement | null>(null);
    const area = useRef<HTMLInputElement | null>(null);

    // What the postcode said, and what it could not say. Separate from any
    // field error, because three of the four things that can go wrong are
    // not the business's fault.
    const [note, setNote] = useState("");
    const [postcodeError, setPostcodeError] = useState("");
    const [areas, setAreas] = useState<string[]>([]);
    const [wasFilled, setWasFilled] = useState(false);

    // Fields they have put something in themselves are never overwritten.
    const theirs = useRef({ city: Boolean(defaults?.city), region: Boolean(defaults?.area) });
    const asked = useRef("");
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
    }, []);

    function put(field: "city" | "region", value: string) {
        const input = field === "city" ? town.current : area.current;

        if (input) input.value = value;

        fill?.({ [field]: value });
    }

    function take(answer: AddressSuggestion) {
        if (!answer.filled) {
            setAreas([]);
            setWasFilled(false);
            setPostcodeError(answer.isError ? answer.message : "");
            setNote(answer.isError ? "" : answer.message);
            return;
        }

        setPostcodeError("");
        setAreas(answer.areas);

        let filledSomething = false;

        if (!theirs.current.city) {
            put("city", answer.town);
            filledSomething = true;
        }

        if (!theirs.current.region && answer.area) {
            put("region", answer.area);
            filledSomething = true;
        }

        setWasFilled(filledSomething);
        setNote("");
    }

    // Asked on a short pause after typing, and again on blur, so a
    // postcode pasted in and tabbed past is looked up at once.
    function look(raw: string) {
        const postcode = normalisePostcode(DEFAULT_COUNTRY, raw);

        if (!postcode) {
            // Nothing is said while it is half typed. The form's own check
            // has the last word when they try to carry on.
            setNote("");
            setPostcodeError("");
            return;
        }

        if (postcode === asked.current) return;

        asked.current = postcode;

        void suggestAddress(DEFAULT_COUNTRY, postcode).then(take, () => {
            // The action itself failing is the same for them as the
            // service being down: fill the two fields in by hand.
            asked.current = "";
            setNote("We couldn't check that postcode just now, so fill in your town and area below.");
        });
    }

    function onPostcode(value: string, immediately = false) {
        if (timer.current) clearTimeout(timer.current);

        if (immediately) look(value);
        else timer.current = setTimeout(() => look(value), SETTLE_MS);
    }

    const areaListId = "location-areas";

    return (
        <div className="space-y-5">
            <div className="space-y-2">
                <Label htmlFor="postalCode" className={dark ? "text-[14px] font-semibold text-[#F4F0E6]" : undefined}>
                    Postcode
                </Label>
                <Input
                    id="postalCode"
                    name="postalCode"
                    required={!optional}
                    maxLength={10}
                    defaultValue={defaults?.postalCode ?? ""}
                    placeholder="BS7 8AA"
                    autoComplete="postal-code"
                    className={dark ? `${darkField} max-w-48` : "max-w-48"}
                    {...fields?.postalCode}
                    onChange={(event) => {
                        void fields?.postalCode?.onChange(event);
                        onPostcode(event.currentTarget.value);
                    }}
                    onBlur={(event) => {
                        void fields?.postalCode?.onBlur(event);
                        onPostcode(event.currentTarget.value, true);
                    }}
                    {...invalidProps("postalCode-error", errors?.postalCode ?? (postcodeError ? { message: postcodeError } : undefined))}
                />
                <FieldError id="postalCode-error" message={errors?.postalCode?.message ?? postcodeError} />
                {note && !postcodeError && (
                    <p className={dark ? "text-[14px] text-[#A8A39A]" : "text-xs text-brand-ink/70"}>{note}</p>
                )}
            </div>

            {street}

            <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="city" className={dark ? "text-[14px] font-semibold text-[#F4F0E6]" : undefined}>
                        Town or city
                    </Label>
                    <Input
                        id="city"
                        name="city"
                        required={!optional}
                        maxLength={100}
                        defaultValue={defaults?.city ?? ""}
                        autoComplete="address-level2"
                        className={dark ? darkField : undefined}
                        {...fields?.city}
                        ref={(node) => {
                            town.current = node;
                            fields?.city?.ref(node);
                        }}
                        onChange={(event) => {
                            void fields?.city?.onChange(event);
                            theirs.current.city = event.currentTarget.value.trim().length > 0;
                        }}
                        {...invalidProps("city-error", errors?.city)}
                    />
                    <FieldError id="city-error" message={errors?.city?.message} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="region" className={dark ? "text-[14px] font-semibold text-[#F4F0E6]" : undefined}>
                        Area <span className={dark ? "font-normal text-[#A8A39A]" : "font-normal text-brand-ink/60"}>(optional)</span>
                    </Label>
                    <Input
                        id="region"
                        name="region"
                        maxLength={100}
                        defaultValue={defaults?.area ?? ""}
                        list={areas.length > 0 ? areaListId : undefined}
                        className={dark ? darkField : undefined}
                        {...fields?.region}
                        ref={(node) => {
                            area.current = node;
                            fields?.region?.ref(node);
                        }}
                        onChange={(event) => {
                            void fields?.region?.onChange(event);
                            theirs.current.region = event.currentTarget.value.trim().length > 0;
                        }}
                        {...invalidProps("region-error", errors?.region)}
                    />
                    {/* The areas already in this city, so "Headingly" shows
                        "Headingley" before anybody adds a second one. */}
                    {areas.length > 0 && (
                        <datalist id={areaListId}>
                            {areas.map((name) => (
                                <option key={name} value={name} />
                            ))}
                        </datalist>
                    )}
                    <FieldError
                        id="region-error"
                        message={errors?.region?.message}
                    />
                    {!errors?.region?.message && (
                        <p className={dark ? "text-[14px] text-[#A8A39A]" : "text-xs text-brand-ink/70"}>
                            The neighbourhood people would say.
                        </p>
                    )}
                </div>
            </div>

            {wasFilled && (
                <p className={dark ? "text-[14px] text-[#A8A39A]" : "text-xs text-brand-ink/70"}>
                    Filled in from your postcode. Change anything that&rsquo;s wrong.
                </p>
            )}
        </div>
    );
}

// "Keep my street address private", for mobile trades and businesses run
// from home. It sits under Address line 1 because that is the field it is
// about, and it is its own component because four forms have one.
//
// Address line 1 stays required: Promotello needs it, and a poster's small
// print uses it. What this stops is it ever being published.
export function StreetPrivateField({
    defaultChecked = false,
    field,
    tone = "light",
}: {
    defaultChecked?: boolean;
    field?: UseFormRegisterReturn;
    tone?: "light" | "dark";
}) {
    const dark = tone === "dark";

    return (
        <label className="flex items-start gap-3">
            <input
                type="checkbox"
                name="streetPrivate"
                defaultChecked={defaultChecked}
                // color-scheme tells the browser to draw its own
                // checkbox dark: unchecked it was a white square on a
                // near-black page, which is the one part of the field
                // that still looked like the light theme.
                className={`mt-0.5 size-4 flex-none ${dark ? "accent-[#C8F53C] [color-scheme:dark]" : "accent-brand-accent"}`}
                {...field}
            />
            <span className="space-y-1">
                <span className={dark ? "block text-[14px] font-semibold text-[#F4F0E6]" : "block text-sm font-medium"}>
                    Keep my street address private
                </span>
                <span className={dark ? "block text-[14px] text-[#A8A39A]" : "block text-xs text-brand-ink/70"}>
                    For mobile and home businesses. Your page shows your area and town, not your street.
                </span>
            </span>
        </label>
    );
}

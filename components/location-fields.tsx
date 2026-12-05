"use client";

import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

import { invalidProps } from "@/components/field-error";
import { AlertFieldError } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { looksLikeAPostcode } from "@/lib/places/town-name";

// The dark setup flow (mockups 174 and 182) wants the same fields in
// the frame's own colours. A prop rather than a second copy of this
// component, and "light" by default so the screens already using it
// cannot change.
const darkField =
    "min-h-[52px] w-full rounded-[14px] border-2 border-[#4A463F] bg-[#151412] px-3.5 text-[16px] text-[#F4F0E6] outline-none focus:border-[#C8F53C] placeholder:text-[#8A857B]";

type LocationField = "city" | "region" | "postalCode";

// Postcode, street, town or city, area. All freehand
// (docs/UK-WIDE-SORTING.md): nothing is filled in from the postcode,
// nothing is suggested and there are no dropdowns. A business's page
// shows its own words from the moment it saves, and where it is filed
// is decided later, once somebody sorts the name.
//
// In a react-hook-form form, pass `fields` (register("city") and so on)
// and `errors`. Without them it is a plain form with browser
// validation.
export function LocationFields({
    defaults,
    fields,
    errors,
    street,
    businessName,
    optional = false,
    tone = "light",
}: {
    defaults?: { city?: string | null; area?: string | null; postalCode?: string | null };
    fields?: Record<LocationField, UseFormRegisterReturn>;
    errors?: Partial<Record<LocationField, { message?: string }>>;
    street?: React.ReactNode;
    // Only to notice somebody typing it in the town field. Nothing is
    // compared when it is not given.
    businessName?: string | null;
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

    // A warning, not an error: both of these save perfectly well, they
    // just will not file. Shown when they leave the field, never while
    // they are still typing in it.
    const [townNote, setTownNote] = useState("");

    function checkTown(value: string) {
        const typed = value.trim();

        if (looksLikeAPostcode(typed)) {
            setTownNote("That looks like a postcode. Which town or city is it in?");
            return;
        }

        if (typed && typed.toLowerCase() === (businessName ?? "").trim().toLowerCase()) {
            setTownNote("That's your business name. Which town or city are you in?");
            return;
        }

        setTownNote("");
    }

    const hint = dark ? "text-[14px] text-[#A8A39A]" : "text-xs text-brand-ink/70";
    const label = dark ? "text-[14px] font-semibold text-[#F4F0E6]" : undefined;

    return (
        <div className="space-y-5">
            <div className="space-y-2">
                <Label htmlFor="postalCode" className={label}>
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
                    {...invalidProps("postalCode-error", errors?.postalCode)}
                />
                <AlertFieldError id="postalCode-error">{errors?.postalCode?.message}</AlertFieldError>
            </div>

            {street}

            <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="city" className={label}>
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
                        onBlur={(event) => {
                            void fields?.city?.onBlur(event);
                            checkTown(event.currentTarget.value);
                        }}
                        {...invalidProps("city-error", errors?.city)}
                    />
                    <AlertFieldError id="city-error">{errors?.city?.message}</AlertFieldError>

                    {townNote && !errors?.city?.message && (
                        <AlertFieldError id="city-note" kind="warning">
                            {townNote}
                        </AlertFieldError>
                    )}

                    {!errors?.city?.message && !townNote && (
                        <p className={hint}>The town or city people would say you&rsquo;re in.</p>
                    )}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="region" className={label}>
                        Area{" "}
                        <span className={dark ? "font-normal text-[#A8A39A]" : "font-normal text-brand-ink/60"}>
                            (optional)
                        </span>
                    </Label>
                    <Input
                        id="region"
                        name="region"
                        maxLength={100}
                        defaultValue={defaults?.area ?? ""}
                        className={dark ? darkField : undefined}
                        {...fields?.region}
                        {...invalidProps("region-error", errors?.region)}
                    />
                    <AlertFieldError id="region-error">{errors?.region?.message}</AlertFieldError>

                    {!errors?.region?.message && (
                        <p className={hint}>
                            Your neighbourhood, if people use one. Leave it blank if not.
                        </p>
                    )}
                </div>
            </div>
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

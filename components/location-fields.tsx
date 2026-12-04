"use client";

import Link from "next/link";
import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

import { FieldError, invalidProps } from "@/components/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CityOption } from "@/lib/locations";
import { DEFAULT_COUNTRY, normalisePostcode } from "@/lib/places/postcodes";

// The dark setup flow (mockups 174 and 182) wants the same fields in
// the frame's own colours. A prop rather than a second copy of this
// component, and "light" by default so the six screens already using
// it cannot change.
const darkField =
    "min-h-[52px] w-full rounded-[14px] border-2 border-[#4A463F] bg-[#151412] px-3.5 text-[16px] text-[#F4F0E6] outline-none focus:border-[#C8F53C]";

const selectClass = "h-12 w-full rounded-md border border-input bg-background px-3 text-sm";

type LocationField = "city" | "region" | "postalCode";

// City, area and postcode for a business location. Submits `city` and
// `region` as names (the database matches them to its lists) and
// `postalCode`. The database enforces the same rules.
//
// In a react-hook-form form, pass `fields` (register("city") and so on) and
// `errors`; validate with locationShape and postcodeInCity from
// lib/validation. Without them it's a plain form with browser validation.
export function LocationFields({
    cities,
    defaults,
    fields,
    errors,
    waitlist = true,
    optional = false,
    tone = "light",
}: {
    cities: CityOption[];
    defaults?: { city?: string | null; area?: string | null; postalCode?: string | null };
    fields?: Record<LocationField, UseFormRegisterReturn>;
    errors?: Partial<Record<LocationField, { message?: string }>>;
    // The line about where Promotello is, and the waitlist for everywhere
    // else. It is for a business filling this in about themselves. Admin
    // writing a lead down is not going to join a waitlist, and offering
    // it there is a sentence that reads as if we have lost track of who
    // is at the keyboard.
    waitlist?: boolean;
    // A business telling us where they are must give a postcode. Admin
    // looking at an address the crawler got wrong is in the opposite
    // position: the form would not submit while the box was empty, so a
    // junk address could be overwritten but never taken away, and it sat
    // there looking postable.
    optional?: boolean;
    // "dark" is the setup flow's frame; everything else is
    // on cream and leaves this alone.
    tone?: "light" | "dark";
}) {
    const [cityName, setCityName] = useState(
        cities.find((city) => city.name === defaults?.city)?.name ?? cities[0]?.name ?? "",
    );
    const city = cities.find((option) => option.name === cityName);
    const [postcodeError, setPostcodeError] = useState("");

    function checkPostcode(input: HTMLInputElement) {
        // react-hook-form forms check it with Zod instead.
        if (fields) return;

        const postcode = normalisePostcode(DEFAULT_COUNTRY, input.value);
        const message = !input.value.trim()
            ? ""
            : !postcode
                ? "Enter a full postcode, like BS7 8AA."
                : city && !city.postcodeDistricts.includes(postcode.split(" ")[0])
                    ? `That postcode isn't in ${city.name}.`
                    : "";

        input.setCustomValidity(message);
        setPostcodeError(message);
    }

    if (cities.length === 0) {
        return <p className="text-sm text-red-700">No cities are open yet.</p>;
    }

    return (
        <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="city">Town or city</Label>
                    {cities.length === 1 ? (
                        <>
                            <Input
                                id="city"
                                value={cities[0].name}
                                readOnly
                                className={tone === "dark" ? darkField : "bg-muted/40"}
                            />
                            <input type="hidden" value={cities[0].name} {...(fields?.city ?? { name: "city" })} />
                        </>
                    ) : (
                        <select
                            id="city"
                            name="city"
                            required
                            value={cityName}
                            {...fields?.city}
                            onChange={(event) => {
                                void fields?.city.onChange(event);
                                setCityName(event.target.value);
                            }}
                            className={tone === "dark" ? darkField : selectClass}
                        >
                            {cities.map((option) => (
                                <option key={option.id} value={option.name}>
                                    {option.name}
                                </option>
                            ))}
                        </select>
                    )}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="region">Neighbourhood or area</Label>
                    <select
                        id="region"
                        name="region"
                        required
                        key={cityName}
                        defaultValue={city?.areas.some((area) => area.name === defaults?.area) ? defaults?.area ?? "" : ""}
                        className={tone === "dark" ? darkField : selectClass}
                        {...fields?.region}
                        {...invalidProps("region-error", errors?.region)}
                    >
                        <option value="" disabled>
                            Choose your area
                        </option>
                        {city?.areas.map((area) => (
                            <option key={area.id} value={area.name}>
                                {area.name}
                            </option>
                        ))}
                    </select>
                    <FieldError id="region-error" message={errors?.region?.message} />
                </div>
            </div>

            <div className="space-y-2">
                <Label htmlFor="postalCode">Postcode</Label>
                <Input
                    id="postalCode"
                    name="postalCode"
                    required={!optional}
                    maxLength={10}
                    defaultValue={defaults?.postalCode ?? ""}
                    placeholder="e.g. BS7 8AA"
                    autoComplete="postal-code"
                    className={tone === "dark" ? `${darkField} max-w-48` : "max-w-48"}
                    onChange={(event) => checkPostcode(event.currentTarget)}
                    onBlur={(event) => checkPostcode(event.currentTarget)}
                    {...fields?.postalCode}
                    {...invalidProps("postalCode-error", errors?.postalCode)}
                />
                {postcodeError && <p className="text-xs text-red-700">{postcodeError}</p>}
                <FieldError id="postalCode-error" message={errors?.postalCode?.message} />
            </div>

            {waitlist && (
                <p className={tone === "dark" ? "text-xs text-[#A8A39A]" : "text-xs text-brand-ink/70"}>
                    Promotello is in {cities.map((option) => option.name).join(", ")} for now.{" "}
                    <Link href="/waitlist" className="font-medium text-brand-accent-text underline underline-offset-2">
                        Somewhere else? Join the waitlist
                    </Link>
                </p>
            )}
        </div>
    );
}

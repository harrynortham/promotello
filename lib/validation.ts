import { z } from "zod";


// Shared rules for forms (react-hook-form + Zod). Messages are shown under
// the field, so they say what to do, not what went wrong.

export const email = z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .max(320, "That email address is too long.")
    .email("Enter an email address like name@example.com.");

export function requiredText(label: string, { min = 1, max = 200 }: { min?: number; max?: number } = {}) {
    return z
        .string()
        .trim()
        // No label in the "too short" message, and so no verb to agree
        // with it. "The terms needs at least 2 characters." was the
        // version that shipped, and any plural label would read the
        // same way (L6). The message sits under its own field, which
        // is where the label already is.
        .min(min, min > 1 ? `Use at least ${min} characters.` : `Enter ${label.toLowerCase()}.`)
        .max(max, `${label} can be up to ${max} characters.`);
}

export function optionalText(label: string, max = 500) {
    return z.string().trim().max(max, `${label} can be up to ${max} characters.`);
}

// A web address with a real-looking host. (Chrome's URL parser accepts
// spaces in host names, so URL.canParse alone isn't enough.)
function isWebAddress(value: string) {
    if (/\s/.test(value) || !URL.canParse(value)) return false;
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname);
}

// Empty, or a full web address. "example.com" gets https:// added.
export const optionalUrl = z
    .string()
    .trim()
    .transform((value) => (value && !/^https?:\/\//i.test(value) ? `https://${value}` : value))
    .refine((value) => !value || isWebAddress(value), "Enter a web address like https://example.com.");

export const optionalEmail = z
    .string()
    .trim()
    .refine((value) => !value || z.email().safeParse(value).success, "Enter an email address like name@example.com.");

// A full UK postcode, e.g. BS7 8AA. Whether it exists, and which town it
// is in, is the postcode's answer rather than something the form checks
// against a list (20270508090000).
export const ukPostcode = z
    .string()
    .trim()
    .min(1, "Enter the postcode.")
    .refine(
        (value) => /^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$/.test(value.toUpperCase().replace(/\s/g, "")),
        "Enter a full postcode, like BS7 8AA.",
    );

// A business location's city, area and postcode (see LocationFields).
export const locationShape = {
    city: z.string().trim().min(1, "Enter your town or city.").max(100, "That town name is too long."),
    // Optional, as mockups 174 and 182 have it: a business with no
    // neighbourhood shows just its town, and plenty of them have none.
    region: z.string().trim().max(100, "That area name is too long."),
    postalCode: ukPostcode,
};

"use client";

import { whatWentWrong } from "@/lib/save-errors";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BIO_ACCENTS, bioAccent } from "@/lib/bio-sections";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Alert, AlertDescription, AlertFieldError, AlertTitle } from "@/components/ui/alert";
import { BusinessCard } from "@/components/business-card";
import { SOCIAL_NETWORKS, socialHandle, socialUrl } from "@/lib/social-links";
import { CategorySelect, OTHER_CATEGORY } from "@/components/category-select";
import { Button } from "@/components/ui/button";
import { FiCheckCircle, FiChevronRight, FiExternalLink, FiUpload } from "react-icons/fi";

import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    AREA,
    FIELD,
    Field,
    HINT,
    PANEL,
    Pair,
    Panel,
    PanelHeading,
} from "@/components/profile-form-parts";
import { ProfileSaveBar } from "@/components/profile-save-bar";
import { BusinessProfileLoading } from "@/components/dashboard-skeletons";
import { Textarea } from "@/components/ui/textarea";
import { invalidProps } from "@/components/field-error";
import { LinkField, SELECT, WithChevron } from "@/components/dark-field";
import { LocationFields, StreetPrivateField } from "@/components/location-fields";
import { storedImage } from "@/lib/images";
import { WEEK, formatHour, openingLabel, type HoursRow } from "@/lib/business-hours";
import type { CityOption } from "@/lib/locations";
import {
    locationShape,
    optionalEmail,
    optionalText,
    optionalUrl,
    requiredText,
} from "@/lib/validation";
import { getCategoryGroups } from "@/lib/categories";
import type { ListingBusiness } from "@/lib/listings";
import { createClient } from "@/utils/supabase/client";

type EditBusinessFormProps = {
    businessId: string;
    cities: CityOption[];
};

type Business = {
    name: string;
    slug: string | null;
    category: string;
    category_id: string | null;
    description: string | null;
    bio_tagline: string | null;
    website_url: string | null;
    menu_url: string | null;
    booking_url: string | null;
    phone: string | null;
    whatsapp: string | null;
    bio_accent: string | null;
    contact_email: string | null;
    logo_url: string | null;
    cover_image_url: string | null;
    instagram_url: string | null;
    facebook_url: string | null;
    tiktok_url: string | null;
    x_url: string | null;
    youtube_url: string | null;
    linkedin_url: string | null;
    google_review_url: string | null;
};

type Location = {
    id: string;
    name: string;
    address_line_1: string;
    address_line_2: string | null;
    city: string;
    region: string | null;
    postal_code: string | null;
    country_code: string;
    street_private: boolean;
};

const reviewLink = /^https:\/\/(g\.page|maps\.app\.goo\.gl|(www\.|search\.)?google\.[a-z.]+)\//;

const businessShape = {
    businessName: requiredText("The business name", { min: 2, max: 160 }),
    category: z.string().min(1, "Choose a category."),
    // Asked for only when nothing on the list fits, and then required:
    // their words stand in for a category until we have one
    // (20261231090000_a_business_we_have_no_category_for.sql).
    otherCategory: z.string().max(100, "Keep it under 100 characters."),
    // 300, like the other three screens that edit this field. The hint
    // says one or two sentences, and the longest anybody has written is
    // 168 characters (L8).
    tagline: optionalText("The line", 60),
    description: optionalText("The description", 300),
    // Their address on Promotello, and the one thing on this form that
    // somebody else might already have taken.
    handle: z
        .string()
        .trim()
        .toLowerCase()
        .refine(
            (value) => !value || /^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])$/.test(value),
            "3 to 30 characters: letters, numbers and hyphens, starting and ending with a letter or number.",
        ),
    website: optionalUrl,
    // The three a bio needs that a website does not answer: somebody
    // arriving from Instagram wants the menu, a table or the phone.
    menuUrl: optionalUrl,
    bookingUrl: optionalUrl,
    phone: z
        .string()
        .trim()
        .refine(
            (value) => !value || /^[0-9+()\s-]{7,20}$/.test(value),
            "Use digits, spaces and brackets, like 0117 496 0123.",
        ),
    whatsapp: z
        .string()
        .trim()
        .refine(
            (value) => !value || /^[0-9+()\s-]{7,20}$/.test(value),
            "Use digits, spaces and brackets, like 07700 900123.",
        ),
    // One of the eight. Not free text: the page, the stamp card and
    // the posters all draw with it, and a colour nobody checked can
    // leave words unreadable on one of them.
    bioAccent: z.string().trim(),
    contactEmail: optionalEmail,
    googleReviewUrl: z
        .string()
        .trim()
        .refine((value) => !value || reviewLink.test(value), "Paste the review link from your Google Business Profile."),
    // A handle or a pasted link, either way round. socialUrl says which
    // it is and whether it belongs to this network — a Facebook link in
    // the Instagram box is a mistake worth catching rather than turning
    // into a handle called "facebook.com".
    ...Object.fromEntries(
        SOCIAL_NETWORKS.map((network) => [
            network.key,
            z
                .string()
                .trim()
                .refine(
                    (value) => !("invalid" in socialUrl(network.key, value)),
                    `Enter your ${network.label} handle, like ${network.placeholder}, or paste the link.`,
                ),
        ]),
    ),
};

const locationFieldsShape = {
    locationName: optionalText("The location name", 120),
    addressLine1: requiredText("The street address", { min: 2, max: 200 }),
    addressLine2: optionalText("Address line 2", 200),
    // The street is kept whatever this says; it decides whether it is
    // ever published (20270508090000).
    streetPrivate: z.boolean().optional(),
    ...locationShape,
};

// A business the list had nothing for has to be able to edit its page
// without being made to pick the nearest wrong category, so this form
// offers the same way out as the one it signed up through.
function saidItThemselves(
    values: { category: string; otherCategory: string },
    ctx: z.RefinementCtx,
) {
    if (values.category === OTHER_CATEGORY && values.otherCategory.trim().length < 2) {
        ctx.addIssue({
            code: "custom",
            path: ["otherCategory"],
            message: "Tell us in a few words what you do.",
        });
    }
}

function withLocation() {
    return z
        .object({ ...businessShape, ...locationFieldsShape })
        .superRefine(saidItThemselves);
}

// A business without a location (rare) has no location fields to check.
const withoutLocation = z
    .object({
        ...businessShape,
        locationName: z.string(),
        addressLine1: z.string(),
        addressLine2: z.string(),
        streetPrivate: z.boolean().optional(),
        city: z.string(),
        region: z.string(),
        postalCode: z.string(),
    })
    .superRefine(saidItThemselves);

type Values = z.input<ReturnType<typeof withLocation>>;
type Output = z.output<ReturnType<typeof withLocation>>;

export default function EditBusinessForm({
    businessId,
    cities,
}: EditBusinessFormProps) {
    const [loaded, setLoaded] = useState<{
        business: Business;
        location: Location | null;
        hours: HoursRow[];
        photoCount: number;
        hasLiveOffer: boolean;
        handle: string | null;
    } | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        // Only the latest load counts (development runs effects twice).
        let current = true;

        async function loadBusiness() {
            const supabase = createClient();

            const [
                { data: businessData, error: businessError },
                locationResult,
                hoursResult,
                offersResult,
                photosResult,
                handleResult,
            ] =
                await Promise.all([
                    supabase
                        .from("businesses")
                        .select(
                            "name, slug, category, category_id, description, bio_tagline, website_url, menu_url, booking_url, phone, whatsapp, bio_accent, contact_email, logo_url, cover_image_url, google_review_url, instagram_url, facebook_url, tiktok_url, x_url, youtube_url, linkedin_url",
                        )
                        .eq("id", businessId)
                        .single(),

                    supabase
                        .from("business_locations")
                        .select(
                            "id, name, address_line_1, address_line_2, city, region, postal_code, country_code, street_private",
                        )
                        .eq("business_id", businessId)
                        .order("created_at", { ascending: true })
                        .limit(1)
                        .maybeSingle(),

                    supabase
                        .from("business_hours")
                        .select("day_of_week, is_closed, opens_at, closes_at")
                        .eq("business_id", businessId)
                        .order("day_of_week", { ascending: true }),

                    // Only the count: the row below the logo says how
                    // many there are and sends them to Photos to change
                    // them.
                    supabase
                        .from("offers")
                        .select("id", { count: "exact", head: true })
                        .eq("business_id", businessId)
                        .eq("approval_status", "approved"),
                    supabase
                        .from("business_photos")
                        .select("id", { count: "exact", head: true })
                        .eq("business_id", businessId)
                        .is("plan_paused_at", null),
                    supabase
                        .from("business_handles")
                        .select("handle")
                        .eq("business_id", businessId)
                        .eq("is_current", true)
                        .maybeSingle(),
                ]);

            if (!current) return;

            if (
                businessError ||
                locationResult.error ||
                hoursResult.error ||
                !businessData
            ) {
                setErrorMessage("We couldn't load this business.");
                setIsLoading(false);
                return;
            }

            setLoaded({
                business: businessData,
                location: locationResult.data,
                hours: (hoursResult.data ?? []) as HoursRow[],
                photoCount: photosResult.count ?? 0,
                hasLiveOffer: (offersResult.count ?? 0) > 0,
                handle: handleResult.data?.handle ?? null,
            });
            setIsLoading(false);
        }

        loadBusiness();

        return () => {
            current = false;
        };
    }, [businessId]);

    // The same shape the page showed while it waited: one wait, not two.
    if (isLoading) {
        return <BusinessProfileLoading />;
    }

    if (!loaded) {
        return (
            <div>
                <Card className="border-red-200">
                    <CardContent className="p-8">
                        <Alert kind="error">
                            <AlertTitle>Business unavailable</AlertTitle>

                            <AlertDescription>
                                {errorMessage || "Business not found."}
                            </AlertDescription>
                        </Alert>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return <BusinessForm businessId={businessId} cities={cities} {...loaded} />;
}

function BusinessForm({
    businessId,
    cities,
    business: initialBusiness,
    location,
    hours,
    photoCount,
    hasLiveOffer,
    handle,
}: {
    businessId: string;
    cities: CityOption[];
    business: Business;
    location: Location | null;
    hours: HoursRow[];
    photoCount: number;
    hasLiveOffer: boolean;
    // Their address on Promotello, the one that goes in a bio.
    handle: string | null;
}) {
    const router = useRouter();

    const business = initialBusiness;
    const [saved, setSaved] = useState(false);

    // What the two rows below the logo say they hold. The hours line
    // is openingLabel()'s, which is the one the public page uses, so
    // the two cannot disagree.
    const hoursLine = hours.length ? openingLabel(hours) : "Not set yet";
    const photoLine = photoCount === 1 ? "1 photo" : `${photoCount} photos`;

    const [errorMessage, setErrorMessage] = useState("");
    const [categoryNames, setCategoryNames] = useState<Map<string, string>>(new Map());

    const {
        register,
        handleSubmit,
        control,
        setError,
        setValue,
        watch,
        reset,
        getValues,
        formState: { errors, isSubmitting: isSaving, isSubmitted, dirtyFields },
    } = useForm<Values, unknown, Output>({
        resolver: location ? zodResolver(withLocation()) : zodResolver(withoutLocation),
        defaultValues: {
            businessName: business.name,
            // No category, but words of their own: the select shows
            // "Something else" with those words beside it, rather than
            // an empty box that will not save.
            category: business.category_id ?? (business.category ? OTHER_CATEGORY : ""),
            otherCategory: business.category_id ? "" : (business.category ?? ""),
            tagline: business.bio_tagline ?? "",
            description: business.description ?? "",
            handle: handle ?? "",
            website: business.website_url ?? "",
            menuUrl: business.menu_url ?? "",
            bookingUrl: business.booking_url ?? "",
            phone: business.phone ?? "",
            whatsapp: business.whatsapp ?? "",
            bioAccent: bioAccent(business.bio_accent),
            contactEmail: business.contact_email ?? "",
            googleReviewUrl: business.google_review_url ?? "",
            // Shown as the handle, which is what they typed and what
            // they recognise.
            ...Object.fromEntries(
                SOCIAL_NETWORKS.map((network) => [
                    network.key,
                    socialHandle(network.key, business[network.column]),
                ]),
            ),
            locationName: location?.name ?? "",
            addressLine1: location?.address_line_1 ?? "",
            addressLine2: location?.address_line_2 ?? "",
            streetPrivate: location?.street_private ?? false,
            city: location?.city ?? "",
            region: location?.region ?? "",
            postalCode: location?.postal_code ?? "",
        },
    });

    // The category field holds an id; the preview card shows its name.
    useEffect(() => {
        getCategoryGroups(createClient())
            .then((groups) =>
                setCategoryNames(
                    new Map(
                        groups.flatMap((group) => [
                            [group.id, group.name] as const,
                            ...group.subcategories.map((sub) => [sub.id, sub.name] as const),
                        ]),
                    ),
                ),
            )
            .catch(() => undefined);
    }, []);

    const draft = useWatch({ control });

    // The eight the mockup lists, worked out from this form's own
    // values so a box ticks the moment the field is filled rather
    // than on the next load. "First offer" is the one thing here the
    // form does not hold, so it is left to the page that does.
    const setup = [
        { label: "Logo", done: Boolean(business.logo_url) },
        { label: "What you're known for", done: Boolean(draft.description?.trim()) },
        { label: "Where to find you", done: Boolean(draft.addressLine1?.trim()) },
        { label: "When you're open", done: hours.length > 0 },
        { label: "A photo", done: photoCount > 0 },
        { label: "Handle", done: Boolean(draft.handle?.trim()) },
        { label: "Colour", done: Boolean(draft.bioAccent) },
        { label: "First offer", done: hasLiveOffer },
    ];

    const preview: ListingBusiness = {
        id: businessId,
        slug: business.slug ?? "",
        handle: null,
        name: draft.businessName?.trim() || business.name,
        description: draft.description?.trim() || null,
        logoUrl: business.logo_url,
        categoryId: draft.category === OTHER_CATEGORY ? null : (draft.category ?? null),
        categoryName:
            draft.category === OTHER_CATEGORY
                ? draft.otherCategory?.trim() || ""
                : (categoryNames.get(draft.category ?? "") ?? business.category ?? ""),
        area: draft.region?.trim() || draft.city?.trim() || null,
        areaId: null,
        city: draft.city?.trim() || null,
        cityId: null,
        createdAt: new Date().toISOString(),
        offerCount: 0,
        coverImageUrl: business.cover_image_url,
        isSample: false,
        topOffer: null,
    };

    const errorsByTab = {
        profile: [
            "businessName",
            "category",
            "tagline",
            "description",
            "website",
            "handle",
            "menuUrl",
            "bookingUrl",
            "phone",
            "contactEmail",
            "googleReviewUrl",
            ...SOCIAL_NETWORKS.map((network) => network.key),
        ],
        location: ["locationName", "addressLine1", "addressLine2", "streetPrivate", "city", "region", "postalCode"],
    } as const;

    function tabHasError(tab: keyof typeof errorsByTab) {
        return errorsByTab[tab].some((field) => field in errors);
    }

    async function onSubmit(values: Output) {
        setSaved(false);
        setErrorMessage("");

        const supabase = createClient();

        const { error: businessError } = await supabase
            .from("businesses")
            .update({
                name: values.businessName,
                // Their own words are kept as they are: the category
                // text only follows a category once there is one
                // (apply_category_choice()).
                ...(values.category === OTHER_CATEGORY
                    ? { category_id: null, category: values.otherCategory.trim() }
                    : { category_id: values.category }),
                bio_tagline: values.tagline || null,
                description: values.description || null,
                website_url: values.website || null,
                menu_url: values.menuUrl || null,
                booking_url: values.bookingUrl || null,
                phone: values.phone || null,
                whatsapp: values.whatsapp || null,
                bio_accent: values.bioAccent,
                contact_email: values.contactEmail || null,
                google_review_url: values.googleReviewUrl || null,
                // Stored as the full url, whichever way it was typed.
                ...Object.fromEntries(
                    SOCIAL_NETWORKS.map((network) => {
                        const entered = socialUrl(
                            network.key,
                            values[network.key as keyof Output] as string,
                        );

                        return [network.column, "url" in entered ? entered.url : null];
                    }),
                ),
            })
            .eq("id", businessId);
        if (businessError) {
            setErrorMessage(whatWentWrong(businessError, "saving the page"));
            return;
        }

        // Last, and separately: it is the one field that can fail
        // because of somebody else, and a taken handle must not take
        // the rest of the save down with it. The old handle keeps
        // working either way (20270313090000).
        if (values.handle && values.handle !== handle) {
            const { error: handleError } = await supabase.rpc("set_business_handle", {
                requested_business_id: businessId,
                requested_handle: values.handle,
            });

            if (handleError) {
                setError("handle", {
                    message: /taken|reserved/i.test(handleError.message)
                        ? handleError.message
                        : "That link could not be changed. Try another.",
                });
                setErrorMessage("Everything else was saved.");
                return;
            }
        }

        if (location) {
            const { error: locationError } = await supabase
                .from("business_locations")
                .update({
                    name: values.locationName || location.name,
                    address_line_1: values.addressLine1,
                    address_line_2: values.addressLine2 || null,
                    street_private: values.streetPrivate ?? false,
                    city: values.city,
                    region: values.region,
                    postal_code: values.postalCode,
                    country_code: "GB",
                })
                .eq("id", location.id)
                .eq("business_id", businessId);

            if (locationError) {
                setErrorMessage(whatWentWrong(locationError, "saving the page"));
                return;
            }
        }

        setSaved(true);

        // The bar counts what is dirty, and a successful save makes
        // nothing dirty. Without this it keeps saying "6 changes not
        // saved" over changes that are in the database, until a reload.
        //
        // reset(getValues()), not reset(undefined, { keepValues: true }).
        // The second keeps the values on screen but leaves the old
        // defaults in place, so every field still differs from its
        // default and stays dirty -- which is the bug this line was
        // written to fix and did not (M11).
        //
        // getValues() rather than the parsed output: zod transforms
        // some fields on the way through -- the category, for one --
        // and handing those back as defaults re-dirties them straight
        // away.
        reset(getValues());

        router.refresh();
    }

    return (
        <div className="text-[#F4F0E6]">
            <div>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        {/* Mockup 60's top: the name of the screen at 48,
                            one line under it. */}
                        <h1 className="font-heading text-[32px] font-extrabold leading-[1.05] tracking-[-1px] lg:text-[48px]">
                            Business profile
                        </h1>
                        <p className="mt-3 max-w-[874px] text-[17px] leading-[1.5] text-[#D9D4C8]">
                            The facts about your place. They feed your page, your posters and your
                            stamp card.
                        </p>
                    </div>
                    {/* Mockup 60: the outlined pill beside the heading,
                        pointing at the page itself rather than the old
                        directory listing. */}
                    <Button variant="onInk" className="flex-none" render={<a href={handle ? `/@${handle}` : `/businesses/${business.slug ?? ""}`}
                        target="_blank"
                        rel="noopener noreferrer" />} nativeButton={false}>
                        View my page
                    </Button>
                </div>

                {/* scroll-pb keeps the bar off whatever is being
                    scrolled to. Without it a field tabbed into at the
                    foot of the screen lands underneath the bar, and
                    stays there: a sticky bar follows the scroll. */}
                <div className="mt-6 grid scroll-pb-32 items-start gap-6 pb-28 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-24">
                            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
                                {/* Mockup 60, in its order. No tabs: one
                                    column of panels, and the save bar at
                                    the foot of the screen rather than the
                                    foot of the form. */}
                                <Panel>
                                    <PanelHeading>The basics</PanelHeading>

                                    <Pair>
                                        <Field
                                            id="businessName"
                                            label="Business name"
                                            error={
                                                <AlertFieldError id="businessName-error">{errors.businessName?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="businessName"
                                                maxLength={160}
                                                className={FIELD}
                                                {...register("businessName")}
                                                {...invalidProps("businessName-error", errors.businessName)}
                                            />
                                        </Field>

                                        <Field
                                            id="category"
                                            label="Category"
                                            hint="Not listed? Pick Other and tell us in a few words."
                                            error={
                                                <AlertFieldError id="category-error">{errors.category?.message}</AlertFieldError>
                                            }
                                        >
                                            {/* 245 draws the chevron
                                                rather than leaving it
                                                to the browser, which
                                                paints its own in its
                                                own colour. */}
                                            <WithChevron>
                                            <CategorySelect
                                                id="category"
                                                name="category"
                                                allowOther
                                                className={SELECT}
                                                defaultValue={
                                                    business.category_id ??
                                                    (business.category ? OTHER_CATEGORY : null)
                                                }
                                                registration={register("category")}
                                                invalid={invalidProps("category-error", errors.category)}
                                            />
                                            </WithChevron>
                                        </Field>
                                    </Pair>

                                    {draft.category === OTHER_CATEGORY && (
                                        <Field
                                            id="otherCategory"
                                            label="Tell us in a few words what you do"
                                            error={
                                                <AlertFieldError id="otherCategory-error">{errors.otherCategory?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="otherCategory"
                                                maxLength={60}
                                                className={FIELD}
                                                {...register("otherCategory")}
                                                {...invalidProps("otherCategory-error", errors.otherCategory)}
                                            />
                                        </Field>
                                    )}

                                    {/* The one line across the top of
                                        their page (212, 213), above the
                                        description. Short on purpose:
                                        a line that wraps to three lines
                                        stops being a line. */}
                                    <Field
                                        id="tagline"
                                        label="Your line"
                                        hint="The one line across the top of your page. &ldquo;Good coffee, mismatched mugs.&rdquo; Leave it empty and your name goes there."
                                        error={
                                            <AlertFieldError id="tagline-error">{errors.tagline?.message}</AlertFieldError>
                                        }
                                    >
                                        <input
                                            id="tagline"
                                            maxLength={60}
                                            className={FIELD}
                                            {...register("tagline")}
                                            {...invalidProps("tagline-error", errors.tagline)}
                                        />
                                    </Field>

                                    <Field
                                        id="description"
                                        label="Description"
                                        hint="What you sell, what you're known for, and why someone should come in."
                                        error={
                                            <AlertFieldError id="description-error">{errors.description?.message}</AlertFieldError>
                                        }
                                    >
                                        <textarea
                                            id="description"
                                            rows={4}
                                            maxLength={600}
                                            className={AREA}
                                            {...register("description")}
                                        />
                                    </Field>
                                </Panel>

                                <Panel>
                                    <PanelHeading>Your link</PanelHeading>

                                    <Field
                                        id="handle"
                                        label="Your link"
                                        hint="The address in your Instagram bio and behind every poster."
                                        error={
                                            <AlertFieldError id="handle-error">{errors.handle?.message}</AlertFieldError>
                                        }
                                    >
                                        {/* The button drops below the
                                            address on a narrow screen
                                            (244) rather than squeezing
                                            it to nothing. */}
                                        <div className="flex flex-wrap items-center gap-2">
                                            {/* Two parts in one field
                                                (245): the bit we own
                                                in grey, the bit they
                                                own in cream and bold,
                                                so the address reads
                                                as one thing. */}
                                            <LinkField fixed="promotello.com/@">
                                                <input
                                                    id="handle"
                                                    className="min-w-0 flex-1 bg-transparent py-3 pr-4 text-[16px] font-bold text-[#F4F0E6] outline-none placeholder:font-normal placeholder:text-[#A8A39A]"
                                                    {...register("handle")}
                                                    {...invalidProps("handle-error", errors.handle)}
                                                />
                                            </LinkField>

                                            <Button variant="onInk" className="flex-none" render={<a href={`/@${draft.handle || handle}`}
                                                target="_blank"
                                                rel="noopener noreferrer" />} nativeButton={false}>
                                                See yours
                                            </Button>
                                        </div>
                                    </Field>
                                </Panel>

                                <Panel>
                                    <PanelHeading>Your colour</PanelHeading>

                                    <p className={HINT}>
                                        Used on your offers, your stamp card and your posters.
                                    </p>

                                    <div className="flex flex-wrap gap-2">
                                        {BIO_ACCENTS.map((option) => (
                                            <label
                                                key={option.hex}
                                                className={`flex cursor-pointer items-center gap-2 rounded-full border-2 px-3 py-2 text-[15px] font-semibold ${
                                                    watch("bioAccent") === option.hex
                                                        ? "border-[#F4F0E6] text-[#F4F0E6]"
                                                        : "border-[#4A463F] text-[#A8A39A]"
                                                }`}
                                            >
                                                <input
                                                    type="radio"
                                                    value={option.hex}
                                                    checked={watch("bioAccent") === option.hex}
                                                    onChange={() =>
                                                        setValue("bioAccent", option.hex, {
                                                            shouldDirty: true,
                                                        })
                                                    }
                                                    className="sr-only"
                                                />
                                                <span
                                                    aria-hidden="true"
                                                    className="size-4 rounded-full"
                                                    style={{ backgroundColor: option.hex }}
                                                />
                                                {option.label}
                                            </label>
                                        ))}
                                    </div>
                                </Panel>

                                <Panel>
                                    <PanelHeading>Where to find you</PanelHeading>

                                    <Pair>
                                        <Field
                                            id="locationName"
                                            label="Location name"
                                            error={
                                                <AlertFieldError id="locationName-error">{errors.locationName?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="locationName"
                                                className={FIELD}
                                                {...register("locationName")}
                                                {...invalidProps("locationName-error", errors.locationName)}
                                            />
                                        </Field>

                                    </Pair>

                                    <Pair>
                                        <Field
                                            id="addressLine1"
                                            label="Address line 1"
                                            error={
                                                <AlertFieldError id="addressLine1-error">{errors.addressLine1?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="addressLine1"
                                                placeholder="Street address"
                                                className={FIELD}
                                                {...register("addressLine1")}
                                                {...invalidProps("addressLine1-error", errors.addressLine1)}
                                            />
                                        </Field>

                                        <Field
                                            id="addressLine2"
                                            label="Address line 2"
                                            error={
                                                <AlertFieldError id="addressLine2-error">{errors.addressLine2?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="addressLine2"
                                                placeholder="Optional"
                                                className={FIELD}
                                                {...register("addressLine2")}
                                                {...invalidProps("addressLine2-error", errors.addressLine2)}
                                            />
                                        </Field>
                                    </Pair>

                                    {/* The mockup draws Location name, Postcode
                                        and two address lines. A location also
                                        has to name a real town and area, or a
                                        trigger refuses it (docs/MULTI-CITY.md),
                                        and the postcode is checked against the
                                        area -- so all three are drawn together
                                        by the component that does that check,
                                        below the address rather than beside the
                                        location name. */}
                                    {location && (
                                    // LocationFields takes tone="dark"
                                    // for the setup flow, which is the
                                    // same field this page wants (243
                                    // to 245). It used to be repainted
                                    // from out here by a wrapper of
                                    // descendant selectors, which
                                    // reached the checkbox too and
                                    // stretched it into a 52px field
                                    // the width of the panel.
                                    <div className="flex flex-col gap-4 [&_a]:text-[#C8F53C]">
                                    <LocationFields
                                        // This card is ink, like the
                                        // rest of the dashboard.
                                        tone="dark"
                                        defaults={{ city: location.city, area: location.region }}
                                        fields={{
                                            city: register("city"),
                                            region: register("region"),
                                            postalCode: register("postalCode"),
                                        }}
                                        errors={errors}
                                    />

                                    {/* After the fields, not in the
                                        street slot. That slot sits
                                        between Postcode and Town, and
                                        it is where the setup flow puts
                                        Address line 1 (174, 182) --
                                        this is a question about the
                                        address above it, so 243 asks
                                        it last. */}
                                    <StreetPrivateField
                                        defaultChecked={location.street_private ?? false}
                                        field={register("streetPrivate")}
                                        tone="dark"
                                    />
                                    </div>
                                    )}

                                    <p className={HINT}>Shown on your page, with directions.</p>
                                </Panel>

                                <Panel>
                                    <PanelHeading>Ways to reach you</PanelHeading>

                                    <Pair>
                                        <Field
                                            id="phone"
                                            label="Phone number"
                                            hint="Adds a Call button to your page. Never put in an email."
                                            error={
                                                <AlertFieldError id="phone-error">{errors.phone?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="phone"
                                                placeholder="0117 496 0123"
                                                className={FIELD}
                                                {...register("phone")}
                                                {...invalidProps("phone-error", errors.phone)}
                                            />
                                        </Field>
                                        <Field
                                            id="whatsapp"
                                            label="WhatsApp number"
                                            hint="Adds a WhatsApp button to your page."
                                            error={
                                                <AlertFieldError id="whatsapp-error">{errors.whatsapp?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="whatsapp"
                                                placeholder="07700 900123"
                                                className={FIELD}
                                                {...register("whatsapp")}
                                                {...invalidProps("whatsapp-error", errors.whatsapp)}
                                            />
                                        </Field>
                                    </Pair>

                                        <Field
                                            id="contactEmail"
                                            label="Contact email"
                                            error={
                                                <AlertFieldError id="contactEmail-error">{errors.contactEmail?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="contactEmail"
                                                placeholder="hello@yourplace.co.uk"
                                                className={FIELD}
                                                {...register("contactEmail")}
                                                {...invalidProps("contactEmail-error", errors.contactEmail)}
                                            />
                                        </Field>

                                    <Pair>
                                        <Field
                                            id="website"
                                            label="Website"
                                            error={
                                                <AlertFieldError id="website-error">{errors.website?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="website"
                                                placeholder="https://example.com"
                                                className={FIELD}
                                                {...register("website")}
                                                {...invalidProps("website-error", errors.website)}
                                            />
                                        </Field>
                                        <Field
                                            id="menuUrl"
                                            label="Menu link"
                                            error={
                                                <AlertFieldError id="menuUrl-error">{errors.menuUrl?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="menuUrl"
                                                placeholder="https://example.com/menu"
                                                className={FIELD}
                                                {...register("menuUrl")}
                                                {...invalidProps("menuUrl-error", errors.menuUrl)}
                                            />
                                        </Field>
                                    </Pair>

                                    <Pair>
                                        <Field
                                            id="bookingUrl"
                                            label="Booking link"
                                            error={
                                                <AlertFieldError id="bookingUrl-error">{errors.bookingUrl?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="bookingUrl"
                                                placeholder="https://example.com/book"
                                                className={FIELD}
                                                {...register("bookingUrl")}
                                                {...invalidProps("bookingUrl-error", errors.bookingUrl)}
                                            />
                                        </Field>
                                        <Field
                                            id="googleReviewUrl"
                                            label="Google review link"
                                            error={
                                                <AlertFieldError id="googleReviewUrl-error">{errors.googleReviewUrl?.message}</AlertFieldError>
                                            }
                                        >
                                            <input
                                                id="googleReviewUrl"
                                                placeholder="https://g.page/r/.../review"
                                                className={FIELD}
                                                {...register("googleReviewUrl")}
                                                {...invalidProps("googleReviewUrl-error", errors.googleReviewUrl)}
                                            />
                                        </Field>
                                    </Pair>
                                </Panel>

                                <Panel>
                                    <PanelHeading>Social media</PanelHeading>

                                    <Pair>
                                        {SOCIAL_NETWORKS.map((network) => (
                                            <Field
                                                key={network.key}
                                                id={network.key}
                                                label={network.label}
                                                error={
                                                    <AlertFieldError id={`${network.key}-error`}>{errors[network.key as keyof typeof errors]?.message}</AlertFieldError>
                                                }
                                            >
                                                <input
                                                    id={network.key}
                                                    placeholder={network.placeholder}
                                                    className={FIELD}
                                                    {...register(network.key as keyof Values)}
                                                />
                                            </Field>
                                        ))}
                                    </Pair>

                                    <p className={HINT}>Your handle, or paste the link.</p>
                                </Panel>

                                {/* The three that are not fields: each has a
                                    page of its own, and this says what is
                                    there and offers the way to it. No cover
                                    row -- the page has not had one since the
                                    first photo took its place. */}
                                <Panel>
                                    <PanelHeading>Kept on their own pages</PanelHeading>

                                    <ul className="flex flex-col">
                                        {[
                                            {
                                                label: "Logo",
                                                note: business.logo_url
                                                    ? "Square works best."
                                                    : "Square works best. No logo? We use your initials.",
                                                href: `/business/${businessId}/logo`,
                                            },
                                            {
                                                label: "Opening hours",
                                                note: hoursLine,
                                                href: `/business/${businessId}/hours`,
                                            },
                                            {
                                                label: "Photos",
                                                note: photoLine,
                                                href: `/business/${businessId}/photos`,
                                            },
                                        ].map((row) => (
                                            <li
                                                key={row.label}
                                                className="flex min-h-[72px] items-center gap-3 border-t border-[#3A3731] py-3 first:border-t-0"
                                            >
                                                <span className="flex min-w-0 flex-1 flex-col">
                                                    <span className="text-[16px] font-semibold text-[#F4F0E6]">
                                                        {row.label}
                                                    </span>
                                                    <span className="truncate text-[13px] text-[#A8A39A]">
                                                        {row.note}
                                                    </span>
                                                </span>

                                                <Link
                                                    href={row.href}
                                                    className="flex flex-none items-center gap-1 text-[15px] font-semibold text-[#F4F0E6]"
                                                >
                                                    Change
                                                    <FiChevronRight aria-hidden="true" />
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </Panel>
                                {/* The error keeps the app's own message
                                    style: mockup 60 does not draw a failed
                                    save, and a red banner is what every
                                    other screen uses (docs/restyle/DESIGN.md,
                                    Messages). The saved and saving states
                                    are the bar's, which is where the
                                    mockup puts them. */}
                                {errorMessage && (
                                    <Alert kind="error">
                                        <AlertTitle>Unable to save changes</AlertTitle>
                                        <AlertDescription>{errorMessage}</AlertDescription>
                                    </Alert>
                                )}

                                <ProfileSaveBar
                                    changes={Object.keys(dirtyFields).length}
                                    onSave={() => void handleSubmit(onSubmit)()}
                                    saving={isSaving}
                                    saved={saved}
                                    onDiscard={() => {
                                        reset();
                                        setSaved(false);
                                        setErrorMessage("");
                                    }}
                                />
                        </form>

                    {/* Mockup 60's right-hand column. The checklist is
                        the same eight steps Home draws, said shorter,
                        and it is worked out from what is on this form
                        rather than fetched again -- so ticking a box
                        here is ticking it there. */}
                    <aside className="flex flex-col gap-3 lg:sticky lg:top-6">
                        <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#A8A39A]">
                            Your setup
                        </span>

                        <section className={PANEL}>
                            <h2 className="font-heading text-[22px] font-extrabold tracking-[-0.4px] text-[#F4F0E6]">
                                <span className="text-[#C8F53C]">
                                    {setup.filter((step) => step.done).length} of {setup.length}
                                </span>{" "}
                                done.{" "}
                                {setup.every((step) => step.done)
                                    ? "All of it."
                                    : setup.filter((step) => step.done).length >= setup.length - 2
                                      ? "Nearly there."
                                      : "Keep going."}
                            </h2>

                            <ul className="flex flex-col gap-2.5">
                                {setup.map((step) => (
                                    <li key={step.label} className="flex items-center gap-3">
                                        {step.done ? (
                                            <FiCheckCircle
                                                aria-hidden="true"
                                                className="size-5 flex-none text-[#C8F53C]"
                                            />
                                        ) : (
                                            <span
                                                aria-hidden="true"
                                                className="size-5 flex-none rounded-full border-2 border-dashed border-[#4A463F]"
                                            />
                                        )}

                                        <span
                                            className={`text-[16px] ${
                                                step.done ? "text-[#F4F0E6]" : "text-[#A8A39A]"
                                            }`}
                                        >
                                            {step.label}
                                            {!step.done && " (to do)"}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                            Each finished step makes your page more useful to someone deciding
                            whether to walk in.
                        </p>
                    </aside>
                </div>
            </div>
        </div>
    );
}
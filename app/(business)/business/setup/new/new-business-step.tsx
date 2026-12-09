"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FiArrowRight } from "react-icons/fi";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CategorySelect, OTHER_CATEGORY } from "@/components/category-select";
import { invalidProps } from "@/components/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requiredText } from "@/lib/validation";
import { NOTHING_DONE, setupFlowSteps } from "@/lib/setup-steps";
import { createClient } from "@/utils/supabase/client";
import Link from "next/link";
import { welcomeNewBusiness } from "@/app/(business)/onboarding/actions";
import { PLACE_KIND, PLACE_KINDS, type PlaceKind } from "@/lib/starter-offers";
import { PreviewFrame, SetupFrame, StepActions } from "../setup-frame";
import { ChoicePills, Field, StepHeading, TextInput } from "../setup-fields";
import { SetupPreview, initialsOf } from "../setup-preview";

const schema = z
    .object({
        // Asked for only when the account hasn't got one: a customer
        // who collected stamps first and is now opening a business.
        yourName: z.string().max(100, "Keep it under 100 characters.").optional(),
        businessName: requiredText("The business name", { min: 2, max: 160 }),
        category: z.string().min(1, "Choose a category."),
        // Only asked for, and only required, when nothing on the list
        // fits. The database keeps these words until we have a
        // category for them.
        otherCategory: z.string().max(100, "Keep it under 100 characters.").optional(),
    })
    .refine(
        (values) =>
            values.category !== OTHER_CATEGORY || (values.otherCategory ?? "").trim().length >= 2,
        { path: ["otherCategory"], message: "Tell us in a few words what you do." },
    );

type Values = z.infer<typeof schema>;

type UnclaimedPage = {
    page_name: string;
    page_slug: string;
    page_address: string | null;
    page_area: string | null;
    page_city: string | null;
};

// Nothing is done yet, and nothing can be: the steps are shown so the
// shape of what's coming is visible, but there is no business to jump
// between them with.
// The six this flow walks. The bio link and the poster are on
// Today's checklist, not in here (lib/setup-steps.ts).
const nothingDone = setupFlowSteps(NOTHING_DONE);

export function NewBusinessStep({
    firstName,
    needsName = false,
}: {
    firstName: string | null;
    needsName?: boolean;
}) {
    const router = useRouter();
    const [errorMessage, setErrorMessage] = useState("");
    const [isRedirecting, setIsRedirecting] = useState(false);
    const [name, setName] = useState("");

    // A page we built for them before they ever heard of us
    // (20270310090000). Held rather than acted on: we are guessing from
    // a name, and the person who knows is the one typing it.
    const [kind, setKind] = useState<PlaceKind | null>(null);
    const [maybeTheirs, setMaybeTheirs] = useState<UnclaimedPage[] | null>(null);

    const {
        register,
        handleSubmit,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm<Values>({
        resolver: zodResolver(schema),
        defaultValues: { yourName: "", businessName: "", category: "", otherCategory: "" },
    });

    // The one answer that asks another question. Kept here rather than
    // watched, the way the name beside it is.
    const [chosenCategory, setChosenCategory] = useState("");

    async function create(values: Values) {
        setErrorMessage("");

        const client = createClient();

        // Ask before making a second page for a shop that already has
        // one. Pages first means the page they are about to duplicate is
        // public, picking up search traffic, and the one thing standing
        // between them and a declined listing a week from now.
        //
        // Only once: if they say it is a different business, it is a
        // different business, and a flow that keeps asking is a flow
        // that calls them a liar.
        if (maybeTheirs === null) {
            const { data: pages } = await client.rpc("unclaimed_pages_like", {
                search_name: values.businessName,
            });

            if ((pages ?? []).length > 0) {
                setMaybeTheirs(pages as UnclaimedPage[]);
                return;
            }

            setMaybeTheirs([]);
        }

        // Theirs before the business is theirs: every email from here
        // on is addressed to a person, and this is the only screen that
        // asks. A failure to save it must not stop them opening a
        // business, so it is not checked.
        if (needsName && values.yourName?.trim()) {
            await client.auth
                .updateUser({ data: { full_name: values.yourName.trim() } })
                .catch(() => undefined);
        }

        // The address, the logo and the rest are steps of their own: this
        // makes the business, and the flow does the page.
        const { data, error } = await client.rpc("create_business_with_owner", {
            business_name: values.businessName,
            // Their own words where the list had nothing: the database
            // finds no category for them and keeps what they said.
            business_category:
                values.category === OTHER_CATEGORY
                    ? values.otherCategory!.trim()
                    : values.category,
        });

        if (error || !data) {
            setErrorMessage(
                error?.message.includes("Authentication is required")
                    ? "Your session has ended. Please sign in again."
                    : (error?.message ?? "We couldn't add your business. Please try again."),
            );
            return;
        }

        setIsRedirecting(true);

        // The welcome email; a failure here mustn't block the flow.
        await welcomeNewBusiness(data).catch(() => undefined);

        router.push(`/business/setup/${data}?welcome=1`);
    }

    const busy = isSubmitting || isRedirecting;

    const kindOptions = PLACE_KINDS.map((value) => ({ value, label: PLACE_KIND[value].label }));

    return (
        <SetupFrame
            step={1}
            // Nothing has been created yet, so the way out is the
            // chooser rather than a place that does not exist.
            finishLater="/business/dashboard"
            aside={
                <PreviewFrame>
                    {/* The category it will be filed under, not the word
                        on the button: "Pubs & bars", not "Pub or bar". */}
                    <SetupPreview
                        name={name.trim() || "Your place"}
                        kind={kind ? PLACE_KIND[kind].categoryName : null}
                        initials={initialsOf(name.trim() || "Your place")}
                    />
                </PreviewFrame>
            }
        >
            <form onSubmit={handleSubmit(create)} noValidate className="flex flex-col gap-6">
                <StepHeading
                    title="What's your place called?"
                    blurb="The name on your page, your offers and your stamp card."
                />

                <Field label="Business name" htmlFor="businessName" error={errors.businessName?.message}>
                    <TextInput
                        id="businessName"
                        maxLength={160}
                        autoFocus
                        placeholder="Harbour Grind"
                        readOnly={busy}
                        {...register("businessName", {
                            // The page beside this takes the name as they
                            // type it. Changing it also asks the duplicate
                            // question again: a different name is a
                            // different question, and the answer to the
                            // last one was about a different place.
                            onChange: (event) => {
                                setName(event.target.value);
                                setMaybeTheirs(null);
                            },
                        })}
                        {...invalidProps("businessName-error", errors.businessName)}
                    />
                </Field>

                {/* We think we have already built this one a page.
                    Shown instead of making a second, with the way out
                    underneath for the pub on the next road with the
                    same name. */}
                {maybeTheirs !== null && maybeTheirs.length > 0 && (
                    <div className="flex flex-col gap-3 rounded-[18px] border-2 border-[#4A463F] p-4">
                        <p className="m-0 text-[15px] font-semibold">
                            {maybeTheirs.length === 1
                                ? "We may already have a page for this"
                                : "We may already have a page for one of these"}
                        </p>

                        <p className="m-0 text-[14px] leading-[1.5] text-[#A8A39A]">
                            We build pages for local places before they join. If one of these is
                            you, claim it rather than starting again: its address is already
                            public, and everything on it becomes yours to change.
                        </p>

                        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                            {maybeTheirs.map((page) => (
                                <li
                                    key={page.page_slug}
                                    className="flex flex-wrap items-center justify-between gap-3"
                                >
                                    <span className="min-w-0">
                                        <span className="block text-[15px] font-medium">
                                            {page.page_name}
                                        </span>

                                        <span className="block truncate text-[13px] text-[#A8A39A]">
                                            {[page.page_address, page.page_area, page.page_city]
                                                .filter(Boolean)
                                                .join(", ")}
                                        </span>
                                    </span>

                                    <Button variant="onInk" size="sm" render={<Link href={`/businesses/${page.page_slug}`}
                                        target="_blank" />} nativeButton={false}>
                                        That&apos;s us, claim it
                                    </Button>
                                </li>
                            ))}
                        </ul>

                        <p className="m-0 text-[14px] text-[#A8A39A]">
                            {maybeTheirs.length === 1 ? "Not you?" : "None of them you?"} Carry on
                            below and we&apos;ll set up a new one.
                        </p>
                    </div>
                )}

                <ChoicePills
                    label="What kind of place is it?"
                    options={kindOptions}
                    value={kind}
                    error={kind === null ? errors.category?.message : undefined}
                    onChange={(next) => {
                        setKind(next);
                        // The six named kinds are categories of their
                        // own; "Something else" opens the whole list
                        // rather than a text box, so a bakery or a gym
                        // can still be listed under what it is.
                        setValue("category", PLACE_KIND[next].slug ?? "", {
                            shouldValidate: true,
                        });
                    }}
                />

                {kind === "other" && (
                    <Field label="Which one?" error={errors.category?.message}>
                        <div className="w-full px-3.5 py-2">
                            <CategorySelect
                                id="category"
                                name="category"
                                allowOther
                                registration={register("category", {
                                    // The one answer that asks another
                                    // question: "Something else" inside
                                    // the list is where their own words
                                    // go, and nothing shows that box
                                    // unless this is watched.
                                    onChange: (event) =>
                                        setChosenCategory(event.target.value),
                                })}
                                className="w-full bg-transparent text-[16px] text-[#F4F0E6]"
                            />
                        </div>
                    </Field>
                )}

                {kind === "other" && chosenCategory === OTHER_CATEGORY && (
                    <Field
                        label="Tell us in a few words"
                        hint="Your page says this until we add a category for you, which we do when we check your place over."
                        error={errors.otherCategory?.message}
                    >
                        <TextInput
                            id="otherCategory"
                            maxLength={100}
                            placeholder="e.g. tattoo studio, car garage, nursery"
                            readOnly={busy}
                            {...register("otherCategory")}
                            {...invalidProps("otherCategory-error", errors.otherCategory)}
                        />
                    </Field>
                )}

                {/* Last, and optional: registration already asked, so
                    this only shows for somebody who signed up as a
                    customer and is opening a place now. */}
                {needsName && (
                    <Field
                        label="Your first name"
                        optional
                        hint="So we know what to call you."
                        error={errors.yourName?.message}
                    >
                        <TextInput
                            id="yourName"
                            maxLength={100}
                            autoComplete="name"
                            placeholder="Alex"
                            readOnly={busy}
                            {...register("yourName")}
                            {...invalidProps("yourName-error", errors.yourName)}
                        />
                    </Field>
                )}

                {errorMessage && (
                    <Alert kind="error">
                        <AlertTitle>Unable to add your place</AlertTitle>
                        <AlertDescription>{errorMessage}</AlertDescription>
                    </Alert>
                )}

                <StepActions
                    label={
                        busy
                            ? "Adding your place…"
                            : maybeTheirs !== null && maybeTheirs.length > 0
                                ? "Mine's a different place"
                                : "Carry on"
                    }
                    pending={busy}
                />
            </form>
        </SetupFrame>
    );
}

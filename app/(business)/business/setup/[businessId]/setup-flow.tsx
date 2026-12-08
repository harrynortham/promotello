"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FiArrowRight, FiCheck } from "react-icons/fi";

import type { PagePreview } from "@/components/business-page-preview";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SetupShell } from "../setup-shell";
import type { DayValues } from "@/lib/business-hours";
import {
    firstUnfinished,
    isSetupStepId,
    setupFinished,
    type SetupStep,
    type SetupStepId,
} from "@/lib/setup-steps";
import {
    AddressStep,
    DescriptionStep,
    HoursStep,
    LogoStep,
    OfferStep,
    type BusinessLocation,
} from "./steps";
import { ColourStep, HandleStep } from "./handle-colour-steps";
import { LinkAndColourStep } from "./step-link-colour";
import { NameAndCategoryStep } from "./step-name-category";
import { WhereYouAreStep } from "./step-where-you-are-screen";
import { OpeningHoursStep } from "./step-opening-hours-screen";
import { AboutAndLogoStep } from "./step-about-logo";
import { FirstOfferStep } from "./step-first-offer";
import { YoureLive } from "./step-youre-live";
import { PreviewFrame, SetupFrame } from "../setup-frame";
import { SetupPreview, initialsOf } from "../setup-preview";
import { recordAddressSaved } from "./actions";
import { trackStep } from "./track";

export type SetupDraft = PagePreview;

export function SetupFlow({
    businessId,
    businessName,
    businessSlug,
    firstName,
    steps,
    startAt,
    justClaimed,
    justSent,
    page,
    location,
    days,
    isLive,
    ours,
    starterOffer,
    handle,
    accent,
    categoryId,
}: {
    businessId: string;
    businessName: string;
    businessSlug: string | null;
    firstName: string | null;
    steps: SetupStep[];
    startAt: SetupStepId | null;
    justClaimed: boolean;
    justSent: boolean;
    page: PagePreview;
    location: BusinessLocation | null;
    days: DayValues[];
    isLive: boolean;
    // The offer from their preview email, where there is one and they have
    // not written their own yet.
    starterOffer: string | null;
    // The page was written by us, not by them: the steps that arrive
    // prefilled say so.
    ours: boolean;
    // The handle the trigger made, and the colour if one has been
    // picked. Both steps start from what is already true.
    handle: string;
    accent: string | null;
    // The category chosen, where one of ours fits. Their own words are
    // in page.category.
    categoryId: string | null;
}) {
    const router = useRouter();

    // What the page looks like as they fill it in. It starts as whatever
    // is saved — for a page we built, that is already most of it.
    const [draft, setDraft] = useState<SetupDraft>(page);
    // What the preview paints with while they are still tapping
    // swatches. The draft is the page's own shape and carries no
    // accent, so this is its own piece of state.
    const [previewColour, setPreviewColour] = useState<string | null>(accent);
    const [done, setDone] = useState<SetupStepId[]>(steps.filter((step) => step.done).map((step) => step.id));

    // Which step they are on lives in the address bar, not in here: the
    // send goes through the server and comes back with ?step=offer, and
    // state inside this component would sit through that. It also means
    // Back works, and a reload keeps their place.
    const params = useSearchParams();
    const asked = params.get("step");
    const requested = isSetupStepId(asked) ? asked : startAt;

    // What the server says, plus anything finished since it last spoke:
    // the local list is an addition to the truth, not a replacement for it.
    const live = useMemo(
        () => steps.map((step) => ({ ...step, done: step.done || done.includes(step.id) })),
        [steps, done],
    );

    const finished = setupFinished(live);
    const active = requested ?? firstUnfinished(live);

    // The page goes to us when it has the three things that make a
    // listing, and nobody presses anything to make that happen
    // (20270123090000_the_queue_fills_itself.sql). A hand-off nobody is
    // told about is worse than the button it replaced, so the step that
    // completes the set says so — once, as it happens, rather than on
    // every screen afterwards.
    const ready = live.every((step) => !step.blocksReview || step.done);
    const wasReady = useRef(ready);
    const [justQueued, setJustQueued] = useState(false);

    // The place step asks two things. This is which half is behind
    // them, so saving the address brings the hours up without waiting
    // for the server to say what it already knows.
    const [hasAddress, setHasAddress] = useState(Boolean(location));

    useEffect(() => {
        if (ready && !wasReady.current) {
            setJustQueued(true);
        }

        wasReady.current = ready;
    }, [ready]);

    // The next thing still missing, starting after the one they are on —
    // so finishing step three offers step four, not the one they left for
    // later. Anything skipped comes back round at the end.
    function nextAfter(step: SetupStepId, list: SetupStep[]) {
        const order = list.map((item) => item.id);
        const after = order.slice(order.indexOf(step) + 1);

        return (
            after.find((id) => !list.find((item) => item.id === id)?.done) ??
            list.find((item) => !item.done)?.id ??
            null
        );
    }

    function go(step: SetupStepId | null) {
        // Replace rather than push: Back should leave the flow, not walk
        // them backwards through every step they finished.
        router.replace(step ? `/business/setup/${businessId}?step=${step}` : `/business/setup/${businessId}`, {
            scroll: false,
        });
    }

    function completed(step: SetupStepId) {
        setDone((current) => (current.includes(step) ? current : [...current, step]));

        // The dashboard, the preview and the public page all read the same
        // rows, so they should hear about this too. Moving to the next step
        // is a navigation, which re-reads them.
        go(nextAfter(step, live.map((item) => (item.id === step ? { ...item, done: true } : item))));
        router.refresh();
    }

    // The first half of the place step. Not completed() -- the step is
    // not finished until the hours are in too -- so this only moves the
    // screen on and lets the page behind it catch up.
    function onAddressSaved() {
        setHasAddress(true);
        void recordAddressSaved(businessId).catch(() => undefined);
        router.refresh();
    }

    // Leaving something for later is not doing it: it moves on, and leaves
    // this one missing.
    function skip(step: SetupStepId) {
        go(nextAfter(step, live));
    }

    const step = live.find((item) => item.id === active) ?? null;

    // Which step somebody is looking at. A step that is opened and left is
    // the only kind of giving up that leaves no other trace: nothing is
    // saved, so nothing else would ever know it happened.
    const viewed = useRef<SetupStepId | null>(null);

    useEffect(() => {
        if (!active || viewed.current === active) {
            return;
        }

        viewed.current = active;
        trackStep(businessId, active, "step_viewed");
    }, [businessId, active]);

    // Mockups 177 and 185. The six are behind them; this is what to
    // do now, and the first screen in the flow that is not a step.
    if (finished) {
        return (
            <SetupFrame
                step={6}
                aside={
                    <PreviewFrame>
                        <SetupPreview
                            name={businessName}
                            kind={draft.category ?? null}
                            description={draft.description}
                            where={[draft.area, draft.city].filter(Boolean).join(", ") || null}
                            street={draft.street ?? null}
                            hours={draft.hours ?? null}
                            initials={initialsOf(businessName)}
                            handle={handle}
                            colour={previewColour ?? undefined}
                        />
                    </PreviewFrame>
                }
            >
                <YoureLive
                    businessId={businessId}
                    businessSlug={businessSlug}
                    handle={handle}
                    firstName={firstName}
                />
            </SetupFrame>
        );
    }

    // Mockups 176, 184, 186 and 187: three starters for the kind of
    // place, the first one already picked.
    if (!finished && active === "offer") {
        return (
            <SetupFrame
                step={6}
                finishLater={`/business/${businessId}`}
                aside={
                    <PreviewFrame>
                        <SetupPreview
                            name={businessName}
                            kind={draft.category ?? null}
                            description={draft.description}
                            where={[draft.area, draft.city].filter(Boolean).join(", ") || null}
                            street={draft.street ?? null}
                            hours={draft.hours ?? null}
                            initials={initialsOf(businessName)}
                            handle={handle}
                            colour={previewColour ?? undefined}
                        />
                    </PreviewFrame>
                }
            >
                <FirstOfferStep
                    businessId={businessId}
                    category={draft.category ?? null}
                    fromEmail={starterOffer}
                    onSkip={() => completed("offer")}
                    back={`/business/setup/${businessId}?step=description`}
                />
            </SetupFrame>
        );
    }

    // Mockups 175 and 183: the words and the logo together. The step
    // is done when the words are in -- a page with no logo has a real
    // answer in the initials, which is why the queue has never
    // waited for one.
    if (!finished && active === "description") {
        return (
            <SetupFrame
                step={5}
                finishLater={`/business/${businessId}`}
                aside={
                    <PreviewFrame>
                        <SetupPreview
                            name={businessName}
                            kind={draft.category ?? null}
                            description={draft.description}
                            where={[draft.area, draft.city].filter(Boolean).join(", ") || null}
                            street={draft.street ?? null}
                            hours={draft.hours ?? null}
                            initials={initialsOf(businessName)}
                            handle={handle}
                            colour={previewColour ?? undefined}
                        />
                    </PreviewFrame>
                }
            >
                <AboutAndLogoStep
                    businessId={businessId}
                    businessName={businessName}
                    description={draft.description ?? null}
                    logoUrl={draft.logoUrl ?? null}
                    ours={ours}
                    onDraft={(text) =>
                        setDraft((current) => ({ ...current, description: text }))
                    }
                    // The picker is the existing one -- it knows about
                    // cropping, the size limit and the bucket -- so the
                    // button goes to it rather than a second copy here.
                    onPickLogo={() => go("logo")}
                    onSaved={() => completed("description")}
                    back={`/business/setup/${businessId}?step=hours`}
                />
            </SetupFrame>
        );
    }

    // Mockups 174 and 182: the door and the hours together. The step
    // list has always counted "place" done only when both exist, so
    // Mockups 174 and 182: where the door is. The hours were the other
    // half of this step until the flow became six.
    if (!finished && active === "place") {
        return (
            <SetupFrame
                step={3}
                finishLater={`/business/${businessId}`}
                aside={
                    <PreviewFrame>
                        <SetupPreview
                            name={businessName}
                            kind={draft.category ?? null}
                            description={draft.description}
                            where={[draft.area, draft.city].filter(Boolean).join(", ") || null}
                            street={draft.street ?? null}
                            hours={draft.hours ?? null}
                            initials={initialsOf(businessName)}
                            handle={handle}
                            colour={previewColour ?? undefined}
                        />
                    </PreviewFrame>
                }
            >
                <WhereYouAreStep
                    businessId={businessId}
                    businessName={businessName}
                    location={location}
                    onDraft={(where) =>
                        setDraft((current) => ({
                            ...current,
                            city: where.city,
                            area: where.area,
                            street: where.street,
                        }))
                    }
                    onSaved={() => completed("place")}
                    back={`/business/setup/${businessId}?step=colour`}
                />
            </SetupFrame>
        );
    }

    // Mockups 192 and 193: the hours, on their own screen since the
    // flow became six steps.
    if (!finished && active === "hours") {
        return (
            <SetupFrame
                step={4}
                finishLater={`/business/${businessId}`}
                aside={
                    <PreviewFrame>
                        <SetupPreview
                            name={businessName}
                            kind={draft.category ?? null}
                            description={draft.description}
                            where={[draft.area, draft.city].filter(Boolean).join(", ") || null}
                            street={draft.street ?? null}
                            hours={draft.hours ?? null}
                            initials={initialsOf(businessName)}
                            handle={handle}
                            colour={previewColour ?? undefined}
                        />
                    </PreviewFrame>
                }
            >
                <OpeningHoursStep
                    businessId={businessId}
                    days={days}
                    onDraft={(hours) => setDraft((current) => ({ ...current, hours }))}
                    onSaved={() => completed("hours")}
                    back={`/business/setup/${businessId}?step=place`}
                />
            </SetupFrame>
        );
    }

    // Mockups 173 and 181: the link and the colour are one screen
    // now, in the new setup frame. The steps below it are still the
    // old ones in the old shell while they are rebuilt -- so this is
    // a seam, not the finished flow.
    // Step 1, which is the two questions /business/setup/new asks. It is
    // not one of the tracked steps -- a business that exists already has
    // a name and a category, so there is nothing to finish -- so it is
    // keyed off the raw ?step= rather than a SetupStepId. Reached by
    // pressing Back on step 2, which used to point at /business/setup/new
    // and make a second business out of anybody who filled it in (H6).
    if (!finished && asked === "name") {
        return (
            <SetupFrame
                step={1}
                finishLater={`/business/${businessId}`}
                aside={
                    <PreviewFrame>
                        <SetupPreview
                            name={draft.name ?? businessName}
                            kind={draft.category ?? null}
                            description={draft.description}
                            where={[draft.area, draft.city].filter(Boolean).join(", ") || null}
                            street={draft.street ?? null}
                            hours={draft.hours ?? null}
                            initials={initialsOf(draft.name ?? businessName)}
                            handle={handle}
                            colour={previewColour ?? undefined}
                        />
                    </PreviewFrame>
                }
            >
                <NameAndCategoryStep
                    businessId={businessId}
                    businessName={businessName}
                    category={draft.category ?? null}
                    categoryId={categoryId}
                    onDraft={(name) => setDraft((current) => ({ ...current, name }))}
                    onSaved={() => go("handle")}
                    back={`/business/${businessId}`}
                />
            </SetupFrame>
        );
    }

    if (!finished && (active === "handle" || active === "colour")) {
        return (
            <SetupFrame
                step={2}
                finishLater={`/business/${businessId}`}
                aside={
                    <PreviewFrame>
                        <SetupPreview
                            name={businessName}
                            kind={draft.category ?? null}
                            description={draft.description}
                            initials={initialsOf(businessName)}
                            handle={handle}
                            colour={previewColour ?? undefined}
                        />
                    </PreviewFrame>
                }
            >
                <LinkAndColourStep
                    businessId={businessId}
                    handle={handle}
                    accent={accent}
                    onColour={setPreviewColour}
                    onSaved={() => {
                        // Both halves at once: the screen saved them
                        // together, so the list hears about them
                        // together.
                        setDone((current) =>
                            current.includes("colour") ? current : [...current, "handle", "colour"],
                        );
                        completed("colour");
                    }}
                    back={`/business/setup/${businessId}?step=name`}
                />
            </SetupFrame>
        );
    }

    return (
        <SetupShell
            eyebrow={justClaimed ? `${businessName} is yours` : `Setting up ${businessName}`}
            heading={
                finished
                    ? `That's everything${firstName ? `, ${firstName}` : ""}.`
                    : `Let's finish your page${firstName ? `, ${firstName}` : ""}.`
            }
            blurb={
                finished
                    ? "Your page is with us and your first offer is in. Everything else lives in your dashboard."
                    : "A few quick things and it's ready for customers. You can watch it take shape as you go."
            }
            steps={live}
            active={finished ? null : active}
            onGo={go}
            page={draft}
            pageHref={businessSlug ? `/businesses/${businessSlug}` : null}
            isLive={isLive}
            finishLater={{
                href: `/business/${businessId}`,
                label: finished ? "Go to your dashboard" : "Finish later",
            }}
            stepTitle={finished ? undefined : step?.title}
            stepBlurb={finished ? undefined : step?.blurb}
        >
            {(justQueued || justSent) && !finished && (
                <Alert kind="info" className="mb-6">
                    <AlertTitle>
                        {isLive ? `${businessName} is live` : `${businessName} is with us`}
                    </AlertTitle>
                    <AlertDescription>
                        {isLive
                            ? "Your page is live. Anyone you send the link to can see it."
                            : "That is everything we need. We check every page — usually the same day — and we'll email you when it goes live."}{" "}
                        There is still a little below, and none of it holds that up.
                    </AlertDescription>
                </Alert>
            )}

            {finished ? (
                <FinishedCard businessId={businessId} businessSlug={businessSlug} isLive={isLive} />
            ) : step?.id === "handle" ? (
                <HandleStep
                    businessId={businessId}
                    handle={handle}
                    onDone={() => completed("handle")}
                />
            ) : step?.id === "colour" ? (
                <ColourStep
                    businessId={businessId}
                    chosen={accent}
                    onDone={() => completed("colour")}
                />
            ) : step?.id === "logo" ? (
                <LogoStep
                    businessId={businessId}
                    businessName={businessName}
                    draft={draft}
                    setDraft={setDraft}
                    ours={ours}
                    onDone={() => completed("logo")}
                    onSkip={() => skip("logo")}
                />
            ) : step?.id === "description" ? (
                <DescriptionStep
                    businessId={businessId}
                    draft={draft}
                    setDraft={setDraft}
                    ours={ours}
                    onDone={() => completed("description")}
                />
            ) : step?.id === "place" ? (
                /* One step, two things, asked in the order somebody
                   would say them: where, then when. The address screen
                   hands over to the hours screen, and the step is only
                   finished when both are in -- which is the same bar
                   queue_business_if_ready() holds the page to.

                   The cover photo used to sit between them and is no
                   longer a step (20270408090000): the page has an empty
                   state that works, nothing waits on it, and it is
                   still there to add from My page. */
                hasAddress ? (
                    <HoursStep businessId={businessId} days={days} onDone={() => completed("place")} />
                ) : (
                    <AddressStep
                        businessId={businessId}
                        location={location}
                        setDraft={setDraft}
                        ours={ours}
                        onDone={onAddressSaved}
                    />
                )
            ) : step?.id === "offer" ? (
                <OfferStep businessId={businessId} starterOffer={starterOffer} />
            ) : null}
        </SetupShell>
    );
}

// A page we built and they finished goes live the moment they send it
// (straight-live). Telling that business we will email it when the page is
// approved describes a wait that already happened, and the first thing it
// does is make them wait for nothing.
function FinishedCard({
    businessId,
    businessSlug,
    isLive,
}: {
    businessId: string;
    businessSlug: string | null;
    isLive: boolean;
}) {
    return (
        <div className="rounded-2xl border border-brand-ink/10 bg-white p-6 shadow-sm sm:p-8">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <FiCheck aria-hidden="true" className="size-6" />
            </span>

            <h2 className="mt-5 text-xl font-semibold">
                {isLive ? "Your page is live" : "Nothing left to do"}
            </h2>

            <p className="mt-3 leading-7 text-brand-ink/65">
                {isLive
                    ? "Your page is live. Anyone you send the link to can see it. We check your offer before it joins the page — usually the same day — and we'll email you when it does."
                    : "We'll email you the moment your page is approved."}{" "}
                Your dashboard is where your posters, your stamp card and your customers live.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="primary" render={<Link href={`/business/${businessId}`} />} nativeButton={false} size="lg">
                    Go to your dashboard
                    <FiArrowRight aria-hidden="true" />
                </Button>

                {businessSlug && (
                    <Button
                        render={<Link href={`/businesses/${businessSlug}`} target="_blank" rel="noreferrer" />}
                        nativeButton={false}
                        variant="onInk"
                        size="lg"
                    >
                        See your page
                    </Button>
                )}
            </div>
        </div>
    );
}

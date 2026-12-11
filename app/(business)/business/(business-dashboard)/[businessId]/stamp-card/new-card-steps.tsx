"use client";

import { AlertFieldError } from "@/components/ui/alert";
import { FIELD, SELECT, WithChevron } from "@/components/dark-field";
import { useState } from "react";
import Link from "next/link";
import { StampCard } from "@/components/stamp-card";
import { StampCardDesignPicker } from "@/components/stamp-card-design-picker";
import { StampQr } from "@/components/stamp-qr";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    CUSTOM_COLOUR,
    SAMPLE_CARD_CODE,
    cardColourChoice,
    startingCustomColours,
    type CardColour,
    type CustomColours,
    type StampIcon,
} from "@/lib/stamp-card-design";
import { saveStampCardProgram } from "./actions";
import { Button } from "@/components/ui/button";

// Building a card, in the three steps mockups 96 to 98 draw: the
// deal, the look, then a last read of it before anyone can join.
//
// Three screens rather than one because the first two questions --
// how many stamps, and what they get -- are the ones that cannot be
// changed afterwards, and a page that asks them alongside a colour
// picker invites them to be answered at the same speed.

// The counts mockup 96 offers. The database allows three to twenty;
// these are the ones worth a button, not the limit.
const COMMON_COUNTS = [4, 5, 6, 8, 10];

// What a card may ask for. The five pills above are the answers nearly
// everybody picks, and they are what mockup 96 draws -- but the editor
// has always offered the whole range, and so has the action that
// validates it, so a business that wanted twelve stamps could not make
// that card and had to build a ten and change it afterwards (M2).
const EVERY_COUNT = Array.from({ length: 18 }, (_, index) => index + 3);

const STEPS = ["The deal", "The look", "Check and start"] as const;

const LABEL = "text-[13px] font-semibold uppercase tracking-[0.08em] text-[#A8A39A]";



export function NewCardSteps({
    businessId,
    businessName,
    businessLogoUrl,
    placeColour,
    canPublish,
    suggested,
    trialSpent,
    trialLength,
    swapping,
    takenNames,
}: {
    businessId: string;
    businessName: string;
    businessLogoUrl: string | null;
    // The two colours off their own page, so the card can start as
    // the place rather than as a stranger.
    placeColour?: string | null;
    // Pro, or a trial that has not been spent. A Free plan can build
    // a card and see it; handing it out is the thing being sold.
    canPublish: boolean;
    // The reward and stamp count from the preview email we sent them,
    // so a first card opens on what they already said yes to.
    suggested?: { reward: string; stamps: number } | null;
    // Their one free trial is spent, so promising another would be
    // found out at the till of the billing page.
    trialSpent: boolean;
    trialLength: string;
    // The card on offer now, which this one would stop. Mockup 95
    // asks about it before anything changes.
    swapping: { name: string; holding: number } | null;
    // Every name this business has used, including stopped cards and
    // drafts. A card keeps its name for good.
    takenNames: string[];
}) {
    const [step, setStep] = useState(0);
    // Mockup 95: the last gate, and only when there is a card to stop.
    const [confirming, setConfirming] = useState(false);

    const [name, setName] = useState("");
    const [stampsRequired, setStampsRequired] = useState(suggested?.stamps ?? 8);
    const [reward, setReward] = useState(suggested?.reward ?? "");
    const [terms, setTerms] = useState("");

    // Starts as the place's own colour when that is one of the
    // eight, which is what mockup 97 promises on the screen.
    const [colour, setColour] = useState<CardColour | typeof CUSTOM_COLOUR>(
        cardColourChoice(null, placeColour),
    );
    const [custom, setCustom] = useState<CustomColours>(startingCustomColours(null));
    const [icon, setIcon] = useState<StampIcon>("check");

    const back = `/business/${businessId}/stamp-card`;

    // Said on step one, where the name is typed. The unique index is
    // the rule and says no on insert -- but it used to say it after all
    // three steps were filled in, and the redirect that carried the
    // message threw the typing away with it (H5).
    const taken = new Set(takenNames.map((one) => one.trim().toLowerCase()));
    const nameTaken = taken.has(name.trim().toLowerCase());

    // Nothing is saved until the last step, so a half-built card
    // cannot be handed out by accident.
    const dealDone = name.trim().length > 0 && reward.trim().length > 0 && !nameTaken;

    const hidden = (
        <>
            <input type="hidden" name="businessId" value={businessId} />
            <input type="hidden" name="name" value={name} />
            <input type="hidden" name="stampsRequired" value={stampsRequired} />
            <input type="hidden" name="reward" value={reward} />
            <input type="hidden" name="terms" value={terms} />
            <input type="hidden" name="cardColour" value={colour} />
            <input type="hidden" name="stampIcon" value={icon} />
            {colour === CUSTOM_COLOUR && (
                <>
                    <input type="hidden" name="cardHeader" value={custom.header} />
                    <input type="hidden" name="cardAccent" value={custom.accent} />
                </>
            )}
        </>
    );

    const preview = (
        <StampCard
            businessName={businessName}
            logoUrl={businessLogoUrl}
            stampsRequired={stampsRequired}
            reward={reward || "your reward"}
            stamps={Math.min(3, stampsRequired - 1)}
            terms={terms}
            code={SAMPLE_CARD_CODE}
            qr={<StampQr code={SAMPLE_CARD_CODE} />}
            colour={colour}
            header={custom.header}
            accent={custom.accent}
            stampIcon={icon}
        />
    );

    // Mockup 95, which comes after the check and only when there is
    // a card to stop: what happens to the people on it, and what
    // happens to the posters, said before anything changes.
    if (confirming && swapping) {
        return (
            <div className="flex flex-col gap-6 text-brand-paper">
                <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.2px]">
                    Swap your stamp card?
                </h1>

                <div className="grid gap-4 md:grid-cols-2">
                    <div className="flex flex-col gap-3 rounded-3xl border-2 border-[#3A3731] p-5">
                        <p className={LABEL}>{swapping.name}</p>
                        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] text-[#A8A39A]">
                            <li>Stops taking new people</li>
                            <li className="text-brand-paper">
                                {swapping.holding === 1
                                    ? "1 person keeps their stamps"
                                    : `${swapping.holding} people keep their stamps`}
                            </li>
                            <li>They carry on until their card is full</li>
                            <li>You can hand it out again later</li>
                        </ul>
                    </div>

                    <div className="flex flex-col gap-3 rounded-3xl border-2 border-brand-accent p-5">
                        <p className={LABEL}>{name.trim() || "The new card"}</p>
                        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] text-[#A8A39A]">
                            <li className="text-brand-paper">Goes on offer</li>
                            <li>New customers get this one</li>
                            <li>Your posters and page switch to it</li>
                            <li>Old posters still work</li>
                        </ul>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t-2 border-[#3A3731] pt-6">
                    <form action={saveStampCardProgram} className="flex flex-wrap gap-3">
                        {hidden}
                        <input type="hidden" name="replacing" value="true" />
                        <SubmitButton size="sm" variant="primary"
                            name="startNow"
                            value="yes"
                            pendingLabel="Swapping…"
                        >
                            Swap them
                        </SubmitButton>
                    </form>

                    <Button variant="onInk" size="sm" type="button"
                        onClick={() => setConfirming(false)}>
                        Keep the {swapping.name}
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <div className="flex flex-col gap-2">
                <p className={LABEL}>{step + 1} of 3</p>
                <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.2px]">
                    {STEPS[step]}
                </h1>
                <p className="text-[15px] leading-[1.5] text-[#A8A39A]">
                    {step === 0 && "Only you see this. Each card needs its own name."}
                    {step === 1 && "This is what sits in their phone."}
                    {step === 2 && "Last look before customers can join."}
                </p>
            </div>


                {!canPublish && (
                    <Alert kind="plan">
                        <AlertTitle>Your card is ready to go live</AlertTitle>
                        <AlertDescription>
                            Handing it out puts it on your page, so
                            customers can start collecting stamps today.{" "}
                            {trialSpent
                                ? "It is included in Pro, and everything you have set up here is waiting for you."
                                : `It is included in Pro, free for ${trialLength} and no card to start.`}
                        </AlertDescription>
                        <AlertAction>
                            <Link href={`/business/${businessId}/billing`}>
                                {trialSpent ? "Go Pro to hand it out" : "Start free trial to hand it out"}
                            </Link>
                        </AlertAction>
                    </Alert>
                )}

            {/* 420px is the card's own CARD_HELD_AT: below it the card
                is 214's drawing shrunk, and above it a share of the
                width stops growing anyway, so it is the width at which
                the card is drawn at full size and no larger. It was
                320, which drew it small while the single-line fields
                beside it ran to 776px on a wide screen. */}
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
                <div className="flex flex-col gap-6">
                    {step === 0 && (
                        <>
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="card-name" className={LABEL}>
                                    Card name
                                </Label>
                                <Input
                                    id="card-name"
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                    placeholder="Coffee card"
                                    className={FIELD}
                                    aria-invalid={nameTaken || undefined}
                                    aria-describedby={nameTaken ? "card-name-error" : undefined}
                                />

                                {nameTaken && (
                                    <AlertFieldError id="card-name-error">
                                        You have had a card with that name before. A card keeps its
                                        name for good, so this one needs a different one.
                                    </AlertFieldError>
                                )}
                            </div>

                            <div className="flex flex-col gap-2">
                                <p className={LABEL}>How many stamps to fill it?</p>
                                <div className="flex flex-wrap gap-2">
                                    {COMMON_COUNTS.map((count) => (
                                        <button
                                            key={count}
                                            type="button"
                                            onClick={() => setStampsRequired(count)}
                                            className={`min-h-[46px] rounded-full border-2 px-5 text-[15px] font-semibold transition ${
                                                stampsRequired === count
                                                    ? "border-brand-accent bg-brand-accent text-brand-ink"
                                                    : "border-[#4A463F] text-brand-paper hover:bg-white/5"
                                            }`}
                                        >
                                            {count}
                                        </button>
                                    ))}

                                    {/* The rest of the range, so the
                                        two screens agree. It shows the
                                        chosen number whichever way it
                                        was chosen, and picking one here
                                        un-highlights the pills. */}
                                    <WithChevron className="inline-block">
                                    <select
                                        aria-label="Another number of stamps"
                                        value={stampsRequired}
                                        onChange={(event) =>
                                            setStampsRequired(Number(event.target.value))
                                        }
                                        className={`${SELECT} w-auto`}
                                    >
                                        {EVERY_COUNT.map((count) => (
                                            <option key={count} value={count}>
                                                {count} stamps
                                            </option>
                                        ))}
                                    </select>
                                    </WithChevron>
                                </div>
                            </div>

                            <div className="flex flex-col gap-2">
                                <Label htmlFor="card-reward" className={LABEL}>
                                    What do they get?
                                </Label>
                                <Input
                                    id="card-reward"
                                    value={reward}
                                    onChange={(event) => setReward(event.target.value)}
                                    placeholder="A free coffee of your choice"
                                    className={FIELD}
                                />
                                <p className="text-[13px] text-[#A8A39A]">
                                    How customers will read it:{" "}
                                    <span className="text-brand-paper">
                                        {stampsRequired} stamps for {reward.trim() || "your reward"}
                                    </span>
                                </p>
                            </div>
                        </>
                    )}

                    {step === 1 && (
                        <StampCardDesignPicker
                            colour={colour}
                            icon={icon}
                            onColour={setColour}
                            onIcon={setIcon}
                            custom={colour === CUSTOM_COLOUR ? custom : null}
                            onCustom={(value) => {
                                setCustom(value);
                                setColour(CUSTOM_COLOUR);
                            }}
                            customWording={{
                                header: { label: "Band", hint: "The strip your name sits in" },
                                accent: { label: "Stamps", hint: "The stamps customers collect" },
                                sample: "Card",
                            }}
                        />
                    )}

                    {step === 2 && (
                        <>
                            <dl className="m-0 flex flex-col gap-4 rounded-3xl border-2 border-[#3A3731] p-5">
                                {[
                                    ["Card", name.trim() || "Untitled card"],
                                    ["To fill it", `${stampsRequired} stamps`],
                                    ["They get", reward.trim() || "—"],
                                ].map(([label, value]) => (
                                    <div key={label} className="flex flex-col gap-1">
                                        <dt className={LABEL}>{label}</dt>
                                        <dd className="m-0 text-[17px] text-brand-paper">{value}</dd>
                                    </div>
                                ))}
                            </dl>

                            <div className="flex flex-col gap-2">
                                <Label htmlFor="card-terms" className={LABEL}>
                                    Small print (optional)
                                </Label>
                                <Textarea
                                    id="card-terms"
                                    value={terms}
                                    onChange={(event) => setTerms(event.target.value)}
                                    placeholder="One stamp per visit when you spend £3 or more."
                                    rows={3}
                                    className="rounded-2xl border-2 border-[#4A463F] bg-transparent p-4 text-[15px] text-brand-paper placeholder:text-[#6B665E]"
                                />
                            </div>

                            {/* What cannot be taken back, said before it
                                happens rather than after. The database
                                holds them to it: freeze_issued_stamp_card. */}

                            <Alert kind="warning">
                                <AlertDescription>
                                    Once someone joins, the number of stamps is locked.
                                    You can still change the look and the small print.
                                </AlertDescription>
                            </Alert>
                        </>
                    )}
                </div>

                <div className="flex flex-col gap-3">
                    <p className={LABEL}>The card customers carry</p>
                    {preview}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t-2 border-[#3A3731] pt-6">
                {step === 0 ? (
                    <Button variant="onInk" size="sm" render={<Link href={back} />} nativeButton={false}>
                        Cancel
                    </Button>
                ) : (
                    <Button variant="onInk" size="sm" type="button"
                        onClick={() => setStep(step - 1)}>
                        Back
                    </Button>
                )}

                {step < 2 ? (
                    <Button variant="primary" size="sm" type="button"
                        disabled={step === 0 && !dealDone}
                        onClick={() => setStep(step + 1)}>
                        {step === 0 ? "Next: the look" : "Next: check it"}
                    </Button>
                ) : swapping ? (
                    <Button variant="primary" size="sm" type="button"
                        onClick={() => setConfirming(true)}>
                        Start handing it out
                    </Button>
                ) : (
                    <form action={saveStampCardProgram} className="flex flex-wrap gap-3">
                        {hidden}
                        {canPublish ? (
                            <>
                                <SubmitButton size="sm" variant="primary"
                                    name="startNow"
                                    value="yes"
                                    pendingLabel="Starting…"
                                >
                                    Start handing it out
                                </SubmitButton>
                                <SubmitButton size="sm" variant="primary"
                                    name="startNow"
                                    value="no"
                                    pendingLabel="Saving…"
                                >
                                    Save it for later
                                </SubmitButton>
                            </>
                        ) : (
                            // Handing it out is what Pro buys. Building
                            // one is not, so the card is still saved --
                            // it waits, switched off, on the page.
                            <SubmitButton size="sm" variant="primary"
                                name="startNow"
                                value="no"
                                pendingLabel="Saving…"
                            >
                                Save it for later
                            </SubmitButton>
                        )}
                    </form>
                )}
            </div>
        </div>
    );
}

import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";

import { StampCardStamps } from "@/components/stamp-card-stamps";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { StampCardJoin } from "@/components/stamp-card-join";
import { joinStampCardProgram } from "./actions";

type StampCardCalloutProps = {
    businessId: string;
    businessName: string;
    // This business's own page, which is where somebody comes back to
    // — or rather, where they were when they asked for the card.
    returnPath: string;
    program: {
        id: string;
        // A business can run more than one card, so each says which it is.
        name?: string;
        stamps_required: number;
        reward: string;
        card_colour?: string | null;
        card_header?: string | null;
        card_accent?: string | null;
        stamp_icon?: string | null;
        terms: string | null;
    };
    card: { stamps: number } | null;
    isSignedIn: boolean;
    // Why the last attempt to join didn't work, from ?stamp card=.
    problem?: string;
    // The business's team previewing its page before approval: nothing to join yet.
    preview?: boolean;
    // The business is on Free, so join_stamp_card turns away anybody
    // not already holding one
    // (20270120090000_a_card_on_free_takes_no_new_members.sql). The card
    // is still shown, because a poster in a window points at it and
    // somebody who scanned one deserves to find out what happened rather
    // than land on a page with no mention of it.
    closedToNewMembers?: boolean;
};

// Stamp card offer on a business profile: join, or see your progress.
export function StampCardCallout({
    businessId,
    businessName,
    returnPath,
    program,
    card,
    isSignedIn,
    problem,
    preview,
    closedToNewMembers,
}: StampCardCalloutProps) {
    const problems: Record<string, string> = {
        unavailable: "This stamp card isn't available right now.",
        // Left from the guest form, which a card emailed to somebody can
        // still send them back here with.
        details: "We need your name and an email address to make your card.",
        signin: "You already have an account with that email. Log in and your card is there.",
    };
    const reward = program.reward.charAt(0).toLowerCase() + program.reward.slice(1);

    return (
        <section
            id={`stamp-card-${program.id}`}
            aria-labelledby={`stamp-card-heading-${program.id}`}
            className="scroll-mt-28 overflow-hidden rounded-2xl bg-brand-ink text-white"
        >
            <div className="flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#C8F53C]">
                        {program.name?.trim() || "Stamp card"}
                    </p>
                    <h2
                        id={`stamp-card-heading-${program.id}`}
                        className="mt-2 text-2xl font-semibold tracking-tight"
                    >
                        Collect {program.stamps_required} stamps, get {reward}
                    </h2>
                    <p className="mt-2 max-w-md text-sm text-white/70">
                        {card
                            ? `You have ${card.stamps} of ${program.stamps_required} stamps. Show your card at ${businessName} to collect more.`
                            : closedToNewMembers
                                ? `${businessName} isn't handing out new cards at the moment. The people already collecting keep every stamp they have.`
                                : `Join free and get a stamp every time you visit ${businessName}.`}
                    </p>
                    {program.terms && <p className="mt-2 max-w-md text-xs text-white/55">{program.terms}</p>}

                    <div className="mt-5 [&_span]:border-white/25">
                        <StampCardStamps
                            stamps={card?.stamps ?? 0}
                            required={program.stamps_required}
                            // Big enough to read as the card it is, from
                            // the width this panel has.
                            size="md"
                            colour={program.card_colour}
                            header={program.card_header}
                            accent={program.card_accent}
                            icon={program.stamp_icon}
                        />
                    </div>

                    {problem && problems[problem] && (
                        <p role="alert" className="mt-4 text-sm text-[#C8F53C]">
                            {problems[problem]}
                        </p>
                    )}
                </div>

                {preview ? (
                    <p className="shrink-0 text-sm text-white/70">
                        Customers can join once you&apos;re live.
                    </p>
                ) : closedToNewMembers && !card ? (
                    // Somebody already holding one still gets "Show my
                    // card" below; this is only for a new arrival.
                    <p className="shrink-0 text-sm text-white/70">Not taking new members.</p>
                ) : card ? (
                    <Button
                        render={<Link href={`/stamp-card/${program.id}`} />}
                        nativeButton={false}
                        size="lg"
                        className="shrink-0 bg-white text-brand-ink hover:bg-white/90"
                    >
                        Show my card
                        <FiArrowRight aria-hidden="true" />
                    </Button>
                ) : isSignedIn ? (
                    <form action={joinStampCardProgram} className="shrink-0">
                        <input type="hidden" name="programId" value={program.id} />
                        <input type="hidden" name="businessId" value={businessId} />
                        <SubmitButton pendingLabel="Joining…" className="h-11 bg-brand-accent px-6 text-base text-brand-on-accent hover:bg-brand-accent/90">
                            Join the stamp card
                        </SubmitButton>
                    </form>
                ) : (
                    /* A name and an email, and the card opens. The
                       fields stay behind the button until somebody has
                       said yes, because two white boxes on this panel
                       shout louder than the thing being offered.
                       Logging in is still there for anybody who has an
                       account, inside the form. */
                    <StampCardJoin
                        programId={program.id}
                        businessId={businessId}
                        loginHref={`/login?next=${encodeURIComponent(`${returnPath}?join=1`)}`}
                        startOpen={problem === "details" || problem === "signin"}
                    />
                )}
            </div>
        </section>
    );
}

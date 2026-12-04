"use client";

import { useState } from "react";
import { PLACE_KIND, kindForCategory } from "@/lib/starter-offers";
import { Field, StepHeading, TextInput } from "../setup-fields";
import { StepActions } from "../setup-frame";

// Step 6 (mockups 176, 184, 186 and 187): three offers chosen by the
// kind of place, with the first one already picked.
//
// Choosing one does not create it. The offer editor is where an
// offer is made, because the type is what an offer promises and
// reading one out of a sentence would put a promise on their page
// they never made (docs/LAUNCH-FUNNEL.md). So the starter travels
// there as a suggestion and they confirm it -- one screen more than
// the mockup draws, and the rule the product already had.

export function FirstOfferStep({
    businessId,
    category,
    fromEmail,
    onSkip,
    back,
}: {
    businessId: string;
    // What they picked at step 1, which decides the three.
    category: string | null;
    // An offer we put in an outreach email. It goes first when there
    // is one, which is today's behaviour kept.
    fromEmail: string | null;
    onSkip: () => void;
    back: string;
}) {
    const kind = kindForCategory(category);
    const { offers, reasons, placeholder } = PLACE_KIND[kind];

    // The offer we put in their outreach email goes first and is the
    // one already chosen: it is the thing they said yes to, and the
    // three below it are suggestions nobody has agreed to yet.
    const choices = fromEmail
        ? [{ offer: fromEmail, reason: "The one from your email." }, ...offers.map((offer, i) => ({ offer, reason: reasons[i] }))]
        : offers.map((offer, i) => ({ offer, reason: reasons[i] }));

    // The first is chosen when the step opens, so the quickest way
    // through is one press.
    const [chosen, setChosen] = useState(0);
    const [own, setOwn] = useState("");

    const writingTheirOwn = own.trim().length > 0;

    // Their own words win; otherwise the one they picked. Either way
    // the editor is next.
    const href = writingTheirOwn
        ? `/business/${businessId}/offers/new?from=setup&own=${encodeURIComponent(own.trim())}`
        : fromEmail && chosen === 0
          ? `/business/${businessId}/offers/new?from=email`
          : // With an emailed offer on top, the starters have shifted
            // down by one.
            `/business/${businessId}/offers/new?from=setup&starter=${fromEmail ? chosen - 1 : chosen}`;

    return (
        <div className="flex flex-col gap-6">
            <StepHeading title="Drop your first offer." />

            <div role="radiogroup" aria-label="A first offer" className="flex flex-col gap-3">
                {choices.map(({ offer, reason }, index) => {
                    const on = !writingTheirOwn && index === chosen;

                    return (
                        <button
                            key={offer}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => {
                                setChosen(index);
                                setOwn("");
                            }}
                            className={`flex flex-col gap-1 rounded-[18px] border-2 p-4 text-left ${
                                on
                                    ? "border-[#F4F0E6] bg-[#F4F0E6] text-[#151412]"
                                    : "border-[#4A463F] bg-transparent text-[#F4F0E6]"
                            }`}
                        >
                            <span className="font-heading text-[18px] font-extrabold">{offer}</span>

                            <span
                                className={`text-[14px] ${on ? "text-[#4F4A42]" : "text-[#A8A39A]"}`}
                            >
                                {reason}
                            </span>
                        </button>
                    );
                })}
            </div>

            <Field label="Or write your own" optional>
                <TextInput
                    id="own-offer"
                    maxLength={160}
                    placeholder={placeholder}
                    value={own}
                    onChange={(event) => setOwn(event.target.value)}
                />
            </Field>

            <StepActions
                label="Put me on the street"
                href={href}
                back={back}
                skip={{ label: "Skip, I'll add one later", onSkip }}
            />
        </div>
    );
}

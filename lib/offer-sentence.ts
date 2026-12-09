import { offerHeadline, type HeadlineParts } from "@/lib/offer-kinds";
import { availabilityLine, type AvailabilityParts } from "@/lib/schedule";

// The offer written out as one sentence, for the editor's preview
// (docs/restyle/mockups/57-dashboard-offer-editor-desktop.html).
//
// Built from the same two functions the public page uses, so the
// preview cannot promise something the page then words differently:
// offerHeadline() for what it is, availabilityLine() for when.
//
// It is a sentence rather than a list because the editor's job is to
// let somebody read back what they have just written the way a
// customer would hear it.

function lowerFirst(value: string) {
    // "Free flat white" is a headline; inside a sentence it is "a free
    // flat white". Only the first letter, so "2 for 1" and names keep
    // their shape.
    //
    // A shortened day is a name: "Mon-Sat" lowered reads "mon-Sat",
    // which is worse than leaving it alone. Only the abbreviations,
    // so "Weekdays" and "Mondays" still lower the way they read.
    if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/.test(value)) return value;

    // Two capitals in a row is an acronym or a name written in caps,
    // and lowering only the first of them is the worst of both:
    // "QA free cookie" became "qA free cookie" in the preview a
    // business reads before publishing (L5). Same for a single capital
    // on its own, like "A" or "I".
    if (/^[A-Z](?![a-z])/.test(value)) return value;

    return value.charAt(0).toLowerCase() + value.slice(1);
}

function endsOn(expiresAt: string | null | undefined) {
    if (!expiresAt) return null;

    const date = new Date(`${expiresAt}T00:00:00`);
    if (Number.isNaN(date.getTime())) return null;

    return date.toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
    });
}

export function offerInOneSentence({
    headline,
    availability,
    terms,
    expiresAt,
}: {
    headline: HeadlineParts;
    availability: AvailabilityParts;
    terms?: string | null;
    expiresAt?: string | null;
}): string {
    const what = offerHeadline(headline);
    if (!what.trim()) return "";

    const parts = [lowerFirst(what)];

    // "Any time" says nothing a sentence needs.
    const when = availabilityLine(availability);
    if (when && when !== "Any time") {
        parts.push(lowerFirst(when.replace(" · ", ", ")));
    }

    const smallPrint = terms?.trim();
    if (smallPrint) parts.push(lowerFirst(smallPrint.replace(/\.$/, "")));

    const until = endsOn(expiresAt);
    if (until) parts.push(`until ${until}`);

    return `${parts.join(", ")}.`;
}

import Link from "next/link";
import { inkOn } from "@/lib/bio-sections";
import { stampCardLine } from "@/lib/stamp-card-state";
import { Button } from "@/components/ui/button";

// The stamp card on a place's page (mockups 142 and 143): a white box
// under a band in the business's colour. The other of the two places
// colour appears.
//
// Its own component rather than a change to components/stamp-card.tsx,
// which eleven other screens draw -- the poster, the sales pack, the
// scan pages, three dashboard forms. That one is the card a customer
// carries; this is the invitation to start one.
//
// No QR here. The code belongs on the card itself, not on a page
// anybody can open.

const PAPER = "#F4F0E6";
const INK = "#151412";
const QUIET = "#4F4A42";
const EMPTY = "#B9B2A2";

export type CardState =
    | { kind: "new"; href: string }
    | { kind: "holding"; stamps: number; href: string }
    | { kind: "ready"; href: string }
    // Closed to new members, seen by somebody who does not hold one.
    // The card is still shown and still says what it is worth: a
    // person who scanned its poster is owed the reason, not a gap
    // where the card was.
    | { kind: "closed" };

export function PlaceStampCardBox({
    accent,
    headline,
    blurb,
    stampsRequired,
    state,
}: {
    accent: string;
    // "Your 10th coffee's free" -- the card's own words.
    headline: string;
    blurb?: string | null;
    stampsRequired: number;
    state: CardState;
}) {
    const ink = inkOn(accent);

    // The band says whose card this is, not how far along it is. The
    // mockup keeps the count in the line under the stamps, where it
    // reads as a sentence instead of a score.
    const band = {
        left: "Stamp card",
        right: state.kind === "new" ? null : "Yours",
    };

    const action =
        state.kind === "closed"
            ? null
            : state.kind === "new"
            ? { label: "Start my card", href: state.href }
            : state.kind === "ready"
                ? { label: "Claim it", href: state.href }
                : { label: "Open my card", href: state.href };

    // Filled to where they have got to, so the box says the same thing
    // as the card in their phone.
    const filled = state.kind === "ready" ? stampsRequired : state.kind === "holding" ? state.stamps : 0;

    // One line under the stamps, in the words somebody would use.
    // "4 more and the next one's on the house" says what is left and
    // what it is for; "6 of 10" alone makes a person do the sums.
    const line =
        state.kind === "closed"
            ? "Not taking new members. The people already collecting keep every stamp they have."
            : state.kind === "new"
                ? (blurb ?? null)
                : stampCardLine(filled, stampsRequired);

    return (
        <section className="flex flex-col overflow-hidden rounded-[22px]">
            <div
                className="flex justify-between gap-2 px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[1.4px]"
                style={{ background: accent, color: ink }}
            >
                <span>{band.left}</span>
                {band.right && <span>{band.right}</span>}
            </div>

            <div className="flex flex-col gap-2.5 bg-white px-5 pb-5 pt-[18px]">
                <span className="font-heading text-[24px] font-extrabold leading-none tracking-[-0.6px] text-[#151412]">
                    {headline}
                </span>

                {/* The row carries the count itself rather than being
                    hidden, so somebody listening to the page hears how
                    far along they are at the point they would see it. */}
                <span
                    role="img"
                    aria-label={`${filled} of ${stampsRequired} stamps`}
                    className="grid max-w-[340px] gap-[5px]"
                    style={{ gridTemplateColumns: `repeat(${stampsRequired}, minmax(0, 1fr))` }}
                >
                    {Array.from({ length: stampsRequired }, (_, index) => (
                        <span
                            key={index}
                            className="box-border block aspect-square rounded-full border-[1.5px]"
                            style={
                                index < filled
                                    ? { background: accent, borderColor: INK }
                                    : { borderColor: EMPTY }
                            }
                        />
                    ))}
                </span>

                {line && (
                    <span className="text-[14px] leading-[1.45]" style={{ color: QUIET }}>
                        {line}
                    </span>
                )}

                {action && (
                    <Button
                        render={<Link href={action.href} />}
                        nativeButton={false}
                        variant="ink"
                        block
                        className="mt-1"
                        style={{ background: INK, color: PAPER }}
                    >
                        {action.label}
                    </Button>
                )}
            </div>
        </section>
    );
}

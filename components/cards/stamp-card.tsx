import type { ReactNode } from "react";

import {
    held,
    CARD_BODY_PADDING,
    cardColourOf,
} from "@/lib/card-design";

import { SmallRow, SmallStamps, SmallStub, SmallWords } from "./small-row";
import { Stamps } from "./stamps";
import {
    Band,
    Body,
    CardFacts,
    CardLinks,
    CardShell,
    Headline,
    Line,
    QrBlock,
    type CardPlace,
    type CardSize,
    type CardUse,
} from "./parts";

// A stamp card, in the one design (mockup 214).
//
// The same shape as the offer: the band, then the off-white body with
// the headline. Where the offer tears, this has a row of stamps --
// filled in the place's colour with the place's own icon, empty with
// a ring, and the last empty one says Free.
//
// Nothing here is styled from outside. A page says what the card says
// and passes its buttons in as slots.

export type StampCardState = "new" | "going" | "full" | "closed";

export type StampCardProps = {
    size?: CardSize;
    use?: CardUse;
    // What the card is up to. The band's status label says it; the
    // drawing is the same either way, which is the point of one
    // design.
    state?: StampCardState;
    colour?: string | null;
    place: CardPlace;
    headline: string;
    line?: string | null;
    status?: string;
    // How many are on it, and how many it takes.
    stamps: number;
    required: number;
    // Which of the seven the place picked.
    icon?: string | null;
    // The stamp just added, so it lands instead of appearing between
    // one render and the next.
    landedAt?: number;
    // Spent: a card whose reward has been claimed and which is now a
    // record. It fades and loses its colour so the one still being
    // collected is the one that catches the eye in a list of them.
    muted?: boolean;
    code?: string;
    qr?: ReactNode;
    // Said under the line: a welcome on a new card, or that a stamp
    // has just landed. It is where somebody watching the row is
    // already looking.
    note?: ReactNode;
    terms?: ReactNode;
    // Under the code: what staff will do with it (224).
    qrNote?: ReactNode;
    // "page": the card is the screen, and the QR is drawn at 216px
    // whatever the column does (224).
    qrScale?: "card" | "page";
    // What the card says about itself, under a rule: when it was
    // started, when it was last stamped (224).
    facts?: ReactNode[];
    // Between them: when the card closes, or where the place is.
    middle?: ReactNode;
    viewPage?: ReactNode;
    action?: ReactNode;
};

export function StampCard({
    size = "light",
    use = "picture",
    colour,
    place,
    headline,
    line,
    status,
    stamps,
    required,
    icon,
    landedAt,
    muted = false,
    code,
    qr,
    note,
    terms,
    qrNote,
    qrScale,
    facts,
    middle,
    viewPage,
    action,
}: StampCardProps) {
    const band = cardColourOf(colour);
    const named = use !== "place";
    const full = size === "full";
    const collected = Math.min(stamps, required);

    // A place's own page (230, 232). No tear -- a card is not torn
    // off anything -- and the stamps go in the stub above the button,
    // where there is room for them at 24px.
    if (size === "small") {
        return (
            <SmallRow
                label={`Stamp card: ${headline}, ${collected} of ${required} stamps`}
                spent={muted}
            >
                <SmallWords label={status} headline={headline} line={line} />
                <SmallStub colour={action ? band : null}>
                    <SmallStamps collected={collected} required={required} />
                    {action}
                </SmallStub>
            </SmallRow>
        );
    }

    return (
        <CardShell
            picture={use === "picture"}
            label={`Stamp card: ${headline}, ${collected} of ${required} stamps`}
            style={muted ? { opacity: 0.9, filter: "grayscale(1)" } : undefined}
        >
            <Band colour={band} place={named ? place : undefined} kind="Stamp card" status={status} />

            <Body padding={full ? CARD_BODY_PADDING.toLinks : CARD_BODY_PADDING.toFoot} gap={held(3.57)}>
                <Headline heading={use !== "picture"}>{headline}</Headline>

                {/* The row, and the one thing on the card that counts.
                    A closed card keeps its stamps: it says what
                    happened, it does not pretend it never did. */}
                <Stamps
                    collected={collected}
                    required={required}
                    colour={band}
                    icon={icon}
                    landedAt={landedAt}
                />

                {line && <Line>{line}</Line>}

                {note}

                {full && qr && code && (
                    <div style={{ padding: `${held(2.14)} 0` }}>
                        <QrBlock qr={qr} code={code} note={qrNote} scale={qrScale} />
                    </div>
                )}

                {full && facts && <CardFacts lines={facts} />}

                {full && <CardLinks terms={terms} middle={middle} viewPage={viewPage} />}

                {action}
            </Body>
        </CardShell>
    );
}


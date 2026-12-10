import type { ReactNode } from "react";

import { CARD_BEHIND, CARD_BODY, CARD_INK, CARD_NOTE, CARD_QUIET, CARD_SMALL, CARD_SPENT_BAND } from "@/lib/card-design";

// The small row, shared by the offer and the stamp card (230, 231,
// 232). A place's page is the only screen that draws it.
//
// Words on the left, a stub on the right holding the one thing to
// press. The offer puts a tear between them; the stamp card does not,
// and keeps its stamps in the stub above the button.

export function SmallWords({
    label,
    headline,
    line,
}: {
    label?: string;
    headline: string;
    line?: string | null;
}) {
    return (
        <div
            style={{
                flex: 1,
                minWidth: 0,
                padding: CARD_SMALL.bodyPadding,
                display: "flex",
                flexDirection: "column",
                gap: CARD_SMALL.bodyGap,
            }}
        >
            {label && (
                <span
                    style={{
                        fontSize: CARD_SMALL.label.fontSize,
                        fontWeight: 600,
                        letterSpacing: CARD_SMALL.label.letterSpacing,
                        lineHeight: CARD_SMALL.label.lineHeight,
                        textTransform: "uppercase",
                        color: CARD_QUIET,
                    }}
                >
                    {label}
                </span>
            )}

            <span
                style={{
                    fontFamily: "var(--font-heading)",
                    fontWeight: 800,
                    fontSize: CARD_SMALL.headline.fontSize,
                    lineHeight: CARD_SMALL.headline.lineHeight,
                    letterSpacing: CARD_SMALL.headline.letterSpacing,
                }}
            >
                {headline}
            </span>

            {line && (
                <span
                    style={{
                        fontSize: CARD_SMALL.line.fontSize,
                        lineHeight: CARD_SMALL.line.lineHeight,
                        color: CARD_NOTE,
                    }}
                >
                    {line}
                </span>
            )}
        </div>
    );
}

// Where an offer tears, stood on its end: a strip of the body with the
// dashed line down its right edge and a bite half outside at each end,
// filled with the colour of the page so they read as cut out of it.
export function SmallTear() {
    const bite = {
        position: "absolute",
        left: "100%",
        width: CARD_SMALL.tear.bite,
        height: CARD_SMALL.tear.bite,
        marginLeft: `calc(${CARD_SMALL.tear.bite} / -2)`,
        borderRadius: "50%",
        background: CARD_BEHIND,
    } as const;

    return (
        <div
            aria-hidden="true"
            style={{
                flex: "none",
                width: CARD_SMALL.tear.width,
                position: "relative",
                zIndex: 1,
                background: CARD_BODY,
            }}
        >
            <span style={{ ...bite, top: `calc(${CARD_SMALL.tear.bite} / -2)` }} />
            <span style={{ ...bite, bottom: `calc(${CARD_SMALL.tear.bite} / -2)` }} />

            <span
                style={{
                    position: "absolute",
                    top: CARD_SMALL.tear.inset,
                    bottom: CARD_SMALL.tear.inset,
                    right: "-1px",
                    borderLeft: CARD_SMALL.tear.border,
                    opacity: CARD_SMALL.tear.opacity,
                }}
            />
        </div>
    );
}

// The stub: the place's colour while there is something to press, and
// the spent cream when there is not.
export function SmallStub({ colour, children }: { colour: string | null; children: ReactNode }) {
    return (
        <div
            style={{
                flex: "none",
                background: colour ?? CARD_SPENT_BAND,
                padding: CARD_SMALL.stub.padding,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "stretch",
                gap: CARD_SMALL.stub.gap,
            }}
        >
            {children}
        </div>
    );
}

// What a stub says when there is nothing to press: "None left".
export function SmallSaid({ children }: { children: ReactNode }) {
    return (
        <span
            style={{
                fontSize: CARD_SMALL.said.fontSize,
                fontWeight: 600,
                color: CARD_QUIET,
                padding: CARD_SMALL.said.padding,
                whiteSpace: "nowrap",
            }}
        >
            {children}
        </span>
    );
}

// The stamps, in the stub above the button. Five to a row, and the
// last slot says Free.
export function SmallStamps({ collected, required }: { collected: number; required: number }) {
    const slots = Array.from({ length: required }, (_, at) => at);
    const circle = {
        width: CARD_SMALL.stamp.size,
        height: CARD_SMALL.stamp.size,
        boxSizing: "border-box",
        borderRadius: "50%",
    } as const;

    return (
        <span
            aria-hidden="true"
            style={{
                display: "grid",
                gridTemplateColumns: `repeat(5, ${CARD_SMALL.stamp.size})`,
                gap: CARD_SMALL.stamp.gap,
                justifyContent: "center",
            }}
        >
            {slots.map((at) =>
                at < collected ? (
                    <span key={at} style={{ ...circle, background: CARD_SMALL.stamp.filled }} />
                ) : at === required - 1 ? (
                    <span
                        key={at}
                        style={{
                            ...circle,
                            border: `2px solid ${CARD_SMALL.stamp.freeRing}`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: CARD_SMALL.stamp.freeFontSize,
                            fontWeight: 700,
                            color: CARD_INK,
                        }}
                    >
                        Free
                    </span>
                ) : (
                    <span key={at} style={{ ...circle, border: `2px solid ${CARD_SMALL.stamp.ring}` }} />
                ),
            )}
        </span>
    );
}

// The row itself.
export function SmallRow({
    label,
    spent = false,
    children,
}: {
    label: string;
    spent?: boolean;
    children: ReactNode;
}) {
    return (
        <article
            aria-label={label}
            style={{
                display: "flex",
                borderRadius: CARD_SMALL.radius,
                overflow: "hidden",
                background: CARD_BODY,
                color: CARD_INK,
                ...(spent ? { opacity: CARD_SMALL.spentOpacity } : {}),
            }}
        >
            {children}
        </article>
    );
}

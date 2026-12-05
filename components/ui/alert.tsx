import * as React from "react";

import { cn } from "cn";

// Five kinds of message, and nothing else (docs/restyle/mockups/131).
//
// Every message a person reads is one of these. The component draws
// the icon and the word -- Info, Done, Heads up, Problem, Plan -- so
// no page supplies them and so the meaning never rests on colour
// alone: somebody who cannot tell lime from amber still reads "Heads
// up".
//
// The rules for choosing, in full, are in docs/restyle/DESIGN.md
// under Messages, and in CLAUDE.md. The short version is on `kind`
// below, where the choice actually gets made.
export type AlertKind = "info" | "success" | "warning" | "error" | "plan";

const KINDS: Record<
    AlertKind,
    { label: string; box: string; icon: string; body: string; action: string; path: React.ReactNode }
> = {
    info: {
        label: "Info",
        box: "bg-[#24221F] text-brand-paper border-[#3A3731]",
        icon: "bg-brand-paper text-brand-ink",
        body: "text-[#D9D4C8]",
        action: "[&_[data-slot=alert-action]>*]:bg-brand-paper [&_[data-slot=alert-action]>*]:text-brand-ink",
        path: <path d="M12 11v6M12 7h.01" />,
    },
    success: {
        label: "Done",
        box: "bg-brand-accent text-brand-ink border-brand-accent",
        icon: "bg-brand-ink text-brand-accent",
        body: "text-brand-ink",
        action: "[&_[data-slot=alert-action]>*]:bg-brand-ink [&_[data-slot=alert-action]>*]:text-brand-paper",
        path: <path d="m5 13 4 4L19 7" />,
    },
    warning: {
        label: "Heads up",
        box: "bg-[#FFD23F] text-brand-ink border-[#FFD23F]",
        icon: "bg-brand-ink text-[#FFD23F]",
        body: "text-brand-ink",
        action: "[&_[data-slot=alert-action]>*]:bg-brand-ink [&_[data-slot=alert-action]>*]:text-brand-paper",
        path: <path d="M12 8v5M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />,
    },
    error: {
        label: "Problem",
        box: "bg-[#FF6B4A] text-brand-ink border-[#FF6B4A]",
        icon: "bg-brand-ink text-[#FF6B4A]",
        body: "text-brand-ink",
        action: "[&_[data-slot=alert-action]>*]:bg-brand-ink [&_[data-slot=alert-action]>*]:text-brand-paper",
        path: <path d="M12 8v5M12 17h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />,
    },
    plan: {
        label: "Plan",
        box: "bg-brand-paper text-brand-ink border-brand-paper",
        icon: "bg-brand-ink text-brand-accent",
        body: "text-brand-ink",
        action: "[&_[data-slot=alert-action]>*]:bg-brand-ink [&_[data-slot=alert-action]>*]:text-brand-paper",
        path: <path d="M12 3 4 7v6c0 4.5 3.4 7.7 8 8.5 4.6-.8 8-4 8-8.5V7l-8-4Z" />,
    },
};

function Mark({ kind }: { kind: AlertKind }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "flex size-8 flex-none items-center justify-center rounded-full",
                KINDS[kind].icon,
            )}
        >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {KINDS[kind].path}
            </svg>
        </span>
    );
}

export function Alert({
    kind,
    className,
    onDismiss,
    dismissible = false,
    compact = false,
    mark = true,
    children,
    ...props
}: Omit<React.ComponentProps<"div">, "role"> & {
    /**
     * Which of the five this is. Required, so a new message cannot
     * skip the choice.
     *
     * - `error`   an action failed, input is invalid, or something is
     *             blocked and cannot proceed.
     * - `success` an action just worked. Shown once.
     * - `warning` a state that is off, limited or about to cause
     *             trouble, which the reader can fix.
     * - `plan`    caused by the plan, or fixed by upgrading. Always
     *             with one button to billing or pricing.
     * - `info`    everything else worth saying. If it is not worth
     *             saying, do not say it.
     */
    kind: AlertKind;
    /** Shows a dismiss button. Never put one on an error. */
    onDismiss?: () => void;
    /**
     * Shows the dismiss button without a handler, for a message
     * rendered on the server: it takes the message off the page and
     * nothing needs to know.
     */
    dismissible?: boolean;
    /**
     * The one-line form: a little less padding, and no body. For a
     * message that is finished in its title -- "Stamp added. 6 of
     * 8." -- where a second sentence would only pad it out.
     */
    compact?: boolean;
    /**
     * Drop the icon disc, keeping the word. Mockup 138 draws the
     * blocker panel on the delete page this way, where the message is
     * a heading over a list of things to go and do rather than a line
     * to glance at. The word stays either way, so the meaning still
     * does not rest on colour alone.
     */
    mark?: boolean;
}) {
    const shape = KINDS[kind];

    return (
        <div
            data-slot="alert"
            data-kind={kind}
            // Only a problem interrupts a screen reader. Everything
            // else is read when the reader gets to it.
            role={kind === "error" ? "alert" : "status"}
            className={cn(
                "flex items-start gap-3.5 rounded-[20px] border-2",
                compact ? "px-4 py-3.5" : "px-5 py-[18px]",
                shape.box,
                shape.action,
                className,
            )}
            {...props}
        >
            {mark && <Mark kind={kind} />}

            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-[1.2px]">
                    {shape.label}
                </span>

                {children}
            </div>

            {(onDismiss || dismissible) && (
                <button
                    type="button"
                    aria-label="Dismiss"
                    onClick={onDismiss}
                    {...(!onDismiss && { "data-dismiss": "" })}
                    className="-mr-2 -mt-2 flex size-11 flex-none items-center justify-center text-[22px] leading-none"
                >
                    ×
                </button>
            )}
        </div>
    );
}

export function AlertTitle({ className, ...props }: React.ComponentProps<"strong">) {
    return (
        <strong
            data-slot="alert-title"
            className={cn(
                "font-heading text-[20px] font-extrabold leading-[1.1] tracking-[-0.3px]",
                className,
            )}
            {...props}
        />
    );
}

export function AlertDescription({ className, ...props }: React.ComponentProps<"span">) {
    return (
        <span
            data-slot="alert-description"
            className={cn("text-[15px] leading-[1.5]", className)}
            {...props}
        />
    );
}

// One button, and only one. A message with two things to press is a
// message that has not decided what it is for.
export function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
    // The pill is shaped here and coloured by the box above, from
    // the kind already on it. No context, so this still renders in a
    // server component -- which is most of where it is used.
    return (
        <div
            data-slot="alert-action"
            className={cn(
                // Mockup 191's size="sm", to the pixel: 44px tall, 18px
                // of side padding, Inter 600 at 15px, and an 8px gap so
                // an icon does not sit against the word. The 2px border
                // is the button's too -- without it a bordered action
                // here is a hairline where everywhere else it is two.
                // The colours stay the alert's, from the kind already on
                // the box above.
                "mt-1.5 flex [&>*]:inline-flex [&>*]:min-h-11 [&>*]:items-center [&>*]:gap-2 [&>*]:self-start [&>*]:rounded-full [&>*]:border-2 [&>*]:px-[18px] [&>*]:text-[15px] [&>*]:font-semibold",
                className,
            )}
            {...props}
        />
    );
}

// A message about one field belongs under that field, not in a banner
// at the top of the form. Wire it up with aria-invalid on the input
// and aria-describedby pointing here.
//
// Two kinds, the same two the Alert box means by them. "error" is a
// mistake: the input is invalid or the save is blocked. "warning" is
// something off that they can fix and that stops nothing -- a postcode
// typed in the town field saves perfectly well, it just will not file.
// A warning carries no role="alert", because nothing has failed and
// interrupting a screen reader mid-form would say it had.
//
// The colours are for ink, which is where nearly every form is: the
// marketing site, the business dashboard and the setup flow are all
// dark (app/globals.css). The four cream areas -- the customer
// dashboard, account, notifications and admin -- pass tone="cream",
// because #FF9C85 on cream is 1.9:1 and unreadable. Same component,
// same words, same shape; the surface picks the colour, as it does for
// a Button.
export function AlertFieldError({
    id,
    kind = "error",
    children,
    className,
}: {
    id: string;
    kind?: "error" | "warning";
    children: React.ReactNode;
    className?: string;
}) {
    if (!children) return null;

    const warn = kind === "warning";

    // One red and one amber, whatever they are sitting on. Forms turn
    // up on ink and on cream, and a colour that reads on one usually
    // does not on the other -- the old light-mode red was 1.99:1 on
    // ink, and the ink red is 1.78:1 on cream.
    //
    // 4.02:1 is the arithmetic ceiling for any single colour against
    // both #151412 and #F4F0E6, so #E03131 at 3.97 is as close as one
    // colour gets. That is above the 3:1 a border or a large label
    // needs and below the 4.5:1 small text is meant to have: the
    // trade is deliberate, for one colour everybody can find. Make it
    // two again and it has to be told which surface it is on, which
    // is what went wrong before.
    //
    // No badge in front of the words: the message is already beneath
    // the field it belongs to, and the icon only crowded it.
    return (
        <span
            id={id}
            role={warn ? "status" : "alert"}
            className={cn(
                "block text-[14px] font-semibold",
                warn ? "text-[#A16207]" : "text-[#E03131]",
                className,
            )}
        >
            {children}
        </span>
    );
}

import Link from "next/link";

import { ShopLogo } from "@/components/shop-logo";
import { asksForSomething, markFor, type NotificationMark } from "@/lib/notification-marks";
import { timeAgo } from "@/lib/uk-time";

// One notification, drawn the same in the What's new panel and in the
// full list at /notifications (mockup 229).
//
// The circle says what kind it is, and never by colour alone: a tick,
// the place's own logo, a clock, an exclamation, our own dot.

export type NotificationRow = {
    id: string;
    type: string | null;
    title: string;
    body: string | null;
    href: string | null;
    readAt: string | null;
    createdAt: string;
    // Who it is from, or which place it is for.
    businessName: string | null;
    businessLogoUrl?: string | null;
    businessAccent?: string | null;
};

function Tick() {
    return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
    );
}

function Clock() {
    return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </svg>
    );
}

function Mark({ mark, row }: { mark: NotificationMark; row: NotificationRow }) {
    // A place's row wears the place: its logo, or its initial in its
    // own colour, which is how it is drawn everywhere else.
    if (mark === "place" && row.businessName) {
        return (
            <ShopLogo
                name={row.businessName}
                logoUrl={row.businessLogoUrl ?? null}
                accent={row.businessAccent ?? undefined}
                className="!size-10 !rounded-[50%] !border-2 !border-[#151412] !shadow-none"
            />
        );
    }

    const look =
        mark === "good"
            ? "bg-[#C8F53C] text-[#151412]"
            : mark === "ending"
              ? "bg-[#E8E2D3] text-[#151412]"
              : mark === "needs-you"
                ? "bg-[#FFD23F] font-heading text-[20px] font-extrabold text-[#151412]"
                : "bg-[#151412] font-heading text-[20px] font-extrabold text-[#C8F53C]";

    return (
        <span
            aria-hidden="true"
            className={`flex size-10 flex-none items-center justify-center rounded-[50%] ${look}`}
        >
            {mark === "good" ? <Tick /> : mark === "ending" ? <Clock /> : mark === "needs-you" ? "!" : "."}
        </span>
    );
}

export function NotificationRowItem({
    row,
    onOpen,
    action = "What to do",
    trailing,
}: {
    row: NotificationRow;
    // Marks it read, and lets the panel close itself.
    onOpen?: (row: NotificationRow) => void;
    action?: string;
    // The full list at /notifications keeps a way to delete a row and
    // to mark one read that has nowhere to go. 229 draws neither,
    // because a panel of the latest few is not where anybody tidies
    // up.
    trailing?: React.ReactNode;
}) {
    const mark = markFor(row.type);
    const unread = row.readAt === null;

    const inside = (
        <>
            <Mark mark={mark} row={row} />

            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={`text-[15.5px] leading-[1.3] ${unread ? "font-bold" : "font-semibold"}`}>
                    {row.title}
                </span>

                {row.body && (
                    <span className="text-[14.5px] leading-[1.4] text-[#4F4A42]">{row.body}</span>
                )}

                <span className="mt-0.5 text-[12.5px] text-[#6B665D]">
                    {[row.businessName, timeAgo(row.createdAt)].filter(Boolean).join(" · ")}
                </span>

                {/* The only kind that asks for anything (229). */}
                {asksForSomething(mark) && row.href && (
                    <span className="mt-1.5 inline-flex min-h-9 items-center self-start rounded-full bg-[#151412] px-3.5 text-[14px] font-semibold text-[#F4F0E6]">
                        {action}
                    </span>
                )}
            </span>

            {unread ? (
                <span
                    aria-label="Not read yet"
                    className="mt-1.5 size-2.5 flex-none rounded-[50%] bg-[#151412]"
                />
            ) : (
                <span aria-hidden="true" className="w-2.5 flex-none" />
            )}
        </>
    );

    const look = `flex items-start gap-3 rounded-2xl p-3 text-[#151412] no-underline ${
        unread ? "bg-white" : "bg-transparent"
    }`;

    return (
        <li data-slot="notification" className={trailing ? "flex items-start gap-1" : undefined}>
            {row.href ? (
                <Link href={row.href} className={`${look} ${trailing ? "min-w-0 flex-1" : ""}`} onClick={() => onOpen?.(row)}>
                    {inside}
                </Link>
            ) : (
                <div className={`${look} ${trailing ? "min-w-0 flex-1" : ""}`}>{inside}</div>
            )}

            {trailing && <span className="flex shrink-0 items-center gap-1 pt-3">{trailing}</span>}
        </li>
    );
}

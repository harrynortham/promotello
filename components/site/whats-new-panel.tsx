"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";

import { NotificationRowItem, type NotificationRow } from "@/components/site/notification-row";
import { NOTIFICATIONS_CHANGED } from "@/components/site/use-unread-notifications";
import { useMyShops } from "@/components/site/use-my-shops";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    markAllNotificationsRead,
    markNotificationRead,
    recentNotifications,
} from "@/app/notifications/actions";
import type { PanelRow } from "@/app/notifications/panel-rows";

// What's new, as a panel rather than a page (mockup 229).
//
// It opens where somebody already is: a customer reading an offer
// does not get sent to another area to find out their card is full.
// Desktop is a 400px popover under the avatar with the page dimmed;
// a phone is a sheet from the bottom.
//
// The menu row keeps its href. Without JavaScript the row is still a
// link to /notifications, which is the full list and is where emails
// point.

function Close() {
    return (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <path d="M6 6l12 12M18 6L6 18" />
        </svg>
    );
}

function Settings() {
    return (
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
        </svg>
    );
}

function Quiet({ children }: { children: React.ReactNode }) {
    return (
        <li className="px-3 pb-1 pt-2.5 text-[12px] font-semibold uppercase tracking-[1.1px] text-[#6B665D]">
            {children}
        </li>
    );
}

// Mounted only while it is open, so it starts with no rows and asks
// for them once. Keeping it mounted and clearing the rows on the way
// in would be setting state inside an effect, which React asks us not
// to do and which shows as a flash of the old list.
export function WhatsNewPanel({
    onClose,
    returnFocus,
}: {
    onClose: () => void;
    // The avatar this was opened from. It cannot be found by looking
    // at what had focus: the panel opens from a row inside the menu,
    // and that row is gone by the time the panel is on screen.
    returnFocus?: () => HTMLElement | null;
}) {
    const router = useRouter();
    const panel = useRef<HTMLElement | null>(null);
    const [rows, setRows] = useState<PanelRow[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [only, setOnly] = useState<string | null>(null);
    // Bumped by "Try again", which is how the effect is asked again.
    const [attempt, setAttempt] = useState(0);
    // Where the dark starts. 229 draws it under the customer header,
    // which stays lit because the panel hangs from the avatar in it.
    // The business dashboard has no such bar, and the 76px that
    // assumed one was a strip of undimmed page across the top.
    //
    // Measured rather than passed in: every menu that opens this sits
    // in a different chrome, and the one thing they agree on is what
    // is actually at the top of the page. Measured once as this
    // mounts, which is when it opens.
    const [dimBelow] = useState(() => {
        const header = document.querySelector("header");

        if (!header) return 0;

        const how = getComputedStyle(header);

        if (how.position !== "sticky" && how.position !== "fixed") return 0;

        const { top, bottom } = header.getBoundingClientRect();

        return top <= 0 && bottom > 0 ? bottom : 0;
    });
    // How far a thumb has pulled the sheet down.
    const [pulled, setPulled] = useState(0);
    const from = useRef<number | null>(null);

    // The chips, and who sees them: somebody who runs a place (229).
    const { shops } = useMyShops();

    // Opening clears the dot on the avatar but marks nothing read
    // (229), so this only asks for the rows.
    useEffect(() => {
        let listening = true;

        recentNotifications()
            .then((found) => listening && setRows(found))
            .catch(() => listening && setFailed(true));

        return () => {
            listening = false;
        };
    }, [attempt]);

    const load = useCallback(() => {
        setFailed(false);
        setRows(null);
        setAttempt((n) => n + 1);
    }, []);

    // Escape, and the focus the panel borrows while it is open.
    useEffect(() => {

        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                onClose();
                return;
            }

            if (event.key !== "Tab" || !panel.current) return;

            // Trapped: tabbing past either end comes back round
            // rather than walking the page behind the dim.
            const inside = panel.current.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
            );

            if (inside.length === 0) return;

            const first = inside[0];
            const last = inside[inside.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", onKey, true);
        panel.current?.querySelector<HTMLElement>("button, a")?.focus();

        return () => {
            document.removeEventListener("keydown", onKey, true);
            // Back to the avatar they pressed.
            returnFocus?.()?.focus();
        };
    }, [onClose, returnFocus]);

    const shown = (rows ?? []).filter((row) =>
        only === null ? true : only === "me" ? row.businessId === null : row.businessId === only,
    );

    const unread = shown.filter((row) => row.readAt === null);
    const earlier = shown.filter((row) => row.readAt !== null);
    const listed = rows !== null && !failed;

    function tellTheRest() {
        router.refresh();
        window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    }

    async function openRow(row: NotificationRow) {
        setRows((current) =>
            (current ?? []).map((one) =>
                one.id === row.id ? { ...one, readAt: one.readAt ?? new Date().toISOString() } : one,
            ),
        );
        onClose();
        await markNotificationRead(row.id);
        tellTheRest();
    }

    async function markEverything() {
        const stamp = new Date().toISOString();

        setRows((current) => (current ?? []).map((one) => ({ ...one, readAt: one.readAt ?? stamp })));
        await markAllNotificationsRead();
        tellTheRest();
    }

    // Into the body, not where the menu sits. The panel is opened
    // from inside the header, and a header with its own z-index is a
    // stacking context: the sheet came out underneath the phone's tab
    // bar, which is lower down the page and lower in z, because z-50
    // inside z-30 is still z-30.
    return createPortal(
        <>
            {/* The page behind, dimmed and out of reach. Not a
                button: it is the dark, and a screen reader that met a
                full-screen "Close what's new" button before the
                dialog would be told about something nobody drew.
                aria-modal already hides the page behind it, and the X,
                Escape and a swipe down are the ways out that are
                announced. */}
            <div
                aria-hidden="true"
                onClick={onClose}
                style={{ top: dimBelow }}
                className="fixed inset-x-0 bottom-0 z-40 bg-[#151412]/25"
            />

            <section
                ref={panel}
                // A sheet closes by being pushed down, which is what a
                // thumb reaches for before it finds the X. It follows
                // the finger and goes back up if the pull was short.
                onTouchStart={(event) => {
                    from.current = event.touches[0].clientY;
                }}
                onTouchMove={(event) => {
                    if (from.current === null) return;

                    setPulled(Math.max(0, event.touches[0].clientY - from.current));
                }}
                onTouchEnd={() => {
                    from.current = null;

                    if (pulled > 90) onClose();
                    else setPulled(0);
                }}
                style={pulled > 0 ? { transform: `translateY(${pulled}px)` } : undefined}
                role="dialog"
                aria-modal="true"
                aria-label="What's new"
                // A sheet from the bottom of a phone, a popover under
                // the avatar on a desktop (229).
                className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[26px] border-2 border-b-0 border-[#151412] bg-[#FBF8F1] p-2 text-[#151412] lg:inset-x-auto lg:bottom-auto lg:right-6 lg:top-[84px] lg:max-h-[80vh] lg:w-[400px] lg:rounded-[22px] lg:border-b-2"
            >
                {/* The handle a thumb pulls down on. */}
                <span
                    aria-hidden="true"
                    className="mx-auto mb-1 h-1 w-10 flex-none rounded-full bg-[#CFC8B8] lg:hidden"
                />

                <div className="flex flex-none items-center gap-2 py-1.5 pl-3 pr-1">
                    <h2 className="m-0 flex-1 font-heading text-[22px] font-extrabold tracking-[-0.4px]">
                        What&rsquo;s new
                    </h2>

                    {/* Nothing to mark, nothing to offer -- and not
                        while the list is loading or has failed. */}
                    {listed && unread.length > 0 && (
                        <button
                            type="button"
                            onClick={markEverything}
                            className="min-h-11 px-2.5 text-[14px] font-semibold underline underline-offset-[3px]"
                        >
                            Mark all read
                        </button>
                    )}

                    <button
                        type="button"
                        aria-label="Close"
                        onClick={onClose}
                        className="flex size-11 flex-none items-center justify-center rounded-[50%]"
                    >
                        <Close />
                    </button>
                </div>

                {/* Only for somebody who runs a place (229). */}
                {shops.length > 0 && (
                    <div role="group" aria-label="Show" className="flex flex-none gap-1.5 overflow-x-auto px-3 pb-2 pt-0.5">
                        {[
                            { id: null, label: "Everything" },
                            ...shops.map((shop) => ({ id: shop.id, label: shop.name })),
                            { id: "me", label: "Just me" },
                        ].map((chip) => (
                            <button
                                key={chip.id ?? "all"}
                                type="button"
                                aria-pressed={only === chip.id}
                                onClick={() => setOnly(chip.id)}
                                className={`inline-flex min-h-9 flex-none items-center whitespace-nowrap rounded-full border-2 border-[#151412] px-3.5 text-[14px] font-semibold ${
                                    only === chip.id ? "bg-[#151412] text-[#F4F0E6]" : "text-[#151412]"
                                }`}
                            >
                                {chip.label}
                            </button>
                        ))}
                    </div>
                )}

                {failed && (
                    <div className="mx-3 mb-3">
                        <Alert kind="error">
                            <AlertDescription>
                                <b>That didn&rsquo;t load.</b> Check your connection and try again.
                            </AlertDescription>

                            <Button variant="outline" size="sm" className="mt-2 w-fit" onClick={load}>
                                Try again
                            </Button>
                        </Alert>
                    </div>
                )}

                {rows === null && !failed && (
                    <div role="status" aria-label="Loading what's new" className="flex flex-col gap-1.5 px-3 pb-3">
                        {[1, 2, 3].map((one) => (
                            <Skeleton key={one} className="h-[72px] rounded-2xl" />
                        ))}
                    </div>
                )}

                {listed && shown.length === 0 && (
                    <div className="flex flex-col items-center gap-2 px-4 pb-[22px] pt-7 text-center">
                        <span
                            aria-hidden="true"
                            className="flex size-[52px] items-center justify-center rounded-[50%] bg-[#E8E2D3]"
                        >
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                                <path d="M13.7 21a2 2 0 0 1-3.4 0" />
                            </svg>
                        </span>

                        <span className="font-heading text-[18px] font-extrabold">
                            You&rsquo;re all caught up
                        </span>

                        <span className="text-[14.5px] leading-[1.4] text-[#4F4A42]">
                            Nothing new. We&rsquo;ll put it here when there is.
                        </span>
                    </div>
                )}

                {listed && shown.length > 0 && (
                    <ul className="m-0 flex list-none flex-col gap-0.5 overflow-y-auto p-0">
                        {unread.length > 0 && <Quiet>New</Quiet>}

                        {unread.map((row) => (
                            <NotificationRowItem key={row.id} row={row} onOpen={openRow} />
                        ))}

                        {earlier.length > 0 && <Quiet>Earlier</Quiet>}

                        {earlier.map((row) => (
                            <NotificationRowItem key={row.id} row={row} onOpen={openRow} />
                        ))}
                    </ul>
                )}

                <div className="mx-3 mt-1.5 flex flex-none justify-between gap-2 border-t border-[#CFC8B8] pt-1">
                    <Link
                        href="/notifications"
                        onClick={onClose}
                        className="inline-flex min-h-11 items-center text-[14px] font-semibold underline underline-offset-[3px]"
                    >
                        See everything
                    </Link>

                    {/* The mockup points at /account/notifications,
                        which redirects: the settings are at
                        /account/emails, and they are about email. */}
                    <Link
                        href="/account/emails"
                        onClick={onClose}
                        className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold no-underline"
                    >
                        <Settings />
                        What you hear about
                    </Link>
                </div>
            </section>
        </>,
        document.body,
    );
}

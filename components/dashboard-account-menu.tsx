"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
    FiBell,
    FiAward,
    FiLogOut,
    FiRepeat,
    FiSettings,
    FiShield,
} from "react-icons/fi";

import { useCurrentUser } from "@/components/site/use-current-user";
import { useUnreadNotifications } from "@/components/site/use-unread-notifications";
import { WhatsNewPanel } from "@/components/site/whats-new-panel";
import { useIsPlatformAdmin, useSignOut } from "@/components/site/user-menu";

// The account menu inside the dashboard
// (docs/restyle/mockups/84, 86).
//
// The same links as the site header's menu, minus "Business
// dashboard": you are in it. "Switch place" is only there for somebody
// who has more than one, and goes to the chooser rather than nesting
// nineteen shops in a dropdown.
//
// It opens upwards on a desktop, because the button is at the foot of
// the rail, and as a sheet on a phone.

type Props = {
    shopCount: number;
    role: string;
    // A phone opens the same menu from the top bar, as a sheet.
    variant?: "rail" | "sheet";
};

function MenuLinks({
    shopCount,
    isAdmin,
    unread,
    onNavigate,
    onOpenPanel,
}: {
    shopCount: number;
    isAdmin: boolean;
    unread: number;
    onNavigate: () => void;
    // What's new opens over the dashboard rather than sending an
    // owner to the customer area to read it (mockup 229).
    onOpenPanel: () => void;
}) {
    const item =
        "flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-semibold text-brand-ink hover:bg-brand-ink/[0.06]";

    const { signOut, isSigningOut } = useSignOut("/login");

    return (
        <ul role="menu" aria-label="Your account" className="flex flex-col">
            {shopCount > 1 && (
                <li>
                    <Link href="/business/dashboard" role="menuitem" className={item} onClick={onNavigate}>
                        <FiRepeat aria-hidden="true" className="size-5" />
                        <span className="flex-1">Switch place</span>
                        <span className="text-[13px] font-normal text-[#4F4A42]">
                            {shopCount} places
                        </span>
                    </Link>
                </li>
            )}

            <li>
                {/* Their own side of Promotello. Named for what is
                    on it rather than as an "area", and named the same
                    as the row that opens it from the marketing header
                    (lib/account-menu.ts) -- one destination, one
                    wording, which is the rule in docs/VOICE.md. */}
                <Link href="/dashboard" role="menuitem" className={item} onClick={onNavigate}>
                    <FiAward aria-hidden="true" className="size-5" />
                    My stamp cards and offers
                </Link>
            </li>

            <li>
                <Link
                    href="/notifications"
                    role="menuitem"
                    className={item}
                    // The href stays, so without JavaScript this is
                    // still a link to the full list.
                    onClick={(event) => {
                        event.preventDefault();
                        onNavigate();
                        onOpenPanel();
                    }}
                >
                    <FiBell aria-hidden="true" className="size-5" />
                    <span className="flex-1">What&rsquo;s new</span>
                    {unread > 0 && (
                        <span className="rounded-full bg-brand-ink px-2 py-0.5 text-xs font-semibold text-brand-paper">
                            {unread}
                        </span>
                    )}
                </Link>
            </li>

            <li>
                <Link href="/account" role="menuitem" className={item} onClick={onNavigate}>
                    <FiSettings aria-hidden="true" className="size-5" />
                    Account settings
                </Link>
            </li>

            {/* /admin enforces its own access; this only offers the
                door, and losing it in a move like this is easy. */}
            {isAdmin && (
                <li>
                    <Link href="/admin" role="menuitem" className={item} onClick={onNavigate}>
                        <FiShield aria-hidden="true" className="size-5" />
                        Platform admin
                    </Link>
                </li>
            )}

            <li className="mt-1 border-t border-brand-ink/10 pt-1">
                <button
                    type="button"
                    role="menuitem"
                    disabled={isSigningOut}
                    onClick={signOut}
                    className={`${item} w-full`}
                >
                    <FiLogOut aria-hidden="true" className="size-5" />
                    {isSigningOut ? "Signing out…" : "Sign out"}
                </button>
            </li>
        </ul>
    );
}

export function DashboardAccountMenu({ shopCount, role, variant = "rail" }: Props) {
    const { user } = useCurrentUser();
    const isAdmin = useIsPlatformAdmin();
    const unread = useUnreadNotifications();
    const [open, setOpen] = useState(false);
    const [whatsNew, setWhatsNew] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLDivElement>(null);

    // Escape closes and the focus goes back where it came from, and a
    // tap outside closes without moving it.
    useEffect(() => {
        if (!open) return;

        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpen(false);
                trigger.current?.focus();
            }
        }

        function onPointer(event: PointerEvent) {
            const target = event.target as Node;
            if (!panel.current?.contains(target) && !trigger.current?.contains(target)) {
                setOpen(false);
            }
        }

        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPointer);

        // Into the menu, so a keyboard lands on the first item rather
        // than carrying on past the button.
        panel.current?.querySelector<HTMLElement>("a, button")?.focus();

        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointer);
        };
    }, [open]);

    if (!user) return null;

    const close = () => setOpen(false);

    return (
        <div className={variant === "rail" ? "relative mt-2.5" : "relative"}>
            <button
                ref={trigger}
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                // The same sentence the customer side says
                // (components/site/user-menu.tsx). A business is told
                // here when an offer is approved or declined, and until
                // now the only sign of it was inside the menu -- so
                // somebody who never opened the menu was never told.
                aria-label={
                    unread > 0
                        ? `Open account menu for ${user.displayName}, ${unread} unread ${unread === 1 ? "notification" : "notifications"}`
                        : `Open account menu for ${user.displayName}`
                }
                onClick={() => setOpen((was) => !was)}
                className={
                    variant === "rail"
                        ? "flex min-h-14 w-full items-center gap-2.5 rounded-2xl bg-brand-ink px-3 text-left"
                        : "relative flex size-[52px] shrink-0 items-center justify-center rounded-full border-2 border-brand-accent bg-transparent p-0 hover:bg-brand-paper/10"
                }
            >
                {variant === "rail" ? (
                    <>
                        {/* The dot says there is something and the menu
                            says how many. Nothing is drawn until the
                            count arrives, so it never appears and then
                            goes. The ring is the rail's own ink, so it
                            reads against the initials tile. */}
                        <span className="relative flex shrink-0 items-center justify-center rounded-full border-2 border-brand-accent p-[3px]">
                            <span
                                aria-hidden="true"
                                className="flex size-[38px] items-center justify-center rounded-full bg-brand-paper font-heading text-[15px] font-extrabold text-brand-ink"
                            >
                                {user.initials}
                            </span>

                            {unread > 0 && (
                                <span
                                    aria-hidden="true"
                                    data-slot="unread-dot"
                                    className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-brand-accent ring-2 ring-brand-ink"
                                />
                            )}
                        </span>

                        <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-[15px] font-semibold">
                                {user.displayName}
                            </span>
                            <span className="text-xs capitalize text-[#A8A39A]">{role}</span>
                        </span>

                        <span aria-hidden="true" className="text-xs text-[#A8A39A]">
                            {open ? "▼" : "▲"}
                        </span>
                    </>
                ) : (
                    <>
                        <span
                            aria-hidden="true"
                            className="flex size-[42px] items-center justify-center rounded-full bg-brand-paper font-heading text-sm font-extrabold text-brand-ink"
                        >
                            {user.initials}
                        </span>

                        {unread > 0 && (
                            <span
                                aria-hidden="true"
                                data-slot="unread-dot"
                                className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-brand-accent ring-2 ring-brand-ink"
                            />
                        )}
                    </>
                )}
            </button>

            {open &&
                (variant === "rail" ? (
                    <div
                        ref={panel}
                        className="absolute bottom-[68px] left-0 z-20 w-[300px] rounded-[20px] bg-brand-paper p-3 text-brand-ink shadow-2xl"
                    >
                        <div className="flex items-center gap-3 px-2 pb-3 pt-1.5">
                            <span
                                aria-hidden="true"
                                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-ink font-heading text-[17px] font-extrabold text-brand-paper"
                            >
                                {user.initials}
                            </span>

                            <span className="flex min-w-0 flex-col">
                                <span className="font-heading text-lg font-extrabold leading-tight">
                                    {user.displayName}
                                </span>
                                <span className="text-[13px] break-words text-[#4F4A42]">
                                    {user.email}
                                </span>
                            </span>
                        </div>

                        <MenuLinks
                            shopCount={shopCount}
                            isAdmin={isAdmin}
                            unread={unread}
                            onNavigate={close}
                            onOpenPanel={() => setWhatsNew(true)}
                        />
                    </div>
                ) : (
                    <>
                        <div
                            aria-hidden="true"
                            className="fixed inset-0 z-40 bg-brand-ink/60"
                            onClick={close}
                        />

                        <div
                            ref={panel}
                            role="dialog"
                            aria-label="Your account"
                            className="fixed inset-x-0 bottom-0 z-50 rounded-t-[24px] bg-brand-paper p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-brand-ink"
                        >
                            <div className="flex items-center gap-3 px-2 pb-3">
                                <span
                                    aria-hidden="true"
                                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-ink font-heading text-[17px] font-extrabold text-brand-paper"
                                >
                                    {user.initials}
                                </span>

                                <span className="flex min-w-0 flex-col">
                                    <span className="font-heading text-lg font-extrabold leading-tight">
                                        {user.displayName}
                                    </span>
                                    <span className="text-[13px] break-words text-[#4F4A42]">
                                        {user.email}
                                    </span>
                                </span>
                            </div>

                            <MenuLinks
                                shopCount={shopCount}
                                isAdmin={isAdmin}
                                unread={unread}
                                onNavigate={close}
                                onOpenPanel={() => setWhatsNew(true)}
                            />
                        </div>
                    </>
                ))}

            {whatsNew && (
                <WhatsNewPanel
                    onClose={() => setWhatsNew(false)}
                    returnFocus={() => trigger.current}
                />
            )}
        </div>
    );
}

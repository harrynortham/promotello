"use client";

import Image from "next/image";

import { WORDMARK_ON_INK } from "@/lib/brand";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { FiArrowUpRight, FiX } from "react-icons/fi";

import type { UserProfile } from "@/lib/user-profile";
import { cn } from "@/lib/utils";

import type { HeaderLink } from "./site-header";

// The marketing menu on a phone
// (docs/restyle/mockups/117 and 122): the whole screen in ink, not a
// panel sliding in from the side. Three links the size of a headline
// with a lime dot on the one you are reading, four smaller ones under
// them, and at the bottom the thing the site is asking for.
//
// Its own component rather than a branch inside SiteHeader, because
// the customer, business and admin headers keep the sheet they have
// and nothing here should reach them.

// Demo, FAQ, Help, Contact. Each of these pages exists; a link to one
// that did not would be worse than a shorter list.
const smallLinks = [
    { label: "See a demo page", href: "/demo" },
    { label: "FAQ", href: "/faq" },
    { label: "Help", href: "/help" },
    { label: "Contact", href: "/contact" },
];

const BIG =
    "flex min-h-[72px] items-center justify-between gap-3 border-t border-[#3A3731] text-brand-paper";
const PRIMARY =
    "flex min-h-[60px] items-center justify-center rounded-full bg-brand-accent font-heading text-xl font-extrabold text-brand-ink";
const SECONDARY =
    "flex min-h-14 items-center justify-center rounded-full border-2 border-brand-paper text-[17px] font-semibold text-brand-paper";

export function MarketingMenu({
    open,
    onClose,
    links,
    user,
    isLoading,
    dashboard,
    myPage,
    shopName,
    signInHref,
    startHref,
    startLabel,
    onSignOut,
}: {
    open: boolean;
    onClose: () => void;
    links: HeaderLink[];
    user: UserProfile | null;
    isLoading: boolean;
    dashboard: { label: string; href: string } | null;
    myPage: string | null;
    shopName: string | null;
    signInHref: string;
    startHref: string;
    startLabel: string;
    onSignOut: () => void;
}) {
    const pathname = usePathname();
    const panel = useRef<HTMLDivElement>(null);
    const firstLink = useRef<HTMLAnchorElement>(null);

    // Rendered into the body rather than where it sits in the markup.
    // The header has backdrop-blur, and a backdrop filter makes its
    // element the containing block for anything position: fixed inside
    // it -- so a full-screen menu is trapped in the header's own box,
    // which is exactly what it did.
    //
    // No mounted flag: this only opens from a press, so it is never
    // rendered on the server and document is always there by the time
    // it is.

    // A dialog: the page behind it does not scroll, Escape closes it,
    // and the focus stays inside until it does.
    useEffect(() => {
        if (!open) return;

        const { body } = document;
        const scrollWas = body.style.overflow;
        body.style.overflow = "hidden";

        firstLink.current?.focus();

        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") {
                onClose();
                return;
            }

            if (event.key !== "Tab" || !panel.current) return;

            const focusable = panel.current.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled])',
            );
            if (focusable.length === 0) return;

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener("keydown", onKey);

        return () => {
            document.removeEventListener("keydown", onKey);
            body.style.overflow = scrollWas;
        };
    }, [open, onClose]);

    if (!open || typeof document === "undefined") return null;

    const onThisPage = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

    return createPortal((
        <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            // Room for the phone's own bar at the bottom, so the
            // buttons are never under it.
            className="fixed inset-0 z-50 flex flex-col gap-6 overflow-y-auto bg-brand-ink px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5 text-brand-paper motion-safe:animate-in motion-safe:fade-in lg:hidden"
        >
            <div className="flex items-center justify-between">
                <Image
                    src={WORDMARK_ON_INK}
                    alt="Promotello"
                    width={140}
                    height={37}
                    className="h-auto w-32"
                />

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close menu"
                    className="flex size-12 items-center justify-center rounded-full border-2 border-brand-paper/25"
                >
                    <FiX aria-hidden="true" className="size-5 stroke-[3]" />
                </button>
            </div>

            <nav aria-label="Main">
                <ul className="m-0 list-none p-0">
                    {links.map((link, index) => (
                        <li key={link.href}>
                            <Link
                                ref={index === 0 ? firstLink : undefined}
                                href={link.href}
                                onClick={onClose}
                                aria-current={onThisPage(link.href) ? "page" : undefined}
                                className={BIG}
                            >
                                <span className="flex items-center gap-3 font-heading text-[38px] font-extrabold leading-none tracking-[-1.2px]">
                                    {link.label}
                                    {onThisPage(link.href) && (
                                        <span
                                            aria-hidden="true"
                                            className="size-3 rounded-full bg-brand-accent"
                                        />
                                    )}
                                </span>
                                <FiArrowUpRight aria-hidden="true" className="size-[26px] shrink-0 text-[#A8A39A]" />
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>

            <nav aria-label="More">
                <ul className="m-0 flex list-none flex-col p-0">
                    {smallLinks.map((link) => (
                        <li key={link.href}>
                            <Link
                                href={link.href}
                                onClick={onClose}
                                aria-current={onThisPage(link.href) ? "page" : undefined}
                                className="flex min-h-11 items-center text-base font-medium text-[#D9D4C8]"
                            >
                                {link.label}
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>

            <div className="mt-auto flex flex-col gap-3.5">
                {isLoading ? (
                    // Hold the space rather than offer the wrong thing
                    // to somebody who is signed in.
                    <div aria-hidden="true" className="h-[60px] animate-pulse rounded-full bg-brand-paper/10" />
                ) : user ? (
                    <>
                        <div className="flex items-center gap-3">
                            <span
                                aria-hidden="true"
                                className="flex size-[46px] shrink-0 items-center justify-center rounded-full bg-brand-paper font-heading text-lg font-extrabold text-brand-ink"
                            >
                                {user.initials}
                            </span>

                            <span className="flex min-w-0 flex-1 flex-col">
                                <span className="font-heading text-lg font-extrabold leading-tight">
                                    {user.displayName}
                                </span>
                                {shopName && (
                                    <span className="truncate text-[13px] text-[#A8A39A]">
                                        {shopName}
                                    </span>
                                )}
                            </span>

                            <button
                                type="button"
                                onClick={onSignOut}
                                className="inline-flex min-h-11 items-center text-[15px] font-semibold text-[#D9D4C8]"
                            >
                                Sign out
                            </button>
                        </div>

                        {dashboard && (
                            <Link href={dashboard.href} onClick={onClose} className={PRIMARY}>
                                {dashboard.label}
                            </Link>
                        )}

                        {myPage && (
                            <Link href={myPage} onClick={onClose} className={SECONDARY}>
                                View my page
                            </Link>
                        )}
                    </>
                ) : (
                    <>
                        <span
                            className={cn(
                                "self-start rounded-lg bg-brand-accent px-3 py-1.5 font-heading text-sm font-extrabold uppercase tracking-[0.5px] text-brand-ink",
                                "-rotate-3",
                            )}
                        >
                            Free to start
                        </span>

                        <Link href={startHref} onClick={onClose} className={PRIMARY}>
                            {startLabel}
                        </Link>

                        <Link href={signInHref} onClick={onClose} className={SECONDARY}>
                            Sign in
                        </Link>
                    </>
                )}
            </div>
        </div>
    ), document.body);
}

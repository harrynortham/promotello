"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FiMenu, FiX } from "react-icons/fi";

import { cn } from "@/lib/utils";

// The admin's own shell: a dark sidebar beside the page on a desktop,
// a slim bar with a full-screen menu on a phone.
//
// It replaces a row of pills that scrolled sideways, which hid half
// the admin behind a swipe and gave no room for the counts. Fourteen
// screens want grouping more than they want to be in one line.
//
// The groups are what the work is, not what the tables are called:
// what you sell, what you check, what you run, what you set up.

export type AdminCounts = {
    today: number;
    sales: number;
    review: number;
    feedback: number;
    billing: number;
    // Names businesses have typed that nobody has placed yet
    // (docs/UK-WIDE-SORTING.md). The same read as the page and the
    // line on Today, so the three cannot disagree.
    toSort: number;
};

type Item = { label: string; href: string; count?: keyof AdminCounts };

export const ADMIN_GROUPS: { label: string | null; items: Item[] }[] = [
    { label: null, items: [{ label: "Today", href: "/admin", count: "today" }] },
    {
        label: "Sell",
        items: [
            { label: "Pipeline", href: "/admin/sales", count: "sales" },
            { label: "Outbox", href: "/admin/sales/outbox" },
            { label: "Demo business", href: "/admin/demo" },
        ],
    },
    {
        label: "Check",
        items: [
            { label: "To read", href: "/admin/review", count: "review" },
            { label: "Feedback", href: "/admin/feedback", count: "feedback" },
        ],
    },
    {
        label: "Run",
        items: [
            { label: "Businesses", href: "/admin/businesses" },
            { label: "Offers", href: "/admin/offers" },
            { label: "Numbers", href: "/admin/numbers" },
            { label: "Billing", href: "/admin/billing", count: "billing" },
        ],
    },
    {
        label: "Set up",
        items: [
            { label: "Categories", href: "/admin/categories" },
            { label: "Towns and cities", href: "/admin/cities", count: "toSort" },
            { label: "Audit log", href: "/admin/audit-logs" },
        ],
    },
];

function here(pathname: string, href: string) {
    // /admin would otherwise light up on every screen under it.
    return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

function Wordmark({ className = "" }: { className?: string }) {
    return (
        <span className={cn("flex items-baseline gap-2", className)}>
            <span className="font-heading text-[22px] font-extrabold tracking-[-0.5px] text-brand-paper">
                promotello<span className="text-brand-accent">.</span>
            </span>

            <span className="text-[11px] font-semibold uppercase tracking-[1.4px] text-[#A8A39A]">
                Admin
            </span>
        </span>
    );
}

function Count({ value }: { value: number }) {
    // Lime where something is waiting, and nothing at all where it is
    // not: a row of zeroes reads as work and is not.
    if (value <= 0) return null;

    return (
        <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-brand-accent px-1.5 text-[12px] font-extrabold text-brand-on-accent">
            {value > 99 ? "99+" : value}
        </span>
    );
}

function Groups({
    counts,
    pathname,
    onNavigate,
    tall = false,
}: {
    counts: AdminCounts;
    pathname: string;
    onNavigate?: () => void;
    tall?: boolean;
}) {
    return (
        <>
            {ADMIN_GROUPS.map((group, index) => (
                <div key={group.label ?? "top"} className={index === 0 ? "" : "mt-5"}>
                    {group.label && (
                        <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[1.4px] text-[#A8A39A]">
                            {group.label}
                        </p>
                    )}

                    <ul className="flex list-none flex-col gap-0.5 p-0">
                        {group.items.map((item) => {
                            const on = here(pathname, item.href);

                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        aria-current={on ? "page" : undefined}
                                        onClick={onNavigate}
                                        className={cn(
                                            "flex items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors",
                                            tall ? "min-h-12" : "min-h-10",
                                            on
                                                ? "bg-brand-paper text-brand-ink"
                                                : "text-brand-paper hover:bg-brand-paper/10",
                                        )}
                                    >
                                        <span className="min-w-0 truncate">{item.label}</span>
                                        <Count value={item.count ? counts[item.count] : 0} />
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ))}
        </>
    );
}

function Foot({ name, onNavigate }: { name: string; onNavigate?: () => void }) {
    const initials =
        name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("") || "A";

    return (
        <div className="mt-auto border-t border-[#3A3731] pt-3">
            <div className="flex items-center gap-2.5 px-1 pb-2">
                <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-paper/10 text-[13px] font-extrabold text-brand-paper"
                >
                    {initials}
                </span>

                <span className="min-w-0 truncate text-[14px] font-semibold text-brand-paper">
                    {name}
                </span>
            </div>

            <Link
                href="/"
                onClick={onNavigate}
                className="flex min-h-10 items-center rounded-xl px-3 text-[14px] font-semibold text-[#A8A39A] hover:bg-brand-paper/10 hover:text-brand-paper"
            >
                Back to the site
            </Link>
        </div>
    );
}

export function AdminNav({ counts, name }: { counts: AdminCounts; name: string }) {
    const pathname = usePathname();
    const [open, setOpen] = useState(false);
    const sheet = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);

    // Escape closes it, and focus stays inside while it is open: a menu
    // that covers the screen and lets focus wander behind it is a trap
    // of the other kind.
    useEffect(() => {
        if (!open) return;

        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
                button.current?.focus();
                return;
            }

            if (event.key !== "Tab") return;

            const focusable = sheet.current?.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled])',
            );

            if (!focusable?.length) return;

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", onKey);
        const held = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        sheet.current?.querySelector<HTMLElement>("a[href], button")?.focus();

        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = held;
        };
    }, [open]);

    return (
        <>
            {/* The sidebar, on a desktop. */}
            <nav
                aria-label="Platform admin"
                className="sticky top-5 hidden h-[calc(100dvh-2.5rem)] w-[248px] shrink-0 flex-col rounded-[24px] bg-brand-ink px-3 py-[18px] lg:flex"
            >
                <div className="px-3 pb-5">
                    <Wordmark />
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto">
                    <Groups counts={counts} pathname={pathname} />
                </div>

                <Foot name={name} />
            </nav>

            {/* The bar, on a phone. */}
            <div className="flex items-center justify-between gap-3 rounded-[20px] bg-brand-ink px-4 py-3 lg:hidden">
                <Wordmark />

                <button
                    ref={button}
                    type="button"
                    onClick={() => setOpen(true)}
                    aria-expanded={open}
                    aria-label="Menu"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-brand-paper hover:bg-brand-paper/10"
                >
                    <FiMenu aria-hidden="true" className="size-5" />
                </button>
            </div>

            {open && (
                <div
                    ref={sheet}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Platform admin"
                    className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-brand-ink px-4 py-3 lg:hidden"
                >
                    <div className="flex items-center justify-between gap-3 pb-5">
                        <Wordmark />

                        <button
                            type="button"
                            onClick={() => {
                                setOpen(false);
                                button.current?.focus();
                            }}
                            aria-label="Close"
                            className="flex size-11 shrink-0 items-center justify-center rounded-full text-brand-paper hover:bg-brand-paper/10"
                        >
                            <FiX aria-hidden="true" className="size-5" />
                        </button>
                    </div>

                    <Groups
                        counts={counts}
                        pathname={pathname}
                        tall
                        onNavigate={() => setOpen(false)}
                    />

                    <Foot name={name} onNavigate={() => setOpen(false)} />
                </div>
            )}
        </>
    );
}

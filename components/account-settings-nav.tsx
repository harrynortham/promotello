"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FiChevronLeft, FiChevronRight, FiMail, FiShield, FiUser } from "react-icons/fi";

import { accountBack } from "@/lib/account-back";
import { useMyShops } from "@/components/site/use-my-shops";
import { useSignOut } from "@/components/site/user-menu";
import { cn } from "@/lib/utils";

// The account area's navigation, drawn in mockups 136 (desktop) and
// 139 (phone).
//
// Three pages, then where else the person can go. It was five pages --
// Overview, Profile, Security, Email preferences, Privacy -- and the
// first three are one page now.

const MOST_PLACES_NAMED = 3;

const PAGES = [
    { label: "You", href: "/account", icon: FiUser },
    { label: "Emails", href: "/account/emails", icon: FiMail },
    { label: "Privacy and data", href: "/account/privacy", icon: FiShield },
];

// What a person runs. Up to three by name; more than that and the
// rail says "Business dashboard" and lets them pick there, because a
// column of nineteen places buries everything under it.
function useGoTo() {
    const { shops, isLoading } = useMyShops();
    const theirs = shops.filter((shop) => shop.role === "owner");

    if (theirs.length > MOST_PLACES_NAMED) {
        return {
            places: [
                {
                    label: "Business dashboard",
                    note: `${theirs.length} places`,
                    href: "/business/dashboard",
                },
            ],
            isLoading,
        };
    }

    return {
        places: theirs.map((shop) => ({
            label: shop.name,
            note: shop.stillSettingUp ? "Finish setting up" : "Your dashboard",
            href: shop.stillSettingUp ? `/business/setup/${shop.id}` : `/business/${shop.id}`,
        })),
        isLoading,
    };
}

export default function AccountSettingsNav({ initials }: { initials: string }) {
    const pathname = usePathname();
    const router = useRouter();
    const { places } = useGoTo();
    const { shops } = useMyShops();

    // Where the chevron goes, and why, is in lib/account-back.ts with
    // its own tests: back to wherever of ours they came from, and
    // otherwise to where that person belongs.
    function goBack() {
        const where = accountBack(document.referrer, window.location.origin, shops);

        if (where.kind === "history") {
            router.back();
            return;
        }

        router.push(where.href);
    }
    const { signOut, isSigningOut } = useSignOut("/");

    const isHere = (href: string) =>
        href === "/account" ? pathname === "/account" : pathname.startsWith(href);

    return (
        <nav aria-label="Your account" className="lg:h-full">
            {/* The phone's navigation: a row of pills, scrollable when
                the three of them do not fit (mockup 139). The desktop
                rail is the same links in a dark column. */}
            <div className="mb-3.5 flex items-center gap-2.5 lg:hidden">
                <button
                    type="button"
                    onClick={goBack}
                    aria-label="Back"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-[#151412] text-[#151412]"
                >
                    <FiChevronLeft aria-hidden="true" className="size-5" />
                </button>

                <p className="m-0 flex-1 font-heading text-[18px] font-extrabold tracking-[-0.4px]">
                    Your account
                </p>

                <span
                    aria-hidden="true"
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#151412] font-heading text-[16px] font-extrabold text-[#C8F53C]"
                >
                    {initials}
                </span>
            </div>

            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 lg:hidden [&::-webkit-scrollbar]:hidden">
                {PAGES.map((page) => (
                    <Link
                        key={page.href}
                        href={page.href}
                        aria-current={isHere(page.href) ? "page" : undefined}
                        className={cn(
                            "inline-flex min-h-[44px] shrink-0 items-center rounded-full border-2 border-[#151412] px-4 text-[15px] font-semibold",
                            isHere(page.href)
                                ? "bg-[#151412] text-[#F4F0E6]"
                                : "bg-transparent text-[#151412]",
                        )}
                    >
                        {page.label}
                    </Link>
                ))}
            </div>

            <div className="hidden h-full flex-col gap-1.5 overflow-y-auto rounded-[24px] bg-[#151412] px-3.5 py-5 text-[#F4F0E6] lg:flex">
                {/* The rail carries the wordmark: mockup 136 draws no
                    app header above it, and no footer under it. */}
                <div className="flex flex-col gap-0.5 px-2.5 pb-3.5 pt-1">
                    <Link
                        href="/"
                        className="font-heading text-[22px] font-extrabold tracking-[-0.5px] text-[#F4F0E6]"
                    >
                        promotello<span className="text-[#C8F53C]">.</span>
                    </Link>

                    <p className="m-0 text-[14px] text-[#A8A39A]">Your account</p>
                </div>

                {PAGES.map((page) => {
                    const Icon = page.icon;
                    const here = isHere(page.href);

                    return (
                        <Link
                            key={page.href}
                            href={page.href}
                            aria-current={here ? "page" : undefined}
                            className={cn(
                                "flex min-h-12 items-center gap-3 rounded-[14px] px-3.5 text-[16px] font-semibold",
                                here ? "bg-[#C8F53C] text-[#151412]" : "text-[#F4F0E6]",
                            )}
                        >
                            <Icon aria-hidden="true" className="size-[18px] shrink-0" />
                            {page.label}
                        </Link>
                    );
                })}

                <GoTo places={places} signOut={signOut} isSigningOut={isSigningOut} />
            </div>
        </nav>
    );
}

// On a phone this sits at the foot of the page rather than at the top,
// where it would push the person's own details below the fold.
export function AccountGoTo() {
    const { places } = useGoTo();
    const { signOut, isSigningOut } = useSignOut("/");

    return (
        <div className="mt-[18px] lg:hidden">
            <GoTo places={places} signOut={signOut} isSigningOut={isSigningOut} phone />
        </div>
    );
}

function GoTo({
    places,
    signOut,
    isSigningOut,
    phone = false,
}: {
    places: { label: string; note: string; href: string }[];
    signOut: () => void;
    isSigningOut: boolean;
    phone?: boolean;
}) {
    return (
        <div className={cn("flex flex-col gap-2", phone ? "" : "mt-auto pt-8")}>
            <p
                className={cn(
                    "font-semibold uppercase tracking-[1px]",
                    phone ? "px-0.5 text-[12px] text-[#4F4A42]" : "px-3.5 text-[12px] text-[#A8A39A]",
                )}
            >
                Go to
            </p>

            {places.map((place) => (
                <Link
                    key={place.href}
                    href={place.href}
                    className={cn(
                        "flex items-center justify-between gap-3 rounded-[14px] px-3.5 py-2.5",
                        phone ? "bg-[#151412] text-[#F4F0E6]" : "bg-[#151412]",
                    )}
                >
                    <span className="min-w-0">
                        <span className="block truncate text-[15px] font-semibold">{place.label}</span>
                        <span className="block text-[12px] text-[#A8A39A]">{place.note}</span>
                    </span>

                    <FiChevronRight aria-hidden="true" className="size-4 shrink-0 text-[#A8A39A]" />
                </Link>
            ))}

            {/* Their own things, which everybody has. */}
            <Link
                href="/dashboard"
                className={cn(
                    "flex items-center justify-between gap-3 rounded-[14px] px-3.5 py-2.5",
                    phone ? "bg-[#151412] text-[#F4F0E6]" : "bg-[#151412]",
                )}
            >
                <span className="min-w-0">
                    <span className="block text-[15px] font-semibold">My stamp cards and offers</span>
                    <span className="block text-[12px] text-[#A8A39A]">As a customer</span>
                </span>

                <FiChevronRight aria-hidden="true" className="size-4 shrink-0 text-[#A8A39A]" />
            </Link>

            <button
                type="button"
                onClick={signOut}
                disabled={isSigningOut}
                className={cn(
                    // min-h-11: it was 23px tall, and nothing is under
                    // 44 (docs/restyle/DESIGN.md).
                    "mt-1 inline-flex min-h-11 items-center self-center text-[15px] font-semibold underline underline-offset-4 disabled:opacity-60",
                    phone ? "text-[#151412]" : "text-[#F4F0E6]",
                )}
            >
                {isSigningOut ? "Signing out…" : "Sign out"}
            </button>
        </div>
    );
}

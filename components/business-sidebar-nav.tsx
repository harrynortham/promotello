"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    FiAward,
    FiBarChart2,
    FiCalendar,
    FiCheckCircle,
    FiCreditCard,
    FiHome,
    FiLink,
    FiPrinter,
    FiSettings,
    FiShoppingBag,
    FiTag,
    FiUsers,
    FiImage,
    FiZap,
} from "react-icons/fi";
import type { IconType } from "react-icons";

import { Button } from "@/components/ui/button";
import { EVENTS_ENABLED } from "@/lib/features";

type BusinessSidebarNavProps = {
    businessId: string;
    canManage: boolean;
};

type SidebarLink = { label: string; path: string; icon: IconType };

const overviewLink: SidebarLink = {
    label: "Overview",
    path: "",
    icon: FiHome,
};

const baseLinks: SidebarLink[] = [
    {
        label: "Offers",
        path: "/offers",
        icon: FiTag,
    },
    {
        label: "QR posters",
        path: "/qr",
        icon: FiPrinter,
    },
    {
        label: "Loyalty card",
        path: "/loyalty",
        icon: FiAward,
    },
    {
        label: "Bio link",
        path: "/bio",
        icon: FiLink,
    },
    {
        label: "Photos",
        path: "/photos",
        icon: FiImage,
    },
    {
        label: "Automations",
        path: "/automations",
        icon: FiZap,
    },
    {
        label: "Redemptions",
        path: "/redemptions",
        icon: FiCheckCircle,
    },
    ...(EVENTS_ENABLED ? [{ label: "Events", path: "/events", icon: FiCalendar }] : []),
    {
        label: "Analytics",
        path: "/analytics",
        icon: FiBarChart2,
    },
];

export function BusinessSidebarNav({
    businessId,
    canManage,
}: BusinessSidebarNavProps) {
    const pathname = usePathname();

    const links: SidebarLink[] = [
        overviewLink,
        ...(canManage
            ? [
                {
                    label: "Business profile",
                    path: "/edit",
                    icon: FiShoppingBag,
                },
            ]
            : []),
        ...baseLinks,
        ...(canManage
            ? [
                {
                    label: "Team",
                    path: "/team",
                    icon: FiUsers,
                },
                {
                    label: "Settings",
                    path: "/settings",
                    icon: FiSettings,
                },
                {
                    label: "Billing",
                    path: "/billing",
                    icon: FiCreditCard,
                },
            ]
            : []),
    ];

    return (
        <nav className="space-y-1">
            {links.map((link) => {
                const href = `/business/${businessId}${link.path}`;
                const isActive =
                    link.path === ""
                        ? pathname === href
                        : pathname === href ||
                        pathname.startsWith(`${href}/`);
                const Icon = link.icon;

                return (
                    <Button
                        key={href}
                        render={<Link href={href} />}
                        nativeButton={false}
                        variant={isActive ? "secondary" : "ghost"}
                        className={
                            isActive
                                ? "h-9 w-full justify-start gap-3 bg-brand-accent/10 font-semibold text-brand-ink hover:bg-brand-accent/15"
                                : "h-9 w-full justify-start gap-3 text-brand-ink/70 hover:bg-brand-ink/5 hover:text-brand-ink"
                        }
                    >
                        {/* The label says what it is; the icon is there to
                            find the row again at a glance. */}
                        <Icon
                            aria-hidden="true"
                            className={isActive ? "size-4 text-brand-accent-text" : "size-4 text-brand-ink/50"}
                        />
                        {link.label}
                    </Button>
                );
            })}

        </nav>
    );
}

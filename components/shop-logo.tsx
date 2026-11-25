import Image from "next/image";

import { storedImage } from "@/lib/images";
import { initialsOf } from "@/lib/shop-initials";
import { cn } from "@/lib/utils";

// How a shop's logo shows (docs/restyle/mockups/06-shop-logo-rules.html).
//
// Three rules, and the middle one is the whole point: a square logo
// fills the badge, a wide one is shrunk to fit on a plain tile and
// never cropped, and a shop with no logo gets its initials.
//
// Cropping was what happened before -- object-cover on a square badge,
// which takes a wide wordmark and shows the middle third of it. A
// business whose logo is its name loses its name.

export function ShopLogo({
    name,
    logoUrl,
    size = 80,
    accent,
    className,
}: {
    name: string;
    logoUrl: string | null;
    size?: number;
    // Their colour, for the initials tile.
    accent?: string;
    className?: string;
}) {
    const logo = storedImage(logoUrl);
    const shape = cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-2xl",
        "border-4 border-brand-paper bg-white shadow-sm",
        className,
    );

    if (!logo) {
        return (
            <span
                aria-hidden="true"
                className={cn(shape, "font-heading font-extrabold tracking-tight")}
                style={{ width: size, height: size, fontSize: size * 0.3, color: accent }}
            >
                {initialsOf(name)}
            </span>
        );
    }

    return (
        <span className={shape} style={{ width: size, height: size }}>
            {/* contain, not cover: a wide logo is shrunk to fit rather
                than having its ends taken off. */}
            <Image
                src={logo}
                alt=""
                width={size * 2}
                height={size * 2}
                className="size-full object-contain p-1.5"
            />
        </span>
    );
}

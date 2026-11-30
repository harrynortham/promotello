"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

// Profile photo with an initials fallback (also shown while the photo
// loads, or if it fails).
export function UserAvatar({
    src,
    initials,
    size = 36,
    tone = "ink",
}: {
    src?: string;
    initials: string;
    size?: number;
    // Ink on light headers; paper on the ink ones, where an ink
    // circle on ink is a hole (docs/restyle/mockups/120 and 122).
    tone?: "ink" | "paper";
}) {
    return (
        <Avatar aria-hidden="true" style={{ width: size, height: size }}>
            {src && <AvatarImage src={src} alt="" width={size} height={size} />}
            <AvatarFallback
                className={
                    tone === "paper"
                        ? "bg-brand-paper font-heading font-extrabold text-brand-ink"
                        : "bg-brand-ink font-semibold text-white"
                }
                style={{ fontSize: Math.round(size * 0.38) }}
            >
                {initials}
            </AvatarFallback>
        </Avatar>
    );
}

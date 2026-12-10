import Image from "next/image";
import Link from "next/link";

import { WORDMARK_ON_CREAM, WORDMARK_ON_INK } from "@/lib/brand";

// The Promotello wordmark, everywhere it appears: the headers, the
// footers, the signed-out pages, 404 and the error page.
//
// It is a file, not type. Most of these drew it as Bricolage with a
// span for the dot, which is the only place on the site where the
// logo is not the logo: it tracked whatever the heading font happened
// to be, so the mark on the page and the mark in the brand folder
// could say different things and nothing would fail.
//
// The surface picks the file -- paper letters on ink, ink letters on
// cream -- because one hardcoded mark put white on cream, which is no
// logo at all.

export function Wordmark({
    // The width it is drawn at: 144 on a phone, 176 above that, which
    // is what the pages that had no header were already using.
    className = "w-36 sm:w-44",
    on = "ink",
    // null where the mark is not a way home: the setup frame's own
    // header, and the picture of a dashboard on the demo page.
    href = "/",
    priority = false,
}: {
    // The height follows the drawing.
    className?: string;
    on?: "ink" | "paper";
    href?: string | null;
    priority?: boolean;
}) {
    const mark = (
        <Image
            src={on === "ink" ? WORDMARK_ON_INK : WORDMARK_ON_CREAM}
            alt="Promotello"
            width={1113}
            height={218}
            priority={priority}
            className="h-auto w-full"
        />
    );

    if (!href) {
        return <span className={`inline-flex shrink-0 items-center ${className}`}>{mark}</span>;
    }

    return (
        <Link
            href={href}
            aria-label="Promotello home"
            className={`inline-flex min-h-11 shrink-0 items-center ${className}`}
        >
            {mark}
        </Link>
    );
}

import Image from "next/image";
import Link from "next/link";

// The wordmark for the pages that sit outside a layout and so have no
// header: 404 and the error page (docs/restyle/mockups/61, 62).
//
// It was drawn as type with a circle for the dot, which kept it
// independent of a file at the cost of being the only place on the
// site where the logo is not the logo. These pages sit on ink, so
// they take the white horizontal mark the dark header uses.

// 404 sits on ink and the error page sits on cream, so the mark
// follows the surface as the header's does: white on ink, the
// primary mark on cream. One hardcoded white mark put white on
// cream, which is no logo at all.
export function Wordmark({
    className = "",
    on = "ink",
}: {
    className?: string;
    on?: "ink" | "paper";
}) {
    return (
        <Link
            href="/"
            aria-label="Promotello home"
            className={`inline-flex min-h-11 shrink-0 items-center ${className}`}
        >
            <Image
                src={
                    on === "ink"
                        ? "/brand/promotello-horizontal-white.svg"
                        : "/brand/promotello-horizontal-primary.svg"
                }
                alt="Promotello"
                width={180}
                height={48}
                priority
                className="h-auto w-36 sm:w-44"
            />
        </Link>
    );
}

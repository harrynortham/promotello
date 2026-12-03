import Image from "next/image";
import Link from "next/link";

// The wordmark for the pages that sit outside a layout and so have no
// header: 404 and the error page (docs/restyle/mockups/61, 62).
//
// It was drawn as type with a circle for the dot, which kept it
// independent of a file at the cost of being the only place on the
// site where the logo is not the logo. These pages sit on ink, so
// they take the white horizontal mark the dark header uses.

export function Wordmark({ className = "" }: { className?: string }) {
    return (
        <Link
            href="/"
            aria-label="Promotello home"
            className={`inline-flex min-h-11 shrink-0 items-center ${className}`}
        >
            <Image
                src="/brand/promotello-horizontal-white.svg"
                alt="Promotello"
                width={180}
                height={48}
                priority
                className="h-auto w-36 sm:w-44"
            />
        </Link>
    );
}

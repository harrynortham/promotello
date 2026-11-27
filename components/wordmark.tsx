import Link from "next/link";

// The wordmark as type rather than a file, for the pages that sit
// outside a layout and so have no header: 404 and the error page
// (docs/restyle/mockups/61, 62). The dot is the brand's, and it is a
// drawn circle so it keeps its size next to a 26px word.
export function Wordmark({ className = "" }: { className?: string }) {
    return (
        <Link
            href="/"
            aria-label="Promotello home"
            className={`inline-flex min-h-11 items-center font-heading text-[26px] font-extrabold tracking-[-0.5px] ${className}`}
        >
            promotello
            <span
                aria-hidden="true"
                className="mb-3.5 ml-0.5 size-2 self-end rounded-full border-2 border-current bg-brand-accent"
            />
        </Link>
    );
}

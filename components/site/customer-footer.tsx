import Link from "next/link";

// The customer area's footer.
//
// Mockups 75 and 81 draw none, so this is 82's slim dashboard footer
// -- the year line against Help, Contact, Terms and Privacy -- with
// only the two colours changed, because 82 sits on the dashboard's
// dark surface and this sits on cream. Everything else is its:
// 14px type, a 44px tap target on every link, 18px between them.
//
// Desktop only. On a phone the tabs are at the foot and a second row
// of links under them would be the thing people hit by accident, so
// these four live in You instead (/account, "Privacy and data" and
// the help links on it).

// Read once when the module loads, not on every render, for the
// reason components/site/footers.tsx gives at its own YEAR: Next
// refuses to prerender a page holding an unstable value. This footer
// repeated that mistake and broke `npm run build` on every page
// carrying it; the e2e suite runs against `npm run dev`, so nothing
// caught it.
const YEAR = new Date().getFullYear();

const LINKS = [
    { href: "/help", label: "Help" },
    { href: "/contact", label: "Contact" },
    { href: "/legal/terms", label: "Terms" },
    { href: "/legal/privacy", label: "Privacy" },
];

export function CustomerFooter() {
    return (
        <footer className="mt-auto hidden flex-wrap items-center justify-between gap-x-5 border-t border-[#E4DFD3] px-6 pt-1.5 sm:px-10 lg:flex">
            <span className="inline-flex min-h-11 items-center text-[14px] text-[#4F4A42]">
                Promotello, {YEAR}
            </span>

            <nav aria-label="Help and legal" className="flex flex-wrap gap-x-[18px]">
                {LINKS.map((link) => (
                    <Link
                        key={link.href}
                        href={link.href}
                        className="inline-flex min-h-11 items-center px-1 text-[14px] font-medium text-[#4F4A42]"
                    >
                        {link.label}
                    </Link>
                ))}
            </nav>
        </footer>
    );
}

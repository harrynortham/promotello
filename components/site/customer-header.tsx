"use client";

import Link from "next/link";

import { Wordmark } from "@/components/wordmark";
import { usePathname } from "next/navigation";

import { AvatarMenu } from "@/components/site/avatar-menu";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/components/site/use-current-user";
import { CUSTOMER_HOME, CUSTOMER_LINKS, GATED_PREFIXES } from "@/lib/customer-menu";
import { cn } from "@/lib/utils";

// One header for everything a customer sees: an offer's page, a place's
// page and their own area (mockup 206, with 203 and 205 showing it over
// an offer and 207 and 208 over a place).
//
// An ink bar over a cream page, 76px on a desktop and 64px on a phone.
// Three scenarios, off one session: signed out, signed in on a public
// page, signed in inside their own area -- and the circle before we
// know which, because a "Sign in" button that turns into an avatar is
// worse than a moment of nothing.
//
// Nothing about running a business appears here or in its menu, even
// for somebody who runs a place: lib/customer-menu.ts says why, and the
// business dashboard keeps its own header.
//
// The tabs at the foot of a phone are CustomerNav, which only the
// customer area mounts. This bar is all three places share.

// A link is highlighted only on its own page. /dashboard is matched
// exactly, or it would light up on every page beneath it. An offer's
// page and a place's page match nothing, so none is highlighted there,
// which is what 206's second scenario draws.
export function useHere() {
    const pathname = usePathname();

    return (href: string) =>
        href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
}

// 206 section 6, for a link and for the circle: hover and a pressed
// menu lift the ink by a tenth of the paper, and keyboard focus is the
// Button's own 3px ring held 2px off. The current page is lime, and
// darkens under a cursor like every other lime press on the site.
const LINK_BASE =
    "inline-flex min-h-11 items-center rounded-[999px] px-4 text-[15px] font-semibold outline-none focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-paper";
const LINK_RESTING = "text-brand-paper hover:bg-brand-paper/10";
const LINK_HERE = "bg-brand-accent text-brand-ink hover:bg-[#B6DE38]";

export function CustomerHeader() {
    const here = useHere();
    const pathname = usePathname();
    // Signing out leaves them where they were if the page is public --
    // an offer and a place read the same signed out (mockup 206).
    // Inside their own area there is nothing to stay for: the layout
    // would send them to sign in again.
    const gated = GATED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    // In the browser, where the session already is: taking it from the
    // server made every page wait on getUser() before it could draw its
    // own loading state.
    const { user, isLoading } = useCurrentUser();

    return (
        <header
            className={cn(
                // Sticky is the one thing 206 cannot draw. Both headers
                // this replaces are sticky -- the marketing one over an
                // offer, CustomerNav over the dashboard -- and ink needs
                // no backdrop behind it the way cream did.
                "sticky top-0 z-40 flex h-16 items-center gap-4 bg-brand-ink px-4 font-sans text-brand-paper",
                "lg:h-[76px] lg:px-7",
            )}
        >
            {/* The halves are flex-1 rather than the bar being
                justify-between, so the nav between them sits on the
                middle of the bar and not up against the circle. The
                logo keeps its own width inside its half: a link as
                wide as half a header is a link people press by
                accident. */}
            <div className="flex flex-1 items-center">
                {/* The mark, not type set to look like it. 120 on a
                    phone and 143 above it are what the 22px and 26px
                    drawing measured, so the bar is unchanged. */}
                <Wordmark href={CUSTOMER_HOME} className="w-[120px] lg:w-[143px]" priority />
            </div>

            {isLoading ? (
                /* Scenario 5. Not a "Sign in" button: somebody who is
                   signed in would watch it become their own face. */
                <div className="flex flex-1 items-center justify-end">
                    <span
                        aria-hidden="true"
                        className="size-[52px] rounded-[999px] bg-[#24221F]"
                    />
                </div>
            ) : user ? (
                <>
                    <nav aria-label="Your things" className="hidden gap-1 lg:flex">
                        {CUSTOMER_LINKS.map((link) => (
                            <Link
                                key={link.href}
                                href={link.href}
                                aria-current={here(link.href) ? "page" : undefined}
                                className={cn(LINK_BASE, here(link.href) ? LINK_HERE : LINK_RESTING)}
                            >
                                {link.label}
                            </Link>
                        ))}
                    </nav>

                    <div className="flex flex-1 items-center justify-end">
                        <div className="flex flex-1 items-center justify-end">
                        <AvatarMenu user={user} signOutRedirect={gated ? "/" : pathname} />
                    </div>
                    </div>
                </>
            ) : (
                /* Scenario 1: the logo and one quiet button, and
                   nothing else on any width. A cream outline rather
                   than lime, so the loudest thing on an offer's page
                   stays its own Grab it (mockup 206, and the note under
                   the customer header row in docs/restyle/DESIGN.md).
                   There was a "How it works" link here; the bar is the
                   logo and Sign in now. */
                <div className="flex flex-1 items-center justify-end gap-1.5">
                    {/* Back to the page they were on, which is the
                        whole point of signing in from an offer -- but
                        /me is the page that explains what signing in
                        gets you, so from there it is the customer area.
                        There is nothing on /me to come back for. */}
                    <Button
                        variant="onInk"
                        size="sm"
                        render={
                            <Link
                                href={`/login?next=${encodeURIComponent(
                                    pathname === CUSTOMER_HOME ? "/dashboard" : pathname,
                                )}`}
                            />
                        }
                        nativeButton={false}
                    >
                        Sign in
                    </Button>
                </div>
            )}
        </header>
    );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { FiArrowRight, FiMenu, FiX } from "react-icons/fi";

import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useCurrentUser } from "./use-current-user";
import { useRunsABusiness } from "./use-runs-a-business";
import { MarketingMenu } from "./marketing-menu";
import { RUN_A_SHOP, dashboardAction, myPagePath, useMyShops } from "./use-my-shops";
import { navIcons, type NavIconName } from "./nav-icons";
import { UserMenu, useSignOut, type AccountArea } from "./user-menu";

// With an icon, a link shows it to the left of its label.
export type HeaderLink = { label: string; href: string; icon?: NavIconName };

// needsBusiness: a line about "your business" is only true for somebody
// who runs one. Without it the menu falls back to the signed-out line,
// or to nothing where there isn't one.
export type MenuFooter = { text: string; label: string; href: string; needsBusiness?: boolean };

export type HeaderAction = {
    label: string;
    href: string;
    primary?: boolean;
    mobileLabel?: string;
};

export type SiteHeaderProps = {
    homeHref: string;
    links: HeaderLink[];
    // Buttons shown to signed-out visitors.
    signedOutActions: HeaderAction[];
    // Where the inline nav collapses into the menu button.
    collapseBelow?: "md" | "lg";
    signOutRedirect?: string;
    // "dark" is the marketing header on an ink page: the home page
    // is drawn that way (docs/restyle/mockups/04-home-page.html), and a
    // paper strip above it reads as a different site.
    variant?: "marketing" | "app" | "dark";
    // Which account links the avatar menu shows.
    accountArea?: AccountArea;
    // The marketing header only. Its menu is the whole screen in ink
    // (docs/restyle/mockups/117 and 122) rather than the sheet the
    // customer, business and admin headers use, and signed in it
    // offers a dashboard button and an avatar instead of Sign in and
    // the main button. Nothing else passes this, so nothing else
    // changes.
    marketing?: boolean;
    // A quiet line at the bottom of the mobile menu, for the audience this
    // header is not built for. On customer pages that is a business owner,
    // who otherwise has to reach the footer to find there is a business side.
    menuFooter?: MenuFooter;
    // What that line says once you're signed in, when the pitch no longer
    // fits: your own pages, which are otherwise only behind the avatar.
    signedInMenuFooter?: MenuFooter;
    // Rendered in place of the sign-in buttons, for a header whose
    // action is a form rather than a link.
    action?: React.ReactNode;
    // A header with nothing in it but the logo and one button.
    //
    // For a page whose whole job is one decision — the preview a lead is
    // sent. Every link in a header is a way out of that page, and on a
    // landing page sent to one business there is nothing else we want
    // them to do. No nav, no menu, no sign-in, and no avatar: a signed-in
    // visitor has a dashboard behind that menu, which is the most
    // tempting way off the page of all.
    bare?: boolean;
};

const breakpoints = {
    md: { show: "md:flex", hide: "md:hidden" },
    lg: { show: "lg:flex", hide: "lg:hidden" },
};

// Reading the URL (for the active link) needs a Suspense boundary under
// cacheComponents, so the header provides its own with a same-height
// placeholder; layouts don't need to wrap it.
export function SiteHeader(props: SiteHeaderProps) {
    return (
        <Suspense
            fallback={
                <div
                    className={`sticky top-0 z-50 h-20 bg-background/95 ${props.variant === "app" ? "border-b border-border" : ""}`}
                />
            }
        >
            <HeaderContent {...props} />
        </Suspense>
    );
}

function HeaderContent({
    homeHref,
    links,
    signedOutActions,
    collapseBelow = "md",
    signOutRedirect = "/",
    variant = "marketing",
    accountArea = "customer",
    marketing = false,
    menuFooter,
    signedInMenuFooter,
    bare = false,
    action,
}: SiteHeaderProps) {
    const pathname = usePathname();
    const { user, isLoading } = useCurrentUser();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    // Focus goes back where it came from when the menu closes.
    const menuPill = useRef<HTMLButtonElement>(null);
    const { signOut } = useSignOut(signOutRedirect);
    const bp = breakpoints[collapseBelow];
    const hasMobileMenu = !bare && (links.length > 0 || (!user && !isLoading));

    const runsABusiness = useRunsABusiness();

    // Marketing only: which shops they run decides the button's words
    // and where it goes, and whether there is a page of their own to
    // offer (components/site/use-my-shops.ts).
    const { shops, isLoading: shopsLoading } = useMyShops();
    const dashboard = marketing ? dashboardAction(shops) : null;
    const myPage = marketing ? myPagePath(shops) : null;
    const settling = isLoading || (marketing && Boolean(user) && shopsLoading);

    // The main button and the quiet one beside it, as the header is
    // configured. The menu shows the same two rather than keeping its
    // own copy of the words.
    const startAction = signedOutActions.find((one) => one.primary) ?? null;
    const signInHref =
        signedOutActions.find((one) => !one.primary)?.href ?? "/login";

    function isActive(href: string) {
        return pathname === href || pathname.startsWith(`${href}/`);
    }

    // Who the line at the bottom of the menu is for depends on whether
    // anyone is signed in, so it waits for that to be known rather than
    // offering the wrong one first. Never a link to the page you're on.
    let footer = isLoading ? undefined : user ? signedInMenuFooter : menuFooter;
    if (footer?.needsBusiness && !runsABusiness) footer = menuFooter;
    if (footer && pathname === footer.href) footer = undefined;

    return (
        <header
            className={`sticky top-0 z-50 px-6 backdrop-blur-md print:hidden ${
                variant === "app"
                    ? "border-b border-border bg-background/95"
                    : variant === "dark"
                      ? "bg-brand-ink/95 text-brand-paper"
                      : "bg-background/95"
            }`}
        >
            <div className="relative mx-auto flex h-20 max-w-7xl items-center justify-between gap-4">
                <Link href={homeHref} aria-label="Promotello home" className="shrink-0">
                    <Image
                        src={
                            variant === "dark"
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

                {!bare && links.length > 0 && (
                    // Centred on the header rather than grouped with
                    // the actions: the mockups put them beside the
                    // button, but centred is what reads as the middle
                    // of the page whatever the logo and the buttons
                    // either side happen to measure.
                    //
                    // No icons. The marketing nav is three words, and
                    // the mockups set them plain with a lime rule under
                    // the page you are on.
                    <nav
                        aria-label="Primary navigation"
                        className={`absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 ${bp.show}`}
                    >
                        {links.map((link) => {
                            const active = isActive(link.href);

                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    aria-current={active ? "page" : undefined}
                                    className={`flex min-h-11 items-center border-b-[3px] px-3.5 text-[15px] font-semibold transition-colors ${
                                        active ? "border-brand-accent" : "border-transparent"
                                    } ${
                                        variant === "dark"
                                            ? active
                                                ? "text-brand-paper"
                                                : "text-brand-paper/70 hover:text-brand-paper"
                                            : active
                                              ? "text-brand-ink"
                                              : "text-brand-ink/70 hover:text-brand-ink"
                                    }`}
                                >
                                    {link.label}
                                </Link>
                            );
                        })}
                    </nav>
                )}

                <div className="flex items-center gap-2">
                    {bare ? (
                        // The same button whether or not they are signed
                        // in: claiming is the only thing this page asks.
                        <div className="flex items-center gap-2">
                            {action}
                            {signedOutActions.map((item) => (
                                <Button
                                    key={item.href}
                                    render={<Link href={item.href} />}
                                    nativeButton={false}
                                    variant={item.primary ? "default" : "ghost"}
                                    size={item.primary ? "lg" : "default"}
                                    className={
                                        variant === "dark" && !item.primary
                                            ? "text-brand-paper hover:bg-brand-paper/10 hover:text-brand-paper"
                                            : undefined
                                    }
                                >
                                    {item.label}
                                </Button>
                            ))}
                        </div>
                    ) : settling ? (
                        // Hold the width the buttons will take, so the
                        // header does not jump once we know who this
                        // is -- and never show the signed-out pair to
                        // somebody who turns out to be signed in.
                        <div
                            aria-hidden="true"
                            className={
                                marketing
                                    ? "h-11 w-11 animate-pulse rounded-full bg-brand-paper/10 lg:w-[15.5rem]"
                                    : "h-10 w-10 animate-pulse rounded-full bg-muted sm:w-28"
                            }
                        />
                    ) : user ? (
                        <div className="flex items-center gap-2.5">
                            {marketing && dashboard && (
                                <Link
                                    href={dashboard.href}
                                    className="hidden min-h-[52px] items-center rounded-full bg-brand-accent px-[22px] font-heading text-[17px] font-extrabold text-brand-ink hover:bg-brand-accent/90 lg:flex"
                                >
                                    {dashboard.label}
                                </Link>
                            )}

                            {marketing && shops.length === 0 && (
                                <Link
                                    href={RUN_A_SHOP.href}
                                    className="hidden min-h-[52px] items-center rounded-full px-4 text-[15px] font-semibold text-brand-paper/75 underline-offset-4 hover:text-brand-paper hover:underline lg:flex"
                                >
                                    {RUN_A_SHOP.label}
                                </Link>
                            )}

                            <UserMenu
                                user={user}
                                signOutRedirect={signOutRedirect}
                                area={accountArea}
                                dashboard={marketing ? dashboard : null}
                                myPage={myPage}
                            />
                        </div>
                    ) : (
                        <div className={`hidden items-center gap-2 ${bp.show}`}>
                            {signedOutActions.map((action) => (
                                <Button
                                    key={action.href}
                                    render={<Link href={action.href} />}
                                    nativeButton={false}
                                    variant={action.primary ? "default" : "ghost"}
                                    size={action.primary ? "lg" : "default"}
                                    className={
                                        variant === "dark" && !action.primary
                                            ? "text-brand-paper hover:bg-brand-paper/10 hover:text-brand-paper"
                                            : undefined
                                    }
                                >
                                    {action.label}
                                </Button>
                            ))}
                        </div>
                    )}

                    {hasMobileMenu && marketing && (
                        <button
                            ref={menuPill}
                            type="button"
                            onClick={() => setIsMenuOpen(true)}
                            aria-expanded={isMenuOpen}
                            aria-haspopup="dialog"
                            className={`flex min-h-12 items-center gap-2 rounded-full border-2 border-brand-paper px-[18px] text-[15px] font-semibold text-brand-paper ${bp.hide}`}
                        >
                            <FiMenu aria-hidden="true" className="size-[18px] stroke-[3]" />
                            Menu
                        </button>
                    )}

                    {hasMobileMenu && !marketing && (
                        <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                            <SheetTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className={bp.hide}
                                        aria-label="Open menu"
                                    />
                                }
                            >
                                <FiMenu className="size-6" aria-hidden="true" />
                            </SheetTrigger>

                            <SheetContent side="right" className="w-[min(22rem,88vw)] gap-0 p-0" showCloseButton={false}>
                                {/* One row: the close sits on the logo's
                                    line, the size of the button that
                                    opened the menu. */}
                                <SheetHeader className="flex-row items-center justify-between border-b border-border px-5 py-4">
                                    <SheetTitle className="sr-only">Menu</SheetTitle>
                                    <Image
                                        src="/brand/promotello-horizontal-primary.svg"
                                        alt="Promotello"
                                        width={140}
                                        height={37}
                                        className="h-auto w-32"
                                    />

                                    <SheetClose
                                        aria-label="Close menu"
                                        className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-brand-ink/65 transition hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent-text"
                                    >
                                        <FiX aria-hidden="true" className="size-6" />
                                    </SheetClose>
                                </SheetHeader>

                                <nav aria-label="Mobile navigation" className="flex flex-1 flex-col overflow-y-auto px-3 py-4">
                                    {links.map((link) => {
                                        const Icon = link.icon ? navIcons[link.icon] : null;

                                        return (
                                            <Link
                                                key={link.href}
                                                href={link.href}
                                                aria-current={isActive(link.href) ? "page" : undefined}
                                                onClick={() => setIsMenuOpen(false)}
                                                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-base font-medium ${isActive(link.href)
                                                    ? "bg-brand-accent/10 text-brand-ink"
                                                    : "text-slate-700 hover:bg-slate-50"
                                                    }`}
                                            >
                                                {Icon && <Icon className="size-7 shrink-0" />}
                                                {link.label}
                                            </Link>
                                        );
                                    })}

                                    {!user && !isLoading && signedOutActions.length > 0 && (
                                        <div className="mt-auto space-y-3 border-t border-border px-2 pt-5">
                                            {[...signedOutActions]
                                                .sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)))
                                                .map((action) => (
                                                    <Button
                                                        key={action.href}
                                                        render={<Link href={action.href} />}
                                                        nativeButton={false}
                                                        variant={action.primary ? "default" : "outline"}
                                                        size="lg"
                                                        className="w-full"
                                                        onClick={() => setIsMenuOpen(false)}
                                                    >
                                                        {action.mobileLabel ?? action.label}
                                                    </Button>
                                                ))}
                                        </div>
                                    )}

                                    {footer && (
                                        <div
                                            className={`border-t border-border px-3 pt-5 ${
                                                !user && !isLoading && signedOutActions.length > 0 ? "mt-5" : "mt-auto"
                                            }`}
                                        >
                                            <p className="text-sm text-slate-600">{footer.text}</p>
                                            <Link
                                                href={footer.href}
                                                onClick={() => setIsMenuOpen(false)}
                                                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-brand-accent-text hover:underline"
                                            >
                                                {footer.label}
                                                <FiArrowRight aria-hidden="true" className="size-4" />
                                            </Link>
                                        </div>
                                    )}
                                </nav>
                            </SheetContent>
                        </Sheet>
                    )}
                </div>
            </div>

            {marketing && (
                <MarketingMenu
                    open={isMenuOpen}
                    onClose={() => {
                        setIsMenuOpen(false);
                        menuPill.current?.focus();
                    }}
                    links={links}
                    user={user}
                    isLoading={settling}
                    dashboard={dashboard}
                    myPage={myPage}
                    shopName={shops.length === 1 ? shops[0].name : null}
                    signInHref={signInHref}
                    startHref={startAction?.href ?? "/business/register"}
                    startLabel={startAction?.label ?? "Claim your free page"}
                    onSignOut={signOut}
                />
            )}
        </header>
    );
}

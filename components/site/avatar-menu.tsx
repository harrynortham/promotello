"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { AlertFieldError } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/site/user-avatar";
import { useMyShops } from "@/components/site/use-my-shops";
import { useIsPlatformAdmin, useSignOut } from "@/components/site/user-menu";
import { useUnreadNotifications } from "@/components/site/use-unread-notifications";
import { WhatsNewPanel } from "@/components/site/whats-new-panel";
import { accountMenu, type MenuIcon, type MenuRow } from "@/lib/account-menu";
import { useMediaQuery } from "@/lib/use-media-query";
import type { UserProfile } from "@/lib/user-profile";

// One menu behind the avatar, everywhere a person who is not in the
// business dashboard can see one: the marketing pages, an offer's
// page, a place's page and the customer area (mockup 211).
//
// There were two. The marketing header had the five-situation menu and
// the customer header had the customer one, with different rows and a
// different look, and a signed-in customer on the home page had no row
// to /dashboard at all. What is in it is decided by who is signed in,
// never by the page: lib/account-menu.ts builds the rows and
// docs/ACCOUNT-MENU.md is the five situations it has to cope with.
//
// The business dashboard keeps its own (components/dashboard-account-menu.tsx).

// 211's own drawings, at 20px, in the row's colour.
const GLYPHS: Record<MenuIcon, React.ReactNode> = {
    home: <path d="M4 11l8-6.5 8 6.5v8.5h-5.5V14h-5v5.5H4z" />,
    card: (
        <>
            <rect x="3" y="6" width="18" height="13" rx="2.5" />
            <path d="M3 10.5h18" />
        </>
    ),
    tag: (
        <>
            <path d="M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3z" />
            <path d="M14 7v10" strokeDasharray="2 2.5" />
        </>
    ),
    places: (
        <>
            <path d="M4 10l1.5-5h13L20 10" />
            <path d="M5 10v9h14v-9" />
            <path d="M10 19v-5h4v5" />
        </>
    ),
    bell: (
        <>
            <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
            <path d="M10 20a2 2 0 0 0 4 0" />
        </>
    ),
    account: (
        <>
            <circle cx="12" cy="8.5" r="3.5" />
            <path d="M5 20a7 7 0 0 1 14 0" />
        </>
    ),
    help: (
        <>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M9.7 9.5a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1.1.9-1.1 1.8" />
            <path d="M12 16.8v.1" />
        </>
    ),
    dashboard: (
        <>
            <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
            <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
            <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
            <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
        </>
    ),
    page: (
        <>
            <path d="M14 5h5v5" />
            <path d="M19 5l-8 8" />
            <path d="M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4" />
        </>
    ),
    // The one glyph 211 does not draw: a platform admin's door, in the
    // same hand as the rest.
    admin: (
        <>
            <path d="M12 3.5l6.5 2.5v6c0 4-2.8 7-6.5 8.5C8.3 19 5.5 16 5.5 12V6z" />
            <path d="M9.5 12l1.8 1.8 3.4-3.6" />
        </>
    ),
    scan: (
        <>
            <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
            <path d="M8 12h8" />
        </>
    ),
};

const SIGN_OUT = (
    <>
        <path d="M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4" />
        <path d="M10 8l-4 4 4 4M6 12h9" />
    </>
);

function Glyph({ children }: { children: React.ReactNode }) {
    return (
        <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            // 20px, which is 211's. The menu item shrinks any svg
            // without a size class of its own to 16
            // (components/ui/dropdown-menu.tsx), and the way out is in
            // that rule: say the size.
            className="size-5 flex-none"
        >
            {children}
        </svg>
    );
}

// 48px, a 12px radius, an icon then the label: the same row whether it
// is a menu item, a link in the sheet or the Sign out button.
const ROW =
    "flex min-h-12 items-center gap-3 rounded-[12px] px-3 py-0 text-[15.5px] font-semibold text-brand-ink hover:bg-brand-ink/5 focus-visible:bg-brand-ink/5 focus-visible:outline-none data-highlighted:bg-brand-ink/5";

const PANEL = "flex flex-col border-2 border-brand-ink bg-[#FBF8F1] p-2.5";

export function AvatarMenu({
    user,
    signOutRedirect,
}: {
    user: UserProfile;
    // Where signing out leaves them. An offer and a place read the
    // same signed out, so they stay; a page behind the gate cannot
    // keep them.
    signOutRedirect: string;
}) {
    const unread = useUnreadNotifications(user.id);
    const beside = useMediaQuery("(min-width: 1024px)");
    const [open, setOpen] = useState(false);
    // What's new, over whatever page this menu was opened from (229).
    const [whatsNew, setWhatsNew] = useState(false);
    const avatar = useRef<HTMLButtonElement | null>(null);

    const label =
        unread > 0
            ? `Your account, ${user.displayName}, ${unread} unread ${unread === 1 ? "notification" : "notifications"}`
            : `Your account, ${user.displayName}`;

    const circle = (
        <>
            <UserAvatar src={user.avatarUrl} initials={user.initials} size={42} tone="paper" />

            {/* The dot says there is something; the menu says how many.
                Nothing is drawn until the count arrives, so it never
                appears and then goes. */}
            {unread > 0 && (
                <span
                    aria-hidden="true"
                    data-slot="unread-dot"
                    className="absolute -right-0.5 -top-0.5 size-3 rounded-[999px] bg-brand-accent shadow-[0_0_0_2px_#151412]"
                />
            )}
        </>
    );

    // The one hand-drawn control here: 52px with a lime ring, and the
    // ink lifting under a cursor or while the menu is open. No variant
    // expresses "open", and the dot has to sit on the edge of it.
    const TRIGGER =
        "relative flex size-[52px] shrink-0 cursor-pointer items-center justify-center rounded-[999px] border-2 border-brand-accent bg-transparent hover:bg-brand-paper/10 data-popup-open:bg-brand-paper/10 data-[popup-open]:bg-brand-paper/10 outline-none focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-paper";

    // A sheet up from the foot of a phone and a dropdown where there is
    // room, which is the pattern the filters and the places search
    // already use (components/filter-drawer.tsx).
    if (!beside) {
        return (
            <>
                <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger ref={avatar} aria-label={label} className={TRIGGER}>
                    {circle}
                </DialogTrigger>

                {/* Up from the foot, square at the bottom because there
                    is no edge to round against. */}
                <DialogContent
                    showCloseButton={false}
                    className={`bottom-0 left-0 right-0 top-auto w-full max-w-none translate-x-0 translate-y-0 gap-0 rounded-[26px_26px_0_0] ${PANEL}`}
                >
                    <DialogTitle className="sr-only">Your account</DialogTitle>
                    <Rows
                        user={user}
                        unread={unread}
                        signOutRedirect={signOutRedirect}
                        onGo={() => setOpen(false)}
                        onOpenPanel={() => setWhatsNew(true)}
                    />
                </DialogContent>
                </Dialog>

                {whatsNew && <WhatsNewPanel onClose={() => setWhatsNew(false)} returnFocus={() => avatar.current} />}
            </>
        );
    }

    return (
        <>
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger ref={avatar} aria-label={label} className={TRIGGER}>
                {circle}
            </DropdownMenuTrigger>

            <DropdownMenuContent
                align="end"
                sideOffset={8}
                className={`w-[300px] rounded-[22px] ${PANEL}`}
            >
                <Rows
                    user={user}
                    unread={unread}
                    signOutRedirect={signOutRedirect}
                    asMenu
                    onGo={() => setOpen(false)}
                    onOpenPanel={() => setWhatsNew(true)}
                />
            </DropdownMenuContent>
        </DropdownMenu>

        {whatsNew && <WhatsNewPanel onClose={() => setWhatsNew(false)} returnFocus={() => avatar.current} />}
        </>
    );
}

// The same list in both shapes, so there is one place to change a row.
// asMenu: inside the dropdown, where every row has to be a menu item
// or the arrow keys move nothing and the panel itself takes the focus.
// The sheet is a dialog, which traps focus and tabs through plain
// links, so there it would be a role that lies.
function Rows({
    user,
    unread,
    signOutRedirect,
    onGo,
    onOpenPanel,
    asMenu = false,
}: {
    user: UserProfile;
    unread: number;
    signOutRedirect: string;
    onGo: () => void;
    onOpenPanel?: () => void;
    asMenu?: boolean;
}) {
    const { signOut, isSigningOut, error } = useSignOut(signOutRedirect);
    // Scoped to this person inside the hook, which is the thing
    // docs/ACCOUNT-MENU.md says to check: a member may read the whole
    // team, and without it somebody on a team inherits the owner's
    // menu.
    const { shops, isLoading } = useMyShops();
    // The admin area carries no header of its own, so this menu is an
    // admin's only way back into it from the rest of the site.
    const isAdmin = useIsPlatformAdmin();

    const groups = accountMenu({ shops, isAdmin });

    return (
        <div className="flex flex-col">
            <div className="flex flex-col gap-0.5 px-3 pb-2.5 pt-2">
                <span className="font-heading text-[18px] font-extrabold tracking-[-0.3px] text-brand-ink">
                    {user.displayName}
                </span>
                <span className="truncate text-[14px] text-brand-muted">{user.email}</span>
            </div>

            {/* Until the places are in, nobody's rows are drawn. An
                owner watching a customer menu grow a place group under
                them is the first bug on docs/ACCOUNT-MENU.md's list,
                so the shape is held instead and nothing moves. */}
            {isLoading ? (
                <Waiting />
            ) : (
                groups.map((group, index) => (
                    <div key={group.label ?? index} className="flex flex-col">
                        <Divider />

                        {group.label && (
                            <span className="px-3 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-[1px] text-[#6B665D]">
                                {group.label}
                            </span>
                        )}

                        {group.rows.map((row) => (
                            <Row
                                key={row.href}
                                row={row}
                                unread={unread}
                                asMenu={asMenu}
                                onGo={onGo}
                                onOpenPanel={onOpenPanel}
                            />
                        ))}

                        {/* Why this group is one row long. Not a link,
                            and not pressable (mockup 211). */}
                        {group.note && (
                            <span className="px-3 pb-2 pt-1 text-[13.5px] leading-[1.4] text-brand-muted">
                                {group.note}
                            </span>
                        )}

                        {/* Sign out closes the account group, with no
                            line above it (211). */}
                        {index === groups.length - 1 && (
                            <button
                                type="button"
                                disabled={isSigningOut}
                                onClick={signOut}
                                className={`${ROW} cursor-pointer text-left`}
                            >
                                <Glyph>{SIGN_OUT}</Glyph>
                                <span className="flex-1">
                                    {isSigningOut ? "Signing out…" : "Sign out"}
                                </span>
                            </button>
                        )}
                    </div>
                ))
            )}

            {/* One control went wrong, so it is said under that control
                rather than in a banner (docs/restyle/DESIGN.md). The
                same words and the same kind as the account menu's. */}
            {error && (
                <AlertFieldError id="avatar-menu-error" className="px-3 pb-1">
                    {error}
                </AlertFieldError>
            )}
        </div>
    );
}

function Row({
    row,
    unread,
    asMenu,
    onGo,
    onOpenPanel,
}: {
    row: MenuRow;
    unread: number;
    asMenu: boolean;
    onGo: () => void;
    // What's new opens over the page rather than sending anybody to
    // another area (229). The href stays, so without JavaScript the
    // row is still a link to the full list.
    onOpenPanel?: () => void;
}) {
    const opensPanel = Boolean(onOpenPanel) && row.href === "/notifications";

    function press(event: React.MouseEvent) {
        if (!opensPanel) {
            onGo();
            return;
        }

        event.preventDefault();
        onGo();
        onOpenPanel?.();
    }

    const inside = (
        <>
            <Glyph>{GLYPHS[row.icon]}</Glyph>

            <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span>{row.label}</span>
                {row.note && (
                    <span className="truncate text-[13px] font-medium text-brand-muted">
                        {row.note}
                    </span>
                )}
            </span>

            {row.state && (
                <span
                    className={`rounded-[999px] px-2 py-[3px] text-[12px] font-semibold whitespace-nowrap text-brand-ink ${
                        row.state === "live" ? "bg-brand-accent" : "bg-[#E8E2D3]"
                    }`}
                >
                    {row.state === "live" ? "Live" : "Still setting up"}
                </span>
            )}

            {row.unread && unread > 0 && (
                <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-[999px] bg-brand-ink px-1.5 text-[12px] font-bold text-brand-paper">
                    {unread > 99 ? "99+" : unread}
                </span>
            )}
        </>
    );

    return asMenu ? (
        <DropdownMenuItem render={<Link href={row.href} />} onClick={press} className={ROW}>
            {inside}
        </DropdownMenuItem>
    ) : (
        <Link href={row.href} onClick={press} className={ROW}>
            {inside}
        </Link>
    );
}

// Three rows' worth of nothing, the height the real ones will be.
function Waiting() {
    return (
        <div aria-hidden="true" className="flex flex-col">
            <Divider />
            {[0, 1, 2].map((row) => (
                <span key={row} className="flex min-h-12 items-center px-3">
                    <span className="h-[11px] w-1/2 rounded-[999px] bg-brand-ink/10" />
                </span>
            ))}
        </div>
    );
}

function Divider() {
    return <div aria-hidden="true" className="mx-3 my-1.5 border-t border-[#CFC8B8]" />;
}

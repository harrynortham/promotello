"use client";

import Link from "next/link";
import { AlertFieldError } from "@/components/ui/alert";
import { WhatsNewPanel } from "@/components/site/whats-new-panel";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import {
    FiAward,
    FiBell,
    FiBriefcase,
    FiCamera,
    FiExternalLink,
    FiGrid,
    FiHelpCircle,
    FiLogOut,
    FiSettings,
    FiShield,
    FiTag,
} from "react-icons/fi";
import type { IconType } from "react-icons";

import { accountMenu, type MenuReader } from "@/lib/account-menu";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { UserProfile } from "@/lib/user-profile";
import { createClient } from "@/utils/supabase/client";
import { useRunsABusiness } from "./use-runs-a-business";
import { useUnreadNotifications } from "./use-unread-notifications";
import { UserAvatar } from "./user-avatar";

type AccountLink = {
    label: string;
    href: string;
    icon: IconType;
    // Shown only to somebody who runs a business. A customer who signed
    // up to claim an offer has no business dashboard to go to, and a
    // link to one reads as something they have forgotten to set up.
    needsBusiness?: boolean;
    // Carries the unread count at the right of the row.
    unread?: boolean;
};

// The same account links everywhere, so users always know where to find
// them. Each inner array is a group with a divider between: what you came
// for first, then the other side of the marketplace, then your account.
const accountLinks = {
    customer: [
        [
            { label: "Dashboard", href: "/dashboard", icon: FiGrid },
            { label: "Offers", href: "/dashboard/offers", icon: FiTag },
            { label: "Stamp cards", href: "/dashboard/stamp-cards", icon: FiAward },
        ],
        [{ label: "Business dashboard", href: "/business/dashboard", icon: FiBriefcase, needsBusiness: true }],
        [
            { label: "What's new", href: "/notifications", icon: FiBell, unread: true },
            { label: "Account settings", href: "/account", icon: FiSettings },
        ],
    ],
    // In the business dashboard, the customer side is one link, not three.
    // It leads to the front of Promotello rather than to the customer
    // dashboard: somebody leaving the business side is going to look at
    // what their customers see.
    business: [
        [{ label: "Business dashboard", href: "/business/dashboard", icon: FiBriefcase }],
        [{ label: "My stamp cards and offers", href: "/dashboard", icon: FiAward }],
        [
            { label: "What's new", href: "/notifications", icon: FiBell, unread: true },
            { label: "Account settings", href: "/account", icon: FiSettings },
        ],
    ],
} satisfies Record<string, AccountLink[][]>;

export type AccountArea = keyof typeof accountLinks;

// The icon each row of the five-situation menu wears. Named by what
// the row is for rather than by the glyph, so the set can change
// without the names becoming lies (lib/account-menu.ts).
const rowIcons = {
    home: FiGrid,
    dashboard: FiGrid,
    page: FiExternalLink,
    card: FiAward,
    tag: FiTag,
    bell: FiBell,
    account: FiSettings,
    help: FiHelpCircle,
    scan: FiCamera,
    places: FiBriefcase,
    admin: FiShield,
} as const;

// Platform admins also get a link to /admin. The check runs once per menu
// and only grants a link: /admin itself enforces access.
// Shared with the dashboard's account menu, which offers the same
// door. /admin enforces access either way.
export function useIsPlatformAdmin() {
    const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
        let isMounted = true;

        createClient()
            .rpc("is_platform_admin")
            .then(({ data }) => {
                if (isMounted) setIsAdmin(data === true);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    return isAdmin;
}

// Shared with the dashboard's own account menu, so there is one
// sign-out and one place its errors are handled.
export function useSignOut(redirectTo: string) {
    const router = useRouter();
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [error, setError] = useState("");

    async function signOut() {
        if (isSigningOut) return;

        setIsSigningOut(true);
        setError("");

        const { error: signOutError } = await createClient().auth.signOut();

        if (signOutError) {
            setError("We couldn’t sign you out. Please try again.");
            setIsSigningOut(false);
            return;
        }

        router.push(redirectTo);
        router.refresh();
    }

    return { signOut, isSigningOut, error };
}

// An icon in its own tile, which picks up the brand's coral as the row is
// hovered or keyboard-focused. Plain icons beside text read as clutter at
// this size; a tile gives the column some rhythm.
function MenuIcon({ icon: Icon }: { icon: IconType }) {
    return (
        <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-ink/[0.06] text-brand-ink/70 transition-colors group-focus/dropdown-menu-item:bg-brand-accent/10 group-focus/dropdown-menu-item:text-brand-accent-text"
        >
            <Icon className="size-4" />
        </span>
    );
}

// Avatar button with a dropdown of account links, for desktop headers.
export function UserMenu({
    user,
    signOutRedirect = "/",
    area = "customer",
    dashboard = null,
    myPage = null,
    situation = null,
    look,
}: {
    user: UserProfile;
    area?: AccountArea;
    signOutRedirect?: string;
    // The marketing header puts the two things somebody signed in
    // came for at the top of this menu
    // (docs/restyle/mockups/120). Nothing else passes them, so the
    // customer, business and admin menus are unchanged.
    dashboard?: { label: string; href: string } | null;
    myPage?: string | null;
    // Who is reading, for the five-situation menu. Passing it turns
    // the list below into that menu.
    situation?: MenuReader | null;
    // How the trigger is drawn. "ring" is the marketing header's
    // avatar: a lime ring round a paper circle, standing on its own
    // (docs/restyle/mockups/120). "inline" is the name and address
    // with a small avatar beside them.
    //
    // It used to be inferred from `dashboard`, which happened to
    // correlate while only two headers existed. On a third -- an ink
    // page passing no dashboard -- that gave an ink circle on ink and
    // initials floating in the dark, so the caller says instead.
    look?: "ring" | "inline";
}) {
    const { signOut, isSigningOut, error } = useSignOut(signOutRedirect);
    const isAdmin = useIsPlatformAdmin();
    const runsABusiness = useRunsABusiness();
    const unread = useUnreadNotifications(user.id);
    // What's new, over whatever page this menu was opened from (229).
    const [whatsNew, setWhatsNew] = useState(false);
    const avatar = useRef<HTMLButtonElement | null>(null);

    // A group that empties out goes with its divider, rather than
    // leaving a line with nothing under it.
    // The marketing header asks for the menu in docs/ACCOUNT-MENU.md:
    // five situations, built by lib/account-menu.ts and unit-tested
    // there, because the cases that are not your own account are the
    // ones that go wrong. Everywhere else keeps the list it had.
    const situational = situation ? accountMenu(situation) : null;
    const ringed = look ? look === "ring" : Boolean(dashboard);

    const top: AccountLink[] = [
        ...(dashboard ? [{ label: "My dashboard", href: dashboard.href, icon: FiGrid }] : []),
        ...(myPage ? [{ label: "View my page", href: myPage, icon: FiExternalLink }] : []),
    ];

    // On the marketing header, somebody who runs a shop gets the
    // business list -- their dashboard, then one way across to the
    // customer side -- rather than the customer's three screens with a
    // business link buried under them
    // (docs/restyle/mockups/120). Without a shop the customer list is
    // the right one, and nothing above it changes.
    const list = dashboard && runsABusiness ? accountLinks.business : accountLinks[area];

    // The list below the top group, with anything the top group has
    // already said taken out: "My dashboard" is the same door as
    // "Business dashboard", named for the person reading rather than
    // for us. Only the list is filtered -- with several shops the top
    // one points at the chooser too, and dropping it would leave no
    // dashboard at all.
    // Matched by where it goes and by what it is. With one shop "My
    // dashboard" points at that shop rather than the chooser, so the
    // href alone does not catch the row it replaces.
    const taken = new Set([...top.map((link) => link.href), ...(top.length ? ["/business/dashboard"] : [])]);

    const groups = [
        top,
        ...(list as AccountLink[][]).map((group) =>
            group.filter(
                (link) =>
                    (!link.needsBusiness || runsABusiness) && !taken.has(link.href),
            ),
        ),
    ].filter((group) => group.length > 0);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                ref={avatar}
                render={
                    <Button
                        type="button"
                        // The avatar is in the ink marketing header and
                        // on cream elsewhere, so it is the one button
                        // whose variant is a question about the page.
                        variant={ringed ? "quietOnInk" : "quiet"}
                        aria-label={
                            unread > 0
                                ? `Open account menu for ${user.displayName}, ${unread} unread ${unread === 1 ? "notification" : "notifications"}`
                                : `Open account menu for ${user.displayName}`
                        }
                        className={
                            ringed
                                // The marketing header: a lime ring
                                // round a paper circle, the height of
                                // the button beside it
                                // (docs/restyle/mockups/120).
                                ? "size-[52px] shrink-0 cursor-pointer rounded-full border-2 border-brand-accent bg-transparent p-0 hover:bg-brand-paper/10"
                                : "h-auto cursor-pointer gap-3 rounded-full px-2 py-1.5 data-popup-open:bg-brand-ink/[0.06]"
                        }
                    />
                }
            >
                {/* Only where there is room beside the navigation, which
                    is centred: at narrower widths the avatar stands
                    alone. And never on the marketing header, where a
                    button sits beside it and the name and address
                    crowd in behind it -- mockup 120 is the avatar on
                    its own. Also: that text is ink-coloured, and the
                    marketing header is ink. */}
                <span className={`hidden min-w-0 text-right ${ringed ? "" : "xl:block"}`}>
                    <span className="block max-w-40 truncate text-sm font-semibold text-brand-ink">
                        {user.displayName}
                    </span>
                    <span className="block max-w-40 truncate text-xs text-brand-ink/65">
                        {user.email}
                    </span>
                </span>

                {/* The dot says there is something, and the menu says
                    how many. Nothing is drawn until the count arrives,
                    so it never appears and then goes. The ring is the
                    header's own background, so it reads against a
                    photograph as well as a plain tile. */}
                <span className="relative flex">
                    <UserAvatar
                        src={user.avatarUrl}
                        initials={user.initials}
                        size={ringed ? 42 : 36}
                        tone={ringed ? "paper" : "ink"}
                    />

                    {unread > 0 && (
                        <span
                            aria-hidden="true"
                            data-slot="unread-dot"
                            className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-brand-accent ring-2 ring-background"
                        />
                    )}
                </span>
            </DropdownMenuTrigger>

            <DropdownMenuContent
                align="end"
                sideOffset={8}
                className="w-72 max-w-[calc(100vw-2rem)] border-brand-ink/10 bg-brand-paper"
            >
                {/* Who you're signed in as. The panel is the cream now, so
                    this is a rule under the name rather than a tile of
                    the same colour on white (mockup 123). */}
                <div className="mb-1.5 flex min-w-0 items-center gap-3 border-b border-brand-ink/15 px-2 pb-3 pt-1">
                    <UserAvatar src={user.avatarUrl} initials={user.initials} size={40} />

                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-brand-ink">
                            {user.displayName}
                        </p>
                        <p className="truncate text-xs text-brand-ink/60">{user.email}</p>
                    </div>
                </div>

                {situational
                    ? situational.map((group, index) => (
                          <Fragment key={group.label ?? String(index)}>
                              {index > 0 && <DropdownMenuSeparator />}

                              {group.label && (
                                  <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-ink/50">
                                      {group.label}
                                  </p>
                              )}

                              <DropdownMenuGroup>
                                  {group.rows.map((row) => (
                                          <DropdownMenuItem
                                              key={row.href}
                                              render={<Link href={row.href} />}
                                              // The situational menu's
                                              // rows (the five in
                                              // docs/ACCOUNT-MENU.md).
                                              // What's new opens over
                                              // the page here too; the
                                              // group below is the
                                              // other way these rows
                                              // are drawn.
                                              onClick={(event) => {
                                                  if (row.href !== "/notifications") return;

                                                  event.preventDefault();
                                                  setWhatsNew(true);
                                              }}
                                          >
                                              <MenuIcon icon={rowIcons[row.icon]} />

                                              <span className="flex min-w-0 flex-col">
                                                  <span className="truncate">{row.label}</span>
                                                  {row.note && (
                                                      <span className="truncate text-xs text-brand-ink/55">
                                                          {row.note}
                                                      </span>
                                                  )}
                                              </span>

                                              {row.unread && unread > 0 && (
                                                  <span
                                                      data-slot="unread-count"
                                                      className="ml-auto rounded-full bg-brand-accent px-2 py-0.5 text-xs font-semibold text-brand-on-accent"
                                                  >
                                                      {unread > 9 ? "9+" : unread}
                                                  </span>
                                              )}
                                          </DropdownMenuItem>
                                  ))}

                                  {group.note && (
                                      <p className="px-3 py-2 text-xs text-brand-ink/55">
                                          {group.note}
                                      </p>
                                  )}

                                  {index === situational.length - 1 && isAdmin && (
                                      <DropdownMenuItem render={<Link href="/admin" />}>
                                          <MenuIcon icon={FiShield} />
                                          Platform admin
                                      </DropdownMenuItem>
                                  )}
                              </DropdownMenuGroup>
                          </Fragment>
                      ))
                    : groups.map((group, index) => (
                    <Fragment key={group[0].href}>
                        {index > 0 && <DropdownMenuSeparator />}

                        <DropdownMenuGroup>
                            {group.map((link) => (
                                <DropdownMenuItem
                                    key={link.href}
                                    render={<Link href={link.href} />}
                                    // What's new opens over the page
                                    // rather than sending anybody
                                    // somewhere else (229). The href
                                    // stays for a browser with no
                                    // JavaScript.
                                    onClick={(event) => {
                                        if (link.href !== "/notifications") return;

                                        event.preventDefault();
                                        setWhatsNew(true);
                                    }}
                                >
                                    <MenuIcon icon={link.icon} />
                                    {link.label}

                                    {link.unread && unread > 0 && (
                                        <span
                                            data-slot="unread-count"
                                            className="ml-auto rounded-full bg-brand-accent px-2 py-0.5 text-xs font-semibold text-brand-on-accent"
                                        >
                                            {unread > 9 ? "9+" : unread}
                                        </span>
                                    )}
                                </DropdownMenuItem>
                            ))}

                            {/* Admins get their link with the account ones. */}
                            {index === groups.length - 1 && isAdmin && (
                                <DropdownMenuItem render={<Link href="/admin" />}>
                                    <MenuIcon icon={FiShield} />
                                    Platform admin
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuGroup>
                    </Fragment>
                ))}

                <DropdownMenuSeparator />

                <DropdownMenuGroup>
                    <DropdownMenuItem disabled={isSigningOut} onClick={signOut}>
                        <MenuIcon icon={FiLogOut} />
                        {isSigningOut ? "Signing out…" : "Sign out"}
                    </DropdownMenuItem>
                </DropdownMenuGroup>

                {error && (
                    <AlertFieldError id="user-menu-error" className="px-3 pb-2">
                        {error}
                    </AlertFieldError>
                )}
            </DropdownMenuContent>

            {whatsNew && <WhatsNewPanel onClose={() => setWhatsNew(false)} returnFocus={() => avatar.current} />}
        </DropdownMenu>
    );
}

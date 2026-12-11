"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
    FiChevronDown,
    FiChevronUp,
    FiMoreVertical,
    FiBookOpen,
    FiCalendar,
    FiCheck,
    FiClock,
    FiCopy,
    FiGift,
    FiGlobe,
    FiImage,
    FiLink,
    FiMapPin,
    FiMessageCircle,
    FiPhone,
    FiStar,
    FiUsers,
    FiVolume2,
} from "react-icons/fi";

import { Switch } from "@/components/ui/switch";
import { canMove, droppedOn, moved, noticeShowing, type BioKind, type BioSection } from "@/lib/bio-sections";
import { PlacePage, rightNow, type PlacePageProps } from "@/components/place-page";
import { CoverPhotoPanel, type CoverPhoto } from "@/components/cover-photo-panel";
import { addLink, moveLink, removeLink, saveArrangement, saveBioDetails } from "./actions";
import { Alert, AlertDescription } from "@/components/ui/alert";

// Arranging the bio page.
//
// The thing this screen is not: a second place to write their opening
// hours. Nearly everything here already has a home in the dashboard,
// and a row that let them edit it again would be two sources of the
// same truth. So each row says what it will show and sends them to
// where that lives. What is genuinely only on this page -- the order,
// what is switched on, their own links and the notice -- is editable
// right here.


// Every value below is mockup 59's or 149's, not a token: the two
// agree on all of it except the gap inside a row, which is 12px on
// the desktop and 8px on the phone.

const PANEL = "flex flex-col gap-4 rounded-[24px] bg-[#24221F] p-6";

// min-height 64px, border-top 1px #3A3731, padding 4px 0.
const ROW = "flex min-h-16 items-center gap-2 border-t border-[#3A3731] py-1 sm:gap-3";

// A link row wraps, because a url is longer than a name.
const LINK_ROW =
    "flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#3A3731] py-1.5";



const QUIET_LINK =
    "inline-flex min-h-11 shrink-0 items-center text-[14px] font-semibold text-[#F4F0E6] underline underline-offset-4";





// 52 high, radius 14, paper on ink.
const FIELD =
    "h-[52px] w-full rounded-[14px] bg-[#F4F0E6] px-4 text-[16px] text-[#151412] placeholder:text-[#151412]/45";

const FIELD_LABEL = "text-[14px] font-semibold text-[#F4F0E6]";

const PANEL_NOTE = "text-[15px] leading-[1.5] text-[#D9D4C8]";

function Panel({ children }: { children: React.ReactNode }) {
    return <section className={PANEL}>{children}</section>;
}

function PanelHeading({ children, id }: { children: React.ReactNode; id?: string }) {
    return (
        <h2 id={id} className="font-heading text-[18px] font-extrabold tracking-[-0.4px] text-[#F4F0E6]">
            {children}
        </h2>
    );
}

// 56 by 30 with a 24px knob, 3px in from whichever end it is at.
// Drawn rather than taken from the Switch primitive, which is a
// different size and a different colour on this screen.
function PageSwitch({
    on,
    disabled,
    label,
    onChange,
}: {
    on: boolean;
    disabled?: boolean;
    label: string;
    onChange: (on: boolean) => void;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!on)}
            className="h-11 w-14 shrink-0 py-[7px] disabled:opacity-50"
        >
            <span
                className={`relative block h-[30px] w-14 rounded-full ${on ? "bg-[#C8F53C]" : "bg-[#4A463F]"}`}
            >
                <span
                    className={`absolute top-[3px] size-6 rounded-full ${
                        on ? "left-[29px] bg-[#151412]" : "left-[3px] bg-[#A8A39A]"
                    }`}
                />
            </span>
        </button>
    );
}

// The six dots at the left of every row: where you take hold of it.
// The row itself carries the drag, so the dots stay decoration as far
// as the screen reader is concerned -- the arrows beside them are the
// reachable way to do the same thing, and they are what a keyboard
// uses.
function DragDots() {
    return (
        <span aria-hidden="true" className="flex w-6 shrink-0 cursor-grab justify-center text-[#A8A39A] active:cursor-grabbing">
            <FiMoreVertical className="size-4" />
            <FiMoreVertical className="-ml-2 size-4" />
        </span>
    );
}


export function PageEditor({
    businessId,
    businessName,
    bioUrl,
    bioLabel,
    initialSections,
    rows,
    links,
    notice,
    noticeUntil,
    accent,
    previewPage,
    cover,
    previewOffers,
    previewCard,
    previewAddress,
    previewDirections,
    previewMapUrl,
    previewWhere,
    previewPageUrl,
    previewHandle,
    taps,
    linkTaps,
}: {
    businessId: string;
    businessName: string;
    bioUrl: string;
    // The address as a person would say it, without the
    // scheme or the www: mockup 149 shows promotello.com/@handle.
    bioLabel: string;
    initialSections: BioSection[];
    rows: Record<string, { note: string; edit?: string; editLabel?: string; locked?: string; empty?: boolean }>;
    links: { id: string; label: string; url: string }[];
    notice: string;
    noticeUntil: string;
    // Not edited here any more -- that moved to Business profile --
    // but the preview still draws the page in it.
    accent: string;
    // A live offer is held at the top and nothing may be dragged over
    // it, which is what the Offers row promises.
    // Everything the real page needs, so the preview is that page and
    // not a drawing of it. Nothing here is edited on this screen.
    previewPage: PlacePageProps["page"];
    // The first photo, which is the cover.
    cover: CoverPhoto | null;
    previewOffers: PlacePageProps["offers"];
    previewCard: PlacePageProps["card"];
    previewAddress: string[];
    previewDirections: string | null;
    // The map on the real page, built where the key is.
    previewMapUrl: string | null;
    previewWhere: string;
    previewPageUrl: string;
    previewHandle: string;
    taps: Record<string, number>;
    // Per link of their own, counted over the same week.
    linkTaps: Record<string, number>;
}) {
    const router = useRouter();
    const [sections, setSections] = useState(initialSections);
    // The row in somebody's hand, and the row under it.
    const [dragging, setDragging] = useState<string | null>(null);
    const [over, setOver] = useState<string | null>(null);
    const [saving, startSaving] = useTransition();
    const [problem, setProblem] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const icons: Record<BioKind, typeof FiGift> = {
        notice: FiVolume2,
        offers: FiGift,
        stamp_card: FiGift,
        links: FiLink,
        booking: FiCalendar,
        menu: FiBookOpen,
        hours: FiClock,
        find_us: FiMapPin,
        call: FiPhone,
        whatsapp: FiMessageCircle,
        website: FiGlobe,
        review: FiStar,
        photos: FiImage,
        socials: FiUsers,
    };

    const names: Record<BioKind, string> = {
        notice: "A notice",
        offers: "Your offers",
        stamp_card: "Your stamp card",
        links: "Your own links",
        booking: "Book with us",
        menu: "See the menu",
        hours: "Opening hours",
        find_us: "Find us",
        call: "Call us",
        whatsapp: "WhatsApp",
        website: "Your website",
        review: "Leave us a review",
        photos: "Photos",
        socials: "Social links",
    };

    // Saved on every change rather than behind a Save button: this is a
    // list of switches and an order, and a page that quietly forgets
    // what you dragged is worse than one that saves too often.
    function commit(next: BioSection[]) {
        setSections(next);
        setProblem(null);

        startSaving(async () => {
            const result = await saveArrangement(businessId, next);
            if (result.error) setProblem(result.error);
            else router.refresh();
        });
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(bioUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    }

    return (
        // Mockups 59 and 149. Four panels and nothing else: the
        // preview column and the colour panel that used to sit here
        // are gone, and so is the save button at the top -- the order
        // and the switches save as you change them.
        // Two equal columns filling the width, the same shape the
        // offers page uses beside it: wrap, 32 apart, each wanting
        // 380. 11 Dec 2026, over mockup 59, which draws the editor at
        // 549 and the preview at 380 and so leaves the page 953 wide
        // whatever the screen. One column below the breakpoint, where
        // "See my page" takes the preview's place.
        <div className="flex flex-wrap items-start gap-x-8 gap-y-6">
        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
            <Panel>
                <PanelHeading>Your link</PanelHeading>

                <div className="flex flex-wrap items-center gap-2">
                    {/* The address sits in a field of its own: ink on
                        ink, 52 high, radius 14. It is the thing they
                        came to copy.
                        
                        It asks for 240 before anything else gets a
                        say, so a narrow column drops the buttons
                        underneath instead of squeezing the address
                        down to a few characters. */}
                    <span className="flex h-[52px] min-w-[180px] flex-1 basis-[240px] items-center truncate rounded-[14px] bg-[#151412] px-4 text-[16px] font-semibold text-[#F4F0E6]">
                        {bioLabel}
                    </span>

                    {/* The pair wraps together: one above and one
                        below would read as two different things. */}
                    <div className="flex flex-none gap-2">
                        <Button type="button" variant="onInk" size="sm" onClick={copy}>
                            {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
                            {copied ? "Copied" : "Copy"}
                        </Button>

                        <Button
                            variant="onInk"
                            size="sm"
                            nativeButton={false}
                            render={
                                <a href={bioUrl} target="_blank" rel="noopener noreferrer" />
                            }
                        >
                            Open it
                        </Button>
                    </div>
                </div>

                <p className="text-[13px] text-[#A8A39A]">
                    The address itself, your colour and your contact details are in Business
                    profile.
                </p>
            </Panel>

            {/* Between the link and what's on the page: the thing
                at the very top of it (mockups 59 and 149). */}
            <CoverPhotoPanel businessId={businessId} cover={cover} />

            <Panel>
                <div className="flex items-center justify-between gap-3">
                    <PanelHeading id="sections-heading">
                        What&apos;s on it, and in what order
                    </PanelHeading>

                    {/* "Saving…" while it is in flight, "Saved" after.
                        There is no button: this is the only thing that
                        tells them it went anywhere. */}
                    <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-[#A8A39A]">
                        {!saving && <FiCheck aria-hidden="true" className="size-4 text-[#C8F53C]" />}
                        {saving ? "Saving…" : "Saved"}
                    </span>
                </div>

                <p className={PANEL_NOTE}>
                    Use the arrows or drag to change the order. Switch off anything you don&apos;t
                    want. It saves as you go.
                </p>

                {problem && (
                    <Alert kind="error">
                        <AlertDescription>{problem}</AlertDescription>
                    </Alert>
                )}

                <ul aria-labelledby="sections-heading" className="flex flex-col">
                    {sections.map((section, index) => {
                        const row = rows[section.kind] ?? { note: "" };
                        const count = taps[section.kind] ?? 0;
                        const name = names[section.kind];

                        // A row that cannot show yet is listed off
                        // and dimmed, with the reason where its
                        // description goes. Switching it on would put
                        // nothing on the page.
                        const waiting = Boolean(row.empty);

                        return (
                            <li
                                key={section.kind}
                                // Dragging a row is the other half of
                                // what the copy above promises. The
                                // arrows do the same thing and are
                                // what a keyboard reaches, so nothing
                                // here is the only way in.
                                draggable
                                onDragStart={(event) => {
                                    setDragging(section.kind);
                                    event.dataTransfer.effectAllowed = "move";
                                }}
                                onDragEnd={() => {
                                    setDragging(null);
                                    setOver(null);
                                }}
                                onDragOver={(event) => {
                                    if (!dragging || dragging === section.kind) return;
                                    event.preventDefault();
                                    setOver(section.kind);
                                }}
                                onDragLeave={() => setOver((row) => (row === section.kind ? null : row))}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    if (dragging && dragging !== section.kind) {
                                        commit(droppedOn(sections, dragging as typeof section.kind, section.kind));
                                    }
                                    setDragging(null);
                                    setOver(null);
                                }}
                                className={`${ROW} ${waiting ? "opacity-55" : ""} ${
                                    dragging === section.kind ? "opacity-40" : ""
                                } ${over === section.kind ? "outline-2 outline-offset-2 outline-[#C8F53C]" : ""}`}
                            >
                                <DragDots />

                                <span className="flex shrink-0 flex-col">
                                    <Button
                                        type="button"
                                        variant="quietOnInk"
                                        size="icon-sm"
                                        aria-label={`Move ${name} up`}
                                        disabled={!canMove(sections, section.kind, -1) || saving}
                                        onClick={() =>
                                            commit(moved(sections, section.kind, -1))
                                        }
                                        >
                                            <FiChevronUp aria-hidden="true" className="size-4" />
                                        </Button>
                                    <Button
                                        type="button"
                                        variant="quietOnInk"
                                        size="icon-sm"
                                        aria-label={`Move ${name} down`}
                                        disabled={!canMove(sections, section.kind, 1) || saving}
                                        onClick={() =>
                                            commit(moved(sections, section.kind, 1))
                                        }
                                        >
                                            <FiChevronDown aria-hidden="true" className="size-4" />
                                        </Button>
                                </span>

                                <span className="flex min-w-0 flex-1 flex-col">
                                    <span className="text-[16px] font-semibold text-[#F4F0E6]">{name}</span>
                                    <span className="truncate text-[13px] text-[#A8A39A]">
                                        {row.locked ?? row.note}
                                    </span>
                                </span>

                                {count > 0 && (
                                    <span className="shrink-0 text-[13px] text-[#A8A39A]">
                                        {count} {count === 1 ? "tap" : "taps"}
                                    </span>
                                )}

                                {row.edit && (
                                    <Link href={row.edit} className={QUIET_LINK}>
                                        {/* "Add in profile" when the thing it
                                            needs is not there yet, so the row
                                            says where to go rather than
                                            offering to edit nothing. */}
                                        {row.editLabel ?? "Edit"}
                                    </Link>
                                )}

                                <PageSwitch
                                    on={section.enabled && !waiting}
                                    disabled={saving}
                                    label={`Show ${name}`}
                                    onChange={(on) =>
                                        commit(
                                            sections.map((item) =>
                                                item.kind === section.kind
                                                    ? { ...item, enabled: on }
                                                    : item,
                                            ),
                                        )
                                    }
                                />
                            </li>
                        );
                    })}
                </ul>
            </Panel>

            <LinksEditor businessId={businessId} links={links} linkTaps={linkTaps} />

            <DetailsEditor
                businessId={businessId}
                notice={notice}
                noticeUntil={noticeUntil}
            />

            {/* Width is the caller's; the look belongs to the variant. */}
            <Button
                variant="onInk"
                size="sm"
                nativeButton={false}
                className="w-full lg:hidden"
                render={<a href={bioUrl} target="_blank" rel="noopener noreferrer" />}
            >
                See my page
            </Button>
        </div>

        {/* Sticky on the column itself. It was on a div inside
            it, which is only as tall as its own content, so the
            preview scrolled away the moment the list of rows got
            longer than it -- which is always. */}
        <aside className="hidden min-w-0 flex-[1_1_380px] flex-col gap-3 lg:flex lg:sticky lg:top-6">
            <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#A8A39A]">
                Your page, live
            </span>

            {/* The real page, drawn from what is on screen rather
                than from what is saved: reorder a row or switch one
                off and this follows. It is the same component the
                route at /@handle renders. */}
            {/* flex, so the cover's top margin cannot collapse out
                through <main> and push the whole preview down: it
                left the rounded box empty at the top and the cream
                below it showing its own square corners. */}
            <div className="flex flex-col overflow-hidden rounded-[22px]">
                <PlacePage
                    business={previewPage}
                    page={previewPage}
                    mapUrl={previewMapUrl}
                    sections={sections}
                    accent={accent}
                    now={rightNow()}
                    offers={previewOffers}
                    card={previewCard}
                    cardClosedToNewMembers={false}
                    held={null}
                    links={links}
                    lines={previewAddress}
                    directions={previewDirections}
                    where={previewWhere}
                    notice={noticeShowing(notice, noticeUntil)}
                    noticeUntil={null}
                    justJoined={false}
                    viewer={null}
                    follow={null}
                    handle={previewHandle}
                    hours={previewPage.hours}
                    photos={previewPage.photos}
                    examples={null}
                    schema={[]}
                    pageUrl={previewPageUrl}
                    unclaimed={false}
                    tokenClaims={false}
                    onward={(href) => href}
                />
            </div>

            <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                This is the real page. It changes as you change things here.
            </p>

            <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                Taps are counted from Monday.
            </p>
        </aside>
        </div>
    );
}
function LinksEditor({
    businessId,
    links,
    linkTaps,
}: {
    businessId: string;
    links: { id: string; label: string; url: string }[];
    linkTaps: Record<string, number>;
}) {
    const router = useRouter();
    const [busy, startBusy] = useTransition();
    const [problem, setProblem] = useState<string | null>(null);

    function run(action: () => Promise<{ error?: string }>) {
        setProblem(null);
        startBusy(async () => {
            const result = await action();
            if (result.error) setProblem(result.error);
            else router.refresh();
        });
    }

    return (
        <Panel>
            <PanelHeading id="links-heading">Your own links</PanelHeading>

            {problem && (
                <Alert kind="error">
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            {links.length > 0 && (
                <ul aria-labelledby="links-heading" className="flex flex-col">
                    {links.map((link, index) => (
                        <li key={link.id} className={LINK_ROW}>
                            <span className="flex shrink-0 flex-col">
                                <Button
                                    type="button"
                                    variant="quietOnInk"
                                    size="icon-sm"
                                    aria-label={`Move ${link.label} up`}
                                    disabled={index === 0 || busy}
                                    onClick={() => run(() => moveLink(businessId, link.id, -1))}
                                    >
                                        <FiChevronUp aria-hidden="true" className="size-4" />
                                    </Button>
                                <Button
                                    type="button"
                                    variant="quietOnInk"
                                    size="icon-sm"
                                    aria-label={`Move ${link.label} down`}
                                    disabled={index === links.length - 1 || busy}
                                    onClick={() => run(() => moveLink(businessId, link.id, 1))}
                                    >
                                        <FiChevronDown aria-hidden="true" className="size-4" />
                                    </Button>
                            </span>

                            <span className="flex min-w-0 flex-1 flex-col">
                                <span className="text-[16px] font-semibold text-[#F4F0E6]">
                                    {link.label}
                                </span>
                                <span className="truncate text-[13px] text-[#A8A39A]">{link.url}</span>
                            </span>

                            {(linkTaps[link.id] ?? 0) > 0 && (
                                <span className="shrink-0 text-[13px] text-[#A8A39A]">
                                    {linkTaps[link.id]} {linkTaps[link.id] === 1 ? "tap" : "taps"}
                                </span>
                            )}

                            <Button
                                type="button"
                                variant="quietOnInk"
                                size="sm"
                                aria-label={`Remove ${link.label}`}
                                disabled={busy}
                                onClick={() => run(() => removeLink(businessId, link.id))}
                                >
                                Remove
                            </Button>
                        </li>
                    ))}
                </ul>
            )}

            <form
                action={(data: FormData) => run(() => addLink(businessId, data))}
                className="flex flex-col gap-3 border-t border-[#3A3731] pt-4"
            >
                {/* Two fields side by side above the breakpoint, each
                    under its own label, as mockup 59 draws them. */}
                <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="link-label" className={FIELD_LABEL}>
                            What it says
                        </label>
                        <input
                            id="link-label"
                            name="label"
                            maxLength={40}
                            placeholder="Order a wholesale bag"
                            className={FIELD}
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="link-url" className={FIELD_LABEL}>
                            Where it goes
                        </label>
                        <input
                            id="link-url"
                            name="url"
                            placeholder="yourplace.co.uk/wholesale"
                            className={FIELD}
                        />
                    </div>
                </div>

                <Button type="submit" variant="primary" size="sm" disabled={busy}>
                    Add it
                </Button>
            </form>
        </Panel>
    );
}

function DetailsEditor({
    businessId,
    notice,
    noticeUntil,
}: {
    businessId: string;
    notice: string;
    noticeUntil: string;
}) {
    const router = useRouter();
    const [busy, startBusy] = useTransition();
    const [problem, setProblem] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);

    function run(action: () => Promise<{ error?: string }>) {
        setProblem(null);
        setSaved(false);

        startBusy(async () => {
            const result = await action();

            if (result?.error) {
                setProblem(result.error);
                return;
            }

            setSaved(true);
            router.refresh();
        });
    }

    return (
        <Panel>
            <PanelHeading id="details-heading">A notice</PanelHeading>

            <p className={PANEL_NOTE}>
                One line at the top of your page. It comes down by itself after the date you
                pick.
            </p>

            {problem && (
                <Alert kind="error">
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <form
                action={(data: FormData) => run(() => saveBioDetails(businessId, data))}
                className="flex flex-col gap-3"
            >
                <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="notice" className={FIELD_LABEL}>
                            What do people need to know?
                        </label>
                        <input
                            id="notice"
                            name="notice"
                            defaultValue={notice}
                            maxLength={140}
                            placeholder="Closed this Sunday for a wedding"
                            className={FIELD}
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="noticeUntil" className={FIELD_LABEL}>
                            Up until
                        </label>
                        <input
                            id="noticeUntil"
                            name="noticeUntil"
                            type="date"
                            defaultValue={noticeUntil}
                            className={FIELD}
                        />
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <Button type="submit" variant="primary" size="sm" disabled={busy}>
                        {busy ? "Saving…" : "Save notice"}
                    </Button>
                </div>

                {saved && !busy && (
                    <p className="text-[13px] text-[#A8A39A]">Saved.</p>
                )}
            </form>
        </Panel>
    );
}

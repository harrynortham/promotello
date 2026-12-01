"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
    FiArrowDown,
    FiArrowUp,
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

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { canMove, moved, type BioKind, type BioSection } from "@/lib/bio-sections";
import { PagePreviewPane } from "./page-preview";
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

// 36 by 30, no border, no background.
const NUDGE =
    "flex h-[30px] w-9 items-center justify-center text-[#A8A39A] transition-colors hover:text-[#F4F0E6] disabled:opacity-35 disabled:hover:text-[#A8A39A]";

// min-height 44, 14px, 600.
const QUIET_LINK =
    "inline-flex min-h-11 shrink-0 items-center text-[14px] font-semibold text-[#F4F0E6] underline underline-offset-4";

const QUIET_BUTTON =
    "inline-flex min-h-11 shrink-0 items-center gap-2 text-[14px] font-semibold text-[#F4F0E6] underline underline-offset-4";

// min-height 52, padding 0 16, 2px border, radius 14, paper on ink.
const LOUD_BUTTON =
    "flex min-h-[52px] w-full items-center justify-center rounded-[14px] border-2 border-[#F4F0E6] bg-[#F4F0E6] px-4 font-heading text-[16px] font-extrabold text-[#151412]";

const FIELD =
    "min-h-[52px] w-full rounded-[14px] border-2 border-[#F4F0E6] bg-[#F4F0E6] px-4 text-[16px] text-[#151412] placeholder:text-[#151412]/50";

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
    hasLiveOffer,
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
    hasLiveOffer: boolean;
    taps: Record<string, number>;
    // Per link of their own, counted over the same week.
    linkTaps: Record<string, number>;
}) {
    const router = useRouter();
    const [sections, setSections] = useState(initialSections);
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
        <div className="flex flex-col gap-4">
            <Panel>
                <PanelHeading>Your link</PanelHeading>

                <div className="flex flex-wrap items-center gap-3">
                    <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-[#F4F0E6]">
                        {bioLabel}
                    </span>

                    <button type="button" onClick={copy} className={QUIET_BUTTON}>
                        {copied ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
                        {copied ? "Copied" : "Copy"}
                    </button>

                    <a
                        href={bioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={QUIET_BUTTON}
                    >
                        Open it
                    </a>
                </div>
            </Panel>

            <Panel>
                <div className="flex items-center justify-between gap-3">
                    <PanelHeading id="sections-heading">
                        What&apos;s on it, and in what order
                    </PanelHeading>

                    {/* "Saving…" while it is in flight, "Saved" after.
                        There is no button: this is the only thing that
                        tells them it went anywhere. */}
                    <span className="shrink-0 text-[13px] text-[#A8A39A]">
                        {saving ? "Saving…" : "Saved"}
                    </span>
                </div>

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
                                className={`${ROW} ${waiting ? "opacity-55" : ""}`}
                            >
                                <span className="flex shrink-0 flex-col">
                                    <button
                                        type="button"
                                        aria-label={`Move ${name} up`}
                                        disabled={!canMove(sections, section.kind, -1, hasLiveOffer) || saving}
                                        onClick={() =>
                                            commit(moved(sections, section.kind, -1, hasLiveOffer))
                                        }
                                        className={NUDGE}
                                    >
                                        <FiArrowUp aria-hidden="true" className="size-4" />
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={`Move ${name} down`}
                                        disabled={!canMove(sections, section.kind, 1, hasLiveOffer) || saving}
                                        onClick={() =>
                                            commit(moved(sections, section.kind, 1, hasLiveOffer))
                                        }
                                        className={NUDGE}
                                    >
                                        <FiArrowDown aria-hidden="true" className="size-4" />
                                    </button>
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

            <a href={bioUrl} target="_blank" rel="noopener noreferrer" className={LOUD_BUTTON}>
                See my page
            </a>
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
                                <button
                                    type="button"
                                    aria-label={`Move ${link.label} up`}
                                    disabled={index === 0 || busy}
                                    onClick={() => run(() => moveLink(businessId, link.id, -1))}
                                    className={NUDGE}
                                >
                                    <FiArrowUp aria-hidden="true" className="size-4" />
                                </button>
                                <button
                                    type="button"
                                    aria-label={`Move ${link.label} down`}
                                    disabled={index === links.length - 1 || busy}
                                    onClick={() => run(() => moveLink(businessId, link.id, 1))}
                                    className={NUDGE}
                                >
                                    <FiArrowDown aria-hidden="true" className="size-4" />
                                </button>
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

                            <button
                                type="button"
                                aria-label={`Remove ${link.label}`}
                                disabled={busy}
                                onClick={() => run(() => removeLink(businessId, link.id))}
                                className={QUIET_LINK}
                            >
                                Remove
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <form
                action={(data: FormData) => run(() => addLink(businessId, data))}
                className="flex flex-col gap-3 border-t border-[#3A3731] pt-4"
            >
                <label htmlFor="link-label" className="sr-only">
                    What it says
                </label>
                <input
                    id="link-label"
                    name="label"
                    maxLength={40}
                    placeholder="What it says"
                    className={FIELD}
                />

                <label htmlFor="link-url" className="sr-only">
                    Where it goes
                </label>
                <input
                    id="link-url"
                    name="url"
                    placeholder="Where it goes"
                    className={FIELD}
                />

                <button type="submit" disabled={busy} className={LOUD_BUTTON}>
                    Add it
                </button>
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

            {problem && (
                <Alert kind="error">
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <form
                action={(data: FormData) => run(() => saveBioDetails(businessId, data))}
                className="flex flex-col gap-3"
            >
                <label htmlFor="notice" className="sr-only">
                    What do people need to know?
                </label>
                <input
                    id="notice"
                    name="notice"
                    defaultValue={notice}
                    maxLength={140}
                    placeholder="What do people need to know?"
                    className={FIELD}
                />

                <label htmlFor="noticeUntil" className="text-[13px] text-[#A8A39A]">
                    Up until
                </label>
                <input
                    id="noticeUntil"
                    name="noticeUntil"
                    type="date"
                    defaultValue={noticeUntil}
                    className={FIELD}
                />

                <div className="flex items-center gap-3">
                    <button type="submit" disabled={busy} className={LOUD_BUTTON}>
                        {busy ? "Saving…" : "Save notice"}
                    </button>
                </div>

                {saved && !busy && (
                    <p className="text-[13px] text-[#A8A39A]">Saved.</p>
                )}
            </form>
        </Panel>
    );
}

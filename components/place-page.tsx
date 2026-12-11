// The place's page, as a person sees it: mockups 142 to 144.
//
// Its own component, apart from the route, because two screens draw
// it. The route at /@handle loads a business and hands it over, and
// the editor at /business/<id>/page draws the same thing from what
// the business has changed but not yet saved. A preview that is its
// own drawing goes out of date the week after it is written, which
// is what the old one did: it still had a cover strip across the top
// months after the page stopped having one.
//
// Everything here takes its data as props. The loading belongs to
// whoever draws it.

import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
    FiBookOpen,
    FiCalendar,
    FiGift,
    FiGlobe,
    FiLink,
    FiMessageCircle,
    FiPhone,
    FiStar,
    FiTag,
} from "react-icons/fi";
import { SubmitButton } from "@/components/submit-button";
import { claimPreview } from "@/app/(business)/business/preview/[token]/actions";
import { ExampleBadge } from "@/components/example-badge";
import { PageViewTracker } from "@/components/page-view-tracker";
import { ScannedNote } from "@/components/scanned-note";
import { PlaceOffers } from "@/components/place-offers";
import { StampCard } from "@/components/cards/stamp-card";
import { PlaceCoverPhoto } from "@/components/place-cover";
import { photoSrc } from "@/lib/business-photos";
import { PlacePageHeader } from "@/components/place-page-header";
import { FollowButton } from "@/components/follow-button";
import { FindUsBlock } from "@/components/shop-blocks";
import { BioPhotos } from "@/components/bio-photos";
import { BioTap } from "@/components/bio-tap";
import { SocialLinks } from "@/components/social-links";
import { cardLine, cardPageLine } from "@/lib/stamp-card-state";
import { DEFAULT_STAMPS, readStarterRow } from "@/lib/starter";
import { truncate } from "@/lib/site";
import { previewLink } from "@/lib/previews";
import { offerPath } from "@/lib/slugs";
import { socialsOf } from "@/lib/social-links";
import {
    BIO_DEFAULT_ACCENT,
    waUrl,
    type BioKind,
} from "@/lib/bio-sections";
import { openingLabel, type HoursRow } from "@/lib/business-hours";
import { DEFAULT_TIME_ZONE, timeZoneFor } from "@/lib/time-zone";
import { Button } from "@/components/ui/button";
import { initialsOf } from "@/lib/shop-initials";

export type BioBusiness = {
    id: string;
    slug: string;
    name: string;
    approval_status: string;
    closed_at: string | null;
    is_sample: boolean | null;
    description: string | null;
    // "Good coffee, mismatched mugs." -- the line across the top.
    bio_tagline: string | null;
    logo_url: string | null;
    cover_image_url: string | null;
    category: string;
    website_url: string | null;
    menu_url: string | null;
    booking_url: string | null;
    phone: string | null;
    whatsapp: string | null;
    bio_notice: string | null;
    bio_notice_until: string | null;
    bio_accent: string | null;
    google_review_url: string | null;
    instagram_url: string | null;
    facebook_url: string | null;
    x_url: string | null;
    youtube_url: string | null;
    linkedin_url: string | null;
    tiktok_url: string | null;
    business_locations: {
        address_line_1: string | null;
        address_line_2: string | null;
        city: string | null;
        region: string | null;
        postal_code: string | null;
        country_code: string | null;
        time_zone?: string | null;
    }[];
};

const LEFT_ON_DESKTOP = new Set<BioKind>(["notice", "hours", "find_us", "socials"]);

// 213 draws these as one list: a rule above each, the label on the
// left, whatever there is to say and a chevron on the right. They are
// separate blocks here because a business can reorder or switch off
// any one of them, so the list is however many of them are on, in a
// row -- and the run needs 12px inside its first and last rule, which
// is what the <ul> inside the section does in the mockup.
const LINK_ROWS = new Set<BioKind>([
    "booking",
    "menu",
    "call",
    "whatsapp",
    "website",
    "review",
    "links",
]);

export function rightNow() {
    return Date.now();
}

// "Used on 14 November." (232).
function usedOn(when: string) {
    return new Date(when).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        timeZone: DEFAULT_TIME_ZONE,
    });
}

function offerLabel(expires: string | null, now: number) {
    if (!expires) return "On now";

    const ends = new Date(`${expires}T12:00:00Z`);
    if (Number.isNaN(ends.getTime())) return "On now";

    const days = Math.round((ends.getTime() - now) / 86_400_000);
    if (days < 0) return "On now";

    // Within the week it is a day name, which is how somebody standing
    // in the street would say it. Beyond that it is a date.
    const when =
        days <= 6
            ? ends.toLocaleDateString("en-GB", { weekday: "long", timeZone: DEFAULT_TIME_ZONE })
            : ends.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: DEFAULT_TIME_ZONE });

    return `Ends ${when}`;
}

type BioOffer = {
    id: string;
    slug: string;
    title: string;
    discount: string;
    // The line availabilityLine() builds: when it can be used, and who
    // for. The terms line under the headline.
    availability: string | null;
    // For the label on the box: mockup 142 writes "On right now ·
    // ends Sunday", and Sunday has to be the real last day.
    expires_at: string | null;
    // 232's four states. A capped offer that has run out is shown
    // and says so rather than disappearing: somebody who scanned a
    // poster for it is owed the reason.
    allGone?: boolean;
    grabbed?: boolean;
    usedAt?: string | null;
};
type BioCard = { id: string; stamps_required: number; reward: string; stamp_icon?: string | null };
type BioLink = { id: string; label: string; url: string };
type BioPhoto = {
    id: string;
    storage_path: string;
    caption: string | null;
    // Which band of it shows when it is the cover (212, 213).
    cover_position?: number | null;
};

// The business plus the two lists that live in their own tables. Block
// takes this rather than reaching for them itself, so it can stay a
// plain switch over kinds.
type BioPage = BioBusiness & { hours: HoursRow[]; photos: BioPhoto[] };

// One kind of block. Everything optional, and everything able to render
// nothing: a business can switch a section on and have nothing to put
// in it yet, and that must be a quiet absence rather than an empty
// heading or a row that goes nowhere.
function Block({
    kind,
    business,
    offers,
    card,
    cardClosedToNewMembers,
    held,
    links,
    directions,
    addressLine,
    notice,
    noticeUntil,
    now,
    accent,
    justJoined,
    mapUrl,
    onward,
}: {
    kind: BioKind;
    business: BioPage;
    offers: BioOffer[];
    card: BioCard | null;
    cardClosedToNewMembers: boolean;
    // The visitor's own card, when they hold one.
    held: { id: string; stamps: number } | null;
    links: BioLink[];
    directions: string | null;
    addressLine: string;
    notice: string | null;
    noticeUntil: string | null;
    // Read once where the data is loaded, not during render.
    now: number;
    accent: string;
    // Nothing has ever been put on this page.
    justJoined: boolean;
    // The picture of where they are, built on the server.
    mapUrl: string | null;
    onward: (path: string) => string;
}) {
    switch (kind) {
        case "notice":
            // Mockup 142: plain words between the thin lines, with the
            // day it comes down. Not a tinted box -- colour on this
            // page is the offer and the stamp card, nothing else.
            return notice ? (
                <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        {noticeUntil ? `Notice · until ${noticeUntil}` : "Notice"}
                    </span>
                    <span className="text-[16px] leading-[1.45] text-[#151412]">{notice}</span>
                </section>
            ) : null;

        case "offers":
            // Mockup 142's second phone: one plain line rather than an
            // empty box, and the stamp card moves up behind it.
            // A place that has just joined has nothing on and has
            // never had anything on; 215 shows it no Offers line at
            // all, because "nothing on right now" reads as something
            // having ended. The line is for a page that is otherwise
            // furnished.
            if (offers.length === 0 && justJoined) return null;

            if (offers.length === 0) {
                return (
                    <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                        <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                            Offers
                        </span>
                        <span className="text-[16px] leading-[1.45] text-[#4F4A42]">
                            Nothing on right now. Follow and you&apos;ll hear the moment something
                            drops.
                        </span>
                    </section>
                );
            }

            // 230 and 232: a row each, under a label in the same
            // style as Hours and Find us. Three show and the rest
            // open in place.
            return (
                <section className="flex flex-col gap-2.5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        {/* What is actually on: an offer with none
                            left is still shown and still says so, but
                            counting it here would promise something
                            the page then takes away. */}
                        Offers · {offers.filter((offer) => !offer.allGone).length} on now
                    </span>

                    <BioTap businessId={business.id} kind="offers">
                        <PlaceOffers
                            colour={accent}
                            placeName={business.name}
                            initials={initialsOf(business.name)}
                            offers={offers.map((offer) => {
                                const used = Boolean(offer.usedAt);
                                const gone = Boolean(offer.allGone) && !offer.grabbed;

                                // What it says it is, and the one
                                // thing to press (232). An offer that
                                // has run out says so and offers
                                // nothing; a used one is a record.
                                const state = used
                                    ? ("used" as const)
                                    : gone
                                      ? ("ended" as const)
                                      : offer.grabbed
                                        ? ("grabbed" as const)
                                        : ("on" as const);

                                const status = used
                                    ? "Used"
                                    : gone
                                      ? "All gone"
                                      : offer.grabbed
                                        ? "Ready to use"
                                        : offerLabel(offer.expires_at, now);

                                const line = used
                                    ? `Used on ${usedOn(offer.usedAt!)}.`
                                    : gone
                                      ? "There are none left."
                                      : offer.grabbed
                                        ? `Show it when you pay. ${offerLabel(offer.expires_at, now)}.`
                                        : offer.availability;

                                return {
                                    id: offer.id,
                                    status,
                                    headline: offer.discount,
                                    line,
                                    state,
                                    // Nothing to press on a spent
                                    // one; the card says what became
                                    // of it (232).
                                    action:
                                        used || gone
                                            ? null
                                            : {
                                                  label: offer.grabbed ? "Open it" : "Grab it",
                                                  href: onward(offerPath(offer)),
                                              },
                                };
                            })}
                        />
                    </BioTap>
                </section>
            );

        case "stamp_card":
            // Mockup 142's three states. Somebody holding a card is
            // shown theirs and never offered a second; somebody new is
            // invited to start one. A card closed to new members is
            // still shown and still says what it is worth, with the
            // reason in place of the button: somebody who scanned its
            // poster is owed an explanation, not a gap where the card
            // was.
            if (!card) return null;

            return (
                <section className="flex flex-col gap-2.5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        Stamp card
                    </span>

                    <BioTap businessId={business.id} kind="stamp_card">
                            <PlaceStampCard
                            accent={accent}
                            business={business.name}
                            card={card}
                            held={held}
                            closed={cardClosedToNewMembers}
                            onward={onward}
                        />
                    </BioTap>
                </section>
            );

        case "links":
            return (
                <>
                    {links.map((link) => (
                        <Action
                            key={link.id}
                            href={link.url}
                            icon={FiLink}
                            label={link.label}
                            external
                            accent={accent}
                            businessId={business.id}
                            bioRow
                            tap="links"
                            linkId={link.id}
                        />
                    ))}
                </>
            );

        case "booking":
            return business.booking_url ? (
                <Action
                    href={business.booking_url}
                    icon={FiCalendar}
                    label="Book with us"
                    external
                    accent={accent}
                    businessId={business.id}
                            bioRow
                    tap="booking"
                />
            ) : null;

        case "menu":
            return business.menu_url ? (
                <Action
                    href={business.menu_url}
                    icon={FiBookOpen}
                    label="See the menu"
                    external
                    accent={accent}
                    businessId={business.id}
                            bioRow
                    tap="menu"
                />
            ) : null;

        case "hours":
            // The table the header's badge is the summary of, and the
            // address with it: both answer "can I go, and where".
            return business.hours.length > 0 || addressLine ? (
                <BioTap businessId={business.id} kind="hours">
                    <FindUsBlock
                        address={addressLine || null}
                        directions={directions}
                        mapUrl={mapUrl}
                        businessName={business.name}
                        hours={business.hours}
                        openLabel={
                            business.hours.length > 0
                                ? openingLabel(business.hours, new Date(), timeZoneFor(business))
                                : null
                        }
                    />
                </BioTap>
            ) : null;

        case "find_us":
            // Nothing of its own: the Find us block carries the address
            // and the directions, and a row saying the same thing above
            // it is the page telling you twice.
            return null;

        case "call":
            return business.phone ? (
                <Action
                    href={`tel:${business.phone.replace(/\s+/g, "")}`}
                    icon={FiPhone}
                    label="Call us"
                    note={business.phone}
                    external
                    accent={accent}
                    businessId={business.id}
                            bioRow
                    tap="call"
                />
            ) : null;

        case "whatsapp": {
            const wa = business.whatsapp ? waUrl(business.whatsapp) : null;

            return wa ? (
                <Action
                    href={wa}
                    icon={FiMessageCircle}
                    label="Message us on WhatsApp"
                    external
                    accent={accent}
                    businessId={business.id}
                            bioRow
                    tap="whatsapp"
                />
            ) : null;
        }

        case "website":
            return business.website_url ? (
                <Action
                    href={business.website_url}
                    icon={FiGlobe}
                    label="Our website"
                    external
                    accent={accent}
                    businessId={business.id}
                            bioRow
                    tap="website"
                />
            ) : null;

        case "review":
            return business.google_review_url ? (
                <Action
                    href={business.google_review_url}
                    icon={FiStar}
                    label="Leave us a review"
                    // Where it goes, not why to do it (212, 213). The
                    // sell line was a sentence in a slot the other
                    // rows use for a value -- a phone number, a
                    // network -- and on a phone it pushed the label
                    // into "Leave us…".
                    note="Google"
                    external
                    accent={accent}
                    businessId={business.id}
                            bioRow
                    tap="review"
                />
            ) : null;

        case "photos":
            // Mockup 142: three across, square, 14px corners. No photo
            // is treated differently from the others.
            return business.photos && business.photos.length > 0 ? (
                <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        Photos
                    </span>
                    <BioPhotos photos={business.photos} businessName={business.name} />
                </section>
            ) : null;

        case "socials":
            return socialsOf(business).length > 0 ? (
                <section className="flex flex-col gap-2.5 border-t border-[#D3CDBF] py-5">
                    <span className="text-[12px] font-semibold uppercase tracking-[1.4px] text-[#4F4A42]">
                        Follow along
                    </span>
                    <SocialLinks business={business} businessName={business.name} />
                </section>
            ) : null;
    }
}


// What we drew up for them, marked as what it is. Never shown without
// the token: an example offer on a page for a real café is something
// somebody can walk in and ask for.
//
// Two rows in the same shape as Find us and Our website, because this
// is a page of rows and an example that arrives as a slab of its own
// reads as an advert dropped into one. The offer is here in words.
// The card is not drawn: it is a card, it wants a phone around it, and
// the preview page already puts it in one.
function Examples({
    offer,
    reward,
    stamps,
    customerView,
}: {
    offer: string | null;
    reward: string | null;
    stamps: number;
    // The preview page, which shows each of these the way somebody
    // browsing the directory meets it.
    customerView: string;
}) {
    if (!offer && !reward) return null;

    return (
        <section className="rounded-2xl border border-brand-ink/10 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-ink/55">
                    What your page could carry
                </p>
                <ExampleBadge />
            </div>

            <div className="mt-4 flex flex-col gap-3">
                {offer && (
                    <Action
                        href={`${customerView}#offer`}
                        icon={FiTag}
                        label="Your offer"
                        note={offer}
                    />
                )}

                {reward && (
                    <Action
                        href={`${customerView}#card`}
                        icon={FiGift}
                        label="Your stamp card"
                        note={cardLine(stamps, reward)}
                    />
                )}
            </div>

            <p className="mt-4 text-sm leading-6 text-brand-ink/65">
                Examples, not promises — we wrote them to show you the shape of it. Claim the page
                and the words are yours.
            </p>
        </section>
    );
}

function OneTap({
    token,
    businessName,
    error,
}: {
    token: string;
    businessName: string;
    error: string | null;
}) {
    return (
        <section className="rounded-2xl border border-brand-accent-text/25 bg-brand-accent/[0.04] p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-accent-text">
                Your page
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">
                This one is yours, {businessName}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-brand-ink/75">
                We built it for you. Claim it and it&apos;s yours to change — your photos, your
                words, an offer people claim on their phone. Free to claim and free to keep.
            </p>

            {error && (
                <Alert kind="error" className="mt-4">
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            <form action={claimPreview} className="mt-5">
                <input type="hidden" name="token" value={token} />
                <input type="hidden" name="name" value={businessName} />

                <SubmitButton variant="ink" pendingLabel="Claiming…" className="w-full">
                    Claim {businessName}
                </SubmitButton>
            </form>

            <p className="mt-3 text-xs text-brand-ink/60">
                Not your business? Nothing happens until you press it.
            </p>
        </section>
    );
}

function Action({
    href,
    icon: Icon,
    label,
    note,
    external = false,
    lead = false,
    bioRow = false,
    accent = BIO_DEFAULT_ACCENT,
    businessId,
    tap,
    linkId,
}: {
    href: string;
    icon: typeof FiGift;
    label: string;
    note?: string | null;
    external?: boolean;
    lead?: boolean;
    // Given on a bio row, left off everywhere else: the same component
    // draws the rows on the claim panel, and those are not taps.
    businessId?: string;
    tap?: string;
    linkId?: string;
    accent?: string;
    // One of the rows in the list on a place's page (213), rather
    // than a row on the claim panel, which keeps its icons and its
    // own spacing.
    bioRow?: boolean;
}) {
    // Mockup 213: a row, not a card. The list sits on the cream with a
    // thin line above every row, and the only colour on this page is
    // the offer and the stamp card.
    //
    // On a place's page there is no icon in front of the label. Seven
    // rows each with a different little glyph is seven things to read
    // before the words; the chevron on the right says the whole list
    // goes somewhere, once.
    const className =
        "flex min-h-[52px] items-center justify-between gap-2.5 text-[17px] font-semibold text-[#151412] no-underline";

    const inside = (
        <>
            <span className="flex min-w-0 items-center gap-2.5">
                {!bioRow && <Icon aria-hidden="true" className="size-[18px] shrink-0 text-[#4F4A42]" />}
                <span className="truncate">{label}</span>
            </span>

            <span className="flex flex-none items-center gap-1.5 text-[14px] font-medium text-[#4F4A42]">
                {note}
                {bioRow && (
                    <svg
                        aria-hidden="true"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M9 5l7 7-7 7" />
                    </svg>
                )}
            </span>
        </>
    );

    const row = external ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
            {inside}
        </a>
    ) : (
        <Link href={href} className={className}>
            {inside}
        </Link>
    );

    // Every row keeps the tap tracking it had.
    return tap && businessId ? (
        <BioTap businessId={businessId} kind={tap} linkId={linkId}>
            {row}
        </BioTap>
    ) : (
        row
    );
}

export type PlacePageProps = {
    business: BioBusiness;
    page: BioPage;
    sections: { kind: BioKind; position: number; enabled: boolean }[];
    accent: string;
    now: number;
    offers: BioOffer[];
    card: BioCard | null;
    cardClosedToNewMembers: boolean;
    held: { id: string; stamps: number } | null;
    links: BioLink[];
    lines: string[];
    directions: string | null;
    where: string;
    notice: string | null;
    noticeUntil: string | null;
    justJoined: boolean;
    // The picture of where they are (213), built on the server:
    // the key must not reach this file's bundle.
    mapUrl: string | null;
    viewer: { id: string } | null;
    follow: unknown;
    handle: string;
    hours: HoursRow[];
    photos: BioPhoto[];
    // The starter examples a page shows before it has anything of
    // its own. A preview has none, and says so.
    examples: ReturnType<typeof readStarterRow> | null;
    schema: object[];
    pageUrl: string;
    offeredToken?: string;
    claimError?: string;
    endedReason?: string;
    // A page still waiting to be claimed, and whether this visitor
    // arrived holding a token that would claim it.
    unclaimed: boolean;
    tokenClaims: boolean;
    onward: (href: string) => string;
};

export function PlacePage({
    business,
    page,
    sections,
    accent,
    now,
    offers,
    card,
    cardClosedToNewMembers,
    held,
    links,
    lines,
    directions,
    where,
    notice,
    noticeUntil,
    justJoined,
    mapUrl,
    viewer,
    follow,
    handle,
    hours,
    examples,
    schema,
    offeredToken,
    claimError,
    endedReason,
    unclaimed,
    tokenClaims,
    onward,
}: PlacePageProps) {
    const shown = sections.filter((section) => section.enabled);
    // The cover is the first photo (20270415090000). A paused one is
    // not shown anywhere, so it is not the cover either.
    // Only a photo that will actually draw: the logo moves onto the
    // cover and the name row drops its own, so a cover that turns out
    // to be unreadable would take the logo with it.
    const cover = (page.photos ?? []).find((photo) => photoSrc(photo.storage_path)) ?? null;

    // With nothing on and a card in their pocket, the card is what
    // this page is for: it moves above the line that says there is no
    // offer (mockup 215). The business's own order stands in every
    // other case.
    const order = (() => {
        const list = [...shown];

        // A notice is what has changed since somebody last looked --
        // closed Thursday, back Friday -- so it goes first whatever
        // order the place put its sections in. Reading about an offer
        // and then learning the door is shut is the wrong way round.
        const noticeAt = list.findIndex((section) => section.kind === "notice");

        if (noticeAt > 0) {
            const [first] = list.splice(noticeAt, 1);
            list.unshift(first);
        }

        if (offers.length > 0 || !held) return list;

        const card = list.findIndex((section) => section.kind === "stamp_card");
        const offersAt = list.findIndex((section) => section.kind === "offers");

        if (card < 0 || offersAt < 0 || card < offersAt) return list;

        const [moved] = list.splice(card, 1);
        list.splice(offersAt, 0, moved);

        return list;
    })();
    // Whether a block draws anything at all. The empty ones are
    // hidden (empty:hidden) and take no room, but they still sit
    // between their neighbours in the list, and the spacing below is
    // a question about neighbours: a place with no stamp card had an
    // empty stamp card block between its offers and its link rows,
    // which made the offers look like a section and closed the gap
    // under them.
    const showsSomething = (kind: BioKind) => {
        switch (kind) {
            case "notice":
                return Boolean(notice);
            case "offers":
                return offers.length > 0 || !justJoined;
            case "stamp_card":
                return Boolean(card);
            case "links":
                return links.length > 0;
            case "booking":
                return Boolean(page.booking_url);
            case "menu":
                return Boolean(page.menu_url);
            case "call":
                return Boolean(page.phone);
            case "whatsapp":
                return Boolean(page.whatsapp);
            case "website":
                return Boolean(page.website_url);
            case "review":
                return Boolean(page.google_review_url);
            case "hours":
                return page.hours.length > 0 || lines.length > 0;
            // The Find us block carries the address, so this one
            // draws nothing of its own.
            case "find_us":
                return false;
            case "photos":
                return (page.photos ?? []).length > 0;
            case "socials":
                return socialsOf(page).length > 0;
            default:
                return true;
        }
    };

    // A card, or one of the bordered sections. It matters because the
    // mockups put nothing between two sections: the 1px rule and the
    // 20px of padding either side of it do the separating, and the
    // column's gap on top of that read as extra padding under every
    // notice, every set of hours and every address.
    const drawnAsCard = (kind: BioKind) =>
        (kind === "offers" && offers.length > 0) || (kind === "stamp_card" && Boolean(card));

    // The gap above a block, in the column it is in: none between two
    // sections, the column's own gap otherwise. A phone has one
    // column of everything; a desktop has two, so each is read on its
    // own. The first block in a pile has the header above it on the
    // left and nothing at all on the right.
    const spaceAbove = (section: (typeof shown)[number]) => {
        const inColumn = (
            list: typeof shown,
            gap: string,
            runStart: string,
            runEnd: string,
        ) => {
            const at = list.indexOf(section);
            const before = at > 0 ? list[at - 1] : null;
            const after = at < list.length - 1 ? list[at + 1] : null;
            const classes: (string | null)[] = [];

            // Nothing between two bordered sections: their own rule
            // and padding do the separating.
            if (before && !drawnAsCard(before.kind) && !drawnAsCard(section.kind)) {
                classes.push(gap);
            }

            // The breathing room inside the first and last rule of a
            // run of link rows. The rule is on this block rather than
            // on the row inside it, so the 12px lands under the line
            // rather than over it.
            if (LINK_ROWS.has(section.kind)) {
                if (!before || !LINK_ROWS.has(before.kind)) classes.push(runStart);
                if (!after || !LINK_ROWS.has(after.kind)) classes.push(runEnd);
            }

            return classes;
        };

        const drawn = order.filter((one) => showsSomething(one.kind));
        const pile = drawn.filter((one) =>
            LEFT_ON_DESKTOP.has(one.kind) === LEFT_ON_DESKTOP.has(section.kind),
        );
        const onTheRight = !LEFT_ON_DESKTOP.has(section.kind);

        return [
            // The one column, 14 apart (212).
            ...inColumn(drawn, "@max-3xl:-mt-[14px]", "@max-3xl:pt-3", "@max-3xl:pb-3"),
            // Its own pile: 18 on the left, 14 on the right (213).
            ...inColumn(
                pile,
                onTheRight ? "@3xl:-mt-[14px]" : "@3xl:-mt-[18px]",
                "@3xl:pt-3",
                "@3xl:pb-3",
            ),
            // The right pile starts at the top of its column; on a
            // phone the header is above it, so the gap stands.
            //
            // Only when a cover is there to start under. Without one
            // the column begins at the header's bottom edge, and
            // pulling the first block up by 14 put it behind the
            // navigation bar -- the label over the offers was the
            // part that disappeared. It takes the space the name
            // block takes on the other side instead (215).
            onTheRight && pile.indexOf(section) === 0
                ? cover
                    ? "@3xl:-mt-[14px]"
                    : "@3xl:pt-5"
                : null,
        ]
            .filter(Boolean)
            .join(" ");
    };

    // The order prop is what puts a phone's single column back into
    // the business's order, now that the two desktop piles are
    // display:contents below the breakpoint. Above it the piles are
    // flex items again and this does nothing.
    const blockFor = (section: (typeof shown)[number]) => (
        <div
            key={section.kind}
            // A flex item of the one column on a phone, carrying the
            // business's order. Above the breakpoint it is
            // display:contents and the block inside becomes the pile's
            // own item, already in the right order.
            // @3xl, matching the piles above. On lg: this went
            // display:contents inside the editor's 380px preview, and
            // a block that is contents is not a flex item -- so its
            // order was ignored and the piles' DOM order won.
            // empty:hidden, because a section that renders nothing
            // still leaves this wrapper behind, and a wrapper with no
            // height is still a flex item taking the column's 18px
            // gap. A place with half its sections off was reading as
            // 144px of blank page between the offers and the hours.
            // 215: only what exists is shown.
            className={`flex min-w-0 flex-col empty:hidden ${
                LINK_ROWS.has(section.kind) ? "border-t border-[#D3CDBF]" : ""
            } ${spaceAbove(section)}`}
            style={{ order: order.indexOf(section) }}
        >
        <Block
            kind={section.kind}
            business={page}
            offers={offers ?? []}
            card={card}
            cardClosedToNewMembers={cardClosedToNewMembers}
            held={held}
            links={links ?? []}
            directions={directions}
            addressLine={lines.join(", ")}
            notice={notice}
            noticeUntil={noticeUntil}
            now={now}
            accent={accent}
            justJoined={justJoined}
            mapUrl={mapUrl}
            onward={onward}
        />
        </div>
    );
    return (
        <main className="min-h-screen bg-brand-paper pb-16 text-brand-ink">
            <PageViewTracker businessId={business.id} source="bio" />

            {schema.map((entry, index) => (
                <script
                    key={index}
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(entry) }}
                />
            ))}

            <div className="mx-auto w-full max-w-lg px-5 lg:max-w-[1104px] lg:px-8"> {/* 1104 less the 32px either side is the 1040 column 213
                   draws, cover and all. It was max-w-[1040px], so
                   every row on the page sat 64px narrower than the
                   mockup. */}
                {/* Somebody scanned a poster for something that has
                    gone. The reason rides in on the address from
                    proxy.ts, and this is where it gets answered -- the
                    shop page moved to /@handle and left the note behind
                    on the old one, so a scan arrived and nothing said
                    anything. They are standing in the shop. */}
                {endedReason && (
                    <div className="mt-5">
                        <ScannedNote reason={endedReason} businessName={business.name} />
                    </div>
                )}

                {/* The place's first photo, across the top (212 and
                    213). Optional: without one the page opens on
                    cream with the logo beside the name, exactly as it
                    did (215's "just joined"). */}
                {cover && (
                    <PlaceCoverPhoto
                        cover={cover}
                        name={business.name}
                        logoUrl={business.logo_url}
                        accent={accent}
                    />
                )}


                {/* Only on the link we sent them, and only with the
                    token on it. The ordinary "is this your business?"
                    panel is on the business page and belongs there: on
                    a bio page it is a form shown to a customer, about a
                    page they do not own, saying out loud that nobody
                    has claimed it. */}
                {unclaimed && tokenClaims && (
                    <div className="mt-7 space-y-5">
                        {/* The pitch before the ask: a mock-up of their
                            own page beats any description of one. */}
                        <Examples
                            offer={examples?.offer ?? null}
                            reward={examples?.reward ?? null}
                            stamps={examples?.stamps ?? DEFAULT_STAMPS}
                            customerView={previewLink(offeredToken!, business.name)}
                        />

                        <OneTap
                            token={offeredToken!}
                            businessName={business.name}
                            error={claimError ?? null}
                        />
                    </div>
                )}

                {/* Their arrangement, or the default when they have
                    never touched it. Every block is optional and every
                    one knows how to render nothing, so a page with one
                    offer on it and nothing else is still a page. */}
                {/* Mockup 144: one column up to the breakpoint, two
                    above it, capped at 1040 and centred. Nothing is
                    hidden or added between the sizes -- the same
                    sections, in the business's order, dealt into two
                    piles. The left carries what tells you about the
                    place, the right what you can do. */}
                {/* The two piles are wrappers only above the
                    breakpoint. Below it they are display:contents, so
                    every block is a child of this one column and the
                    order prop puts it back where the business put it.
                    Dealing them into piles and letting the DOM decide
                    gave a phone the whole left pile and then the right
                    one, which is nobody's order -- mockup 142
                    interleaves them. */}
                {/* @container, not lg:. The piles are a question
                    about how much room this has, not about the window:
                    the editor on /page draws this same component into
                    a 380px column of a 1440px window, and a viewport
                    breakpoint answered "desktop" there -- two piles
                    wrapped one under the other, so the whole left pile
                    sat above the offers that the business had put
                    first. Nobody's order, which is the thing the
                    comment above says the phone layout exists to
                    avoid.

                    The threshold is measured, not guessed: this
                    wrapper is 472px wide below lg and 945px at 1024,
                    so anything between the two keeps the real page
                    exactly as it was. 48rem sits in the middle. */}
                <div className="@container">
                    <div className="flex flex-col gap-[14px] @3xl:flex-row @3xl:flex-wrap @3xl:items-start @3xl:gap-x-14 @3xl:gap-y-7">
                        <div className="contents @3xl:flex @3xl:min-w-0 @3xl:flex-[1_1_340px] @3xl:flex-col @3xl:gap-[18px]">
                    {/* 213 puts the name, the description and the two
                                buttons at the top of the left pile
                                rather than across the whole width.
                                order -1 keeps it first on a phone,
                                where this pile is display:contents
                                and the sections carry their own
                                order. */}
                            <header
                                style={{ order: -1 }}
                                // The gap above the name: 10 on a phone (212's
                                // 14px gap less the 4px it pulls the name block
                                // back up by) and 18 on a desktop (213's gap),
                                // 20 without a cover at all (215).
                                className={`flex flex-col gap-5 ${
                                    cover ? "pt-[10px] lg:pt-[18px]" : "pt-5"
                                }`}
                            >
                        <PlacePageHeader
                            name={business.name}
                            logoUrl={business.logo_url}
                            accent={accent}
                            // With a cover the logo is over the photo, so
                            // the name row does not draw a second one.
                            withoutLogo={Boolean(cover)}
                            statusLine={
                                // Mockup 142 draws this as "Open till 5 ·
                                // Gloucester Road", for a place whose name
                                // already says it is a coffee shop. A
                                // business that fits none of our categories
                                // types their own words, and this line is
                                // the only place a visitor reads them, so
                                // what they are stays in it.
                                [
                                    (hours ?? []).length > 0
                                        ? openingLabel(hours ?? [], new Date(), timeZoneFor(business))
                                        : null,
                                    business.category,
                                    where,
                                ]
                                    .filter(Boolean)
                                    .join(" · ") || null
                            }
                            tagline={business.bio_tagline}
                            description={
                                business.description
                                    ? truncate(business.description, 160)
                                    : justJoined
                                        ? "This place is just getting set up. Follow and you'll hear when there's something on."
                                        : null
                            }
                        />

                        {/* Two equal halves, said as two equal
                            halves. flex-1 on both did not give them:
                            they came out 214 and 270 in a 492 row,
                            and neither min-content nor min-width
                            explained it. A pair of columns cannot
                            drift. On its own, Follow takes the row. */}
                        <div className={directions ? "grid grid-cols-2 gap-2" : "flex"}>
                            {/* 213 draws these as one pair: equal
                                halves, the ask filled ink and the
                                second choice filled cream. The ink
                                used to be painted on from here --
                                colour, height, radius and face in a
                                [&>button] override -- which the
                                button rules forbid and which the
                                signed-out Follow ignored anyway,
                                because it is a link, not a button. */}
                            <span className="flex min-w-0 [&>*]:w-full">
                                <FollowButton
                                    businessId={business.id}
                                    initialFollowing={Boolean(follow)}
                                    isSignedIn={Boolean(viewer)}
                                    tone="ink"
                                />
                            </span>

                            {directions && (
                                <Button variant="soft" className="min-w-0 self-stretch no-underline" render={<a href={directions}
                                    target="_blank"
                                    rel="noreferrer" />} nativeButton={false}>
                                    Directions
                                </Button>
                            )}
                        </div>
                    </header>
                            {shown
                                .filter((section) => LEFT_ON_DESKTOP.has(section.kind))
                                .map(blockFor)}
                        </div>

                        {/* The same basis as the pile beside it: 213 draws two
                            equal columns of 492 in the 1040, not a
                            wider one for the cards. */}
                        <div className="contents @3xl:flex @3xl:min-w-0 @3xl:flex-[1_1_340px] @3xl:flex-col @3xl:gap-3.5">
                            {shown
                                .filter((section) => !LEFT_ON_DESKTOP.has(section.kind))
                                .map(blockFor)}
                        </div>
                    </div>
                </div>

                {/* How to tell us about this page, at the bottom and
                    the size of a credit. Anything louder and this stops
                    being their page.

                    The line beside it used to be "<name> on Promotello",
                    a link to the page you were already on, for when this
                    page is embedded somewhere else. The footer says
                    whose site this is now (mockup 209), so it was the
                    same thing twice. */}
                <p className="mt-10 text-center text-xs text-brand-muted">
                    {/* Contact, not /report: Phase 8 builds the
                        reports list and the admin action behind it,
                        and until then this has to reach a person
                        rather than a page that does nothing. The
                        handle rides along so the message says which
                        page it is about. */}
                    <Link
                        href={`/contact?about=${encodeURIComponent(handle)}`}
                        className="hover:text-brand-ink/80"
                    >
                        Report this page
                    </Link>
                </p>
            </div>
        </main>
    );
}

// The stamp card on a place's page, in the one design (mockup 214,
// and 212 and 213 draw it in place).
//
// Somebody holding a card is shown theirs and never offered a second;
// somebody new is invited to start one. A card closed to new members
// is still shown and still says what it is worth, with the reason in
// place of the button: somebody who scanned its poster is owed an
// explanation, not a gap where the card was.
function PlaceStampCard({
    accent,
    business,
    card,
    held,
    closed,
    onward,
}: {
    accent: string;
    business: string;
    card: BioCard;
    held: { id: string; stamps: number } | null;
    closed: boolean;
    onward: (href: string) => string;
}) {
    const stamps = held?.stamps ?? 0;
    const ready = held ? stamps >= card.stamps_required : false;
    const state = held ? (ready ? "full" : "going") : closed ? "closed" : "new";

    // 232 draws two words only: Start my card, or Open my card --
    // a full card is still opened, and what to do with it is said on
    // the card's own page.
    const action = closed && !held
        ? null
        : held
          ? { label: "Open my card", href: onward(`/card/${held.id}`) }
          : { label: "Start my card", href: onward(`/join/${card.id}`) };

    // One line in the words somebody would use. "4 more and the next
    // one's on the house" says what is left and what it is for; "6 of
    // 10" alone makes a person do the sums.
    // 232's three lines. cardPageLine() is already the wording for
    // two of them -- it was written for a card's own page, where the
    // reward is said above it, which is true of this row as well.
    const line = !held && closed
        ? "Not taking new members. The people already collecting keep every stamp they have."
        : ready
          ? "Show it when you pay."
          : held
            ? cardPageLine(Math.min(stamps, card.stamps_required), card.stamps_required)
            : "A stamp every visit. No app to download.";

    return (
        <StampCard
            size="small"
            use="place"
            state={state}
            colour={accent}
            place={{ name: business, initials: initialsOf(business) }}
            // 232 counts in full on this row -- "0 of 10 stamps" --
            // because there is no band above it saying so.
            status={
                ready
                    ? "Reward ready"
                    : closed && !held
                      ? "Closed"
                      : `${Math.min(stamps, card.stamps_required)} of ${card.stamps_required} stamps`
            }
            headline={card.reward}
            line={line}
            stamps={stamps}
            required={card.stamps_required}
            icon={card.stamp_icon}
            action={
                action ? (
                    <Button render={<Link href={action.href} />} nativeButton={false} variant="ink" block>
                        {action.label}
                    </Button>
                ) : undefined
            }
        />
    );
}

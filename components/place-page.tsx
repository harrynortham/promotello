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
import { OfferCard } from "@/components/cards/offer-card";
import { StampCard } from "@/components/cards/stamp-card";
import { PlacePageHeader } from "@/components/place-page-header";
import { FollowButton } from "@/components/follow-button";
import { FindUsBlock } from "@/components/shop-blocks";
import { BioPhotos } from "@/components/bio-photos";
import { BioTap } from "@/components/bio-tap";
import { SocialLinks } from "@/components/social-links";
import { cardLine, stampCardLine } from "@/lib/stamp-card-state";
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

export function rightNow() {
    return Date.now();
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
};
type BioCard = { id: string; stamps_required: number; reward: string; stamp_icon?: string | null };
type BioLink = { id: string; label: string; url: string };
type BioPhoto = { id: string; storage_path: string; caption: string | null };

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

            // Mockup 142: the first live offer is the big colour box,
            // the rest are the slim one. One thing to look at rather
            // than four things shouting.
            return (
                <section className="flex flex-col gap-2.5">
                    {offers.map((offer) => (
                        <BioTap key={offer.id} businessId={business.id} kind="offers">
                            <OfferCard
                                use="place"
                                colour={accent}
                                place={{ name: business.name, initials: initialsOf(business.name) }}
                                status={offerLabel(offer.expires_at, now)}
                                headline={offer.discount}
                                line={offer.availability}
                                action={
                                    <Button
                                        render={<Link href={onward(offerPath(offer))} />}
                                        nativeButton={false}
                                        variant="ink"
                                        block
                                    >
                                        Grab it
                                    </Button>
                                }
                            />
                        </BioTap>
                    ))}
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
                    tap="website"
                />
            ) : null;

        case "review":
            return business.google_review_url ? (
                <Action
                    href={business.google_review_url}
                    icon={FiStar}
                    label="Leave us a review"
                    note="It takes a minute and it helps a lot"
                    external
                    accent={accent}
                    businessId={business.id}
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
}) {
    // Mockup 142: a row, not a card. The list sits on the cream with
    // the thin line above it, and the only colour on this page is the
    // offer and the stamp card.
    const className =
        "flex min-h-[52px] items-center justify-between gap-2.5 text-[17px] font-semibold text-[#151412] no-underline";

    const inside = (
        <>
            <span className="flex min-w-0 items-center gap-2.5">
                <Icon aria-hidden="true" className="size-[18px] shrink-0 text-[#4F4A42]" />
                <span className="truncate">{label}</span>
            </span>

            {note && (
                <span className="flex flex-none items-center gap-1.5 text-[14px] font-medium text-[#4F4A42]">
                    {note}
                </span>
            )}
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
            className="flex flex-col @3xl:contents"
            style={{ order: shown.indexOf(section) }}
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

            <div className="mx-auto w-full max-w-lg px-5 lg:max-w-[1040px] lg:px-8">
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

                {/* No banner. Mockups 142 to 144 open on cream with
                    the logo and the name; photos appear only in the
                    photos section, in the order the business set. */}
                {/* Mockup 142's top: the logo beside the name, not
                    over it, and the line under it says whether they
                    are open and where they are. */}
                <header className="flex flex-col gap-5 pt-6">
                    <PlacePageHeader
                        name={business.name}
                        logoUrl={business.logo_url}
                        accent={accent}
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
                        description={
                            business.description
                                ? truncate(business.description, 160)
                                : justJoined
                                    ? "This place is just getting set up. Follow and you'll hear when there's something on."
                                    : null
                        }
                    />

                    <div className="flex gap-2">
                        <span className="flex flex-1 rounded-full focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#151412] [&>button]:min-h-[50px] [&>button]:w-full [&>button]:rounded-full [&>button]:border-0 [&>button]:bg-[#151412] [&>button]:font-heading [&>button]:text-base [&>button]:font-extrabold [&>button]:text-brand-paper">
                            <FollowButton
                                businessId={business.id}
                                initialFollowing={Boolean(follow)}
                                isSignedIn={Boolean(viewer)}
                                tone="ink"
                            />
                        </span>

                        {directions && (
                            <Button variant="outline" className="flex-1 self-stretch no-underline" render={<a href={directions}
                                target="_blank"
                                rel="noreferrer" />} nativeButton={false}>
                                Directions
                            </Button>
                        )}
                    </div>
                </header>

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
                <div className="@container mt-7">
                    <div className="flex flex-col gap-[18px] @3xl:flex-row @3xl:flex-wrap @3xl:items-start @3xl:gap-x-14 @3xl:gap-y-[18px]">
                        <div className="contents @3xl:flex @3xl:min-w-0 @3xl:flex-[1_1_340px] @3xl:flex-col @3xl:gap-[18px]">
                            {shown
                                .filter((section) => LEFT_ON_DESKTOP.has(section.kind))
                                .map(blockFor)}
                        </div>

                        <div className="contents @3xl:flex @3xl:min-w-0 @3xl:flex-[1.2_1_400px] @3xl:flex-col @3xl:gap-3.5">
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

    const action = closed && !held
        ? null
        : held
          ? { label: ready ? "Claim it" : "Open my card", href: onward(`/card/${held.id}`) }
          : { label: "Start my card", href: onward(`/join/${card.id}`) };

    // One line in the words somebody would use. "4 more and the next
    // one's on the house" says what is left and what it is for; "6 of
    // 10" alone makes a person do the sums.
    const line = !held && closed
        ? "Not taking new members. The people already collecting keep every stamp they have."
        : held
          ? stampCardLine(Math.min(stamps, card.stamps_required), card.stamps_required)
          : "Collect a stamp every visit. No app to download.";

    return (
        <StampCard
            use="place"
            state={state}
            colour={accent}
            place={{ name: business, initials: initialsOf(business) }}
            status={
                ready
                    ? "Reward ready"
                    : closed && !held
                      ? "Closed"
                      : `${Math.min(stamps, card.stamps_required)} of ${card.stamps_required}`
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

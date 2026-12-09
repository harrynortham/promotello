import Image from "next/image";
import { followReasons, type FollowPromises } from "@/lib/follow-reasons";
import { FiCheck, FiCoffee, FiGift, FiHeart, FiScissors, FiShoppingBag, FiStar } from "react-icons/fi";

import { StampCard } from "@/components/stamp-card";
import { storedImage } from "@/lib/images";
import { isStampCardLayout, isReviewLayout, posterLayout } from "@/lib/poster-layouts";
import {
    cardTheme,
    readableInk,
    stampIcon as readStampIcon,
    type StampIcon,
} from "@/lib/stamp-card-design";

// What StampCard is laid out at before the poster zooms it.
const CARD_WIDTH = 380;
import { posterTheme } from "@/lib/poster-colour";

const stampIcons: Record<StampIcon, typeof FiCheck> = {
    check: FiCheck,
    star: FiStar,
    heart: FiHeart,
    coffee: FiCoffee,
    gift: FiGift,
    scissors: FiScissors,
    bag: FiShoppingBag,
};

// The printable QR poster (app/poster/[codeId]), also shown small on the
// QR page so a business can see what it is about to make. Everything is
// sized in em from the root font size, so one design covers A4, A5, two
// to a sheet and a thumbnail.
//
// Four arrangements of the same parts, because the same sheet has to
// work stuck inside a window, propped on a table and pinned by a till:
//
//   classic     a colour band with the name in it, words, then the code
//   code_first  the code on a colour panel at the top, words beneath
//   bold        the whole sheet in colour, read from the pavement
//   minimal     no colour block at all, for a window that wants quiet
//
// And two more for a code that opens a stamp card, which draw the
// card itself. A passer-by reading "Get a free coffee" has no idea
// whether that is today's offer or nine visits away; a row of empty
// stamps says it without a sentence:
//
//   stamp_card  the card drawn whole, the way they will carry it
//   stamp_strip a quieter sheet with the stamps in a line across it
//
// Both need `card`, so they fall back to classic without one.
//
// Paper is not decided here. Any of them prints at A4, A5 or two to a
// sheet.

export * from "@/lib/poster-layouts";

export { followReasons, type FollowPromises } from "@/lib/follow-reasons";

type PosterProps = {
    width: string;
    height: string;
    // The root size everything scales from: 16px at A4.
    fontSize: number;
    businessName: string;
    place?: string | null;
    logoUrl?: string | null;
    // The headline offer, when the poster points at one.
    offer?: { discount: string; description?: string | null } | null;
    qrMarkup: string;
    // The second code, and the network it joins. Only the Wi-Fi layout
    // draws them, and it falls back to an ordinary poster without them
    // — a sheet promising Wi-Fi and showing no code is worse than one
    // that never mentioned it.
    wifiMarkup?: string | null;
    wifiName?: string | null;
    link: string;
    // The business's chosen poster colour, falling back to navy.
    colour?: string | null;
    // Their own two colours, when colour is "custom".
    headerColour?: string | null;
    accentColour?: string | null;
    // How the parts are arranged; see POSTER_LAYOUTS.
    layout?: string | null;
    // Words the business wrote; empty means work them out from the offer.
    eyebrow?: string | null;
    headline?: string | null;
    // The line under the headline on an offer poster: what the offer is,
    // in the business's own words. Empty falls back to the offer's
    // description.
    detail?: string | null;
    // The small line to use when the business hasn't written one, for a
    // poster that isn't about an offer — a stamp card says what it
    // takes to fill: "Collect 9 stamps".
    eyebrowFallback?: string | null;
    // And the big line, from the same place. Both come from
    // suggestedWords(), whose whole job is that the placeholder in the
    // field and the words on the sheet cannot drift -- but only the
    // eyebrow was ever passed, so a stamp card poster printed "See
    // what's on at <place>" under a preview that said "Get a free
    // coffee" (M5).
    headlineFallback?: string | null;
    // The line under "Point your phone camera here". A claim and a
    // stamp card ask for different things.
    caption?: string | null;
    // What this business can actually promise a follower, for the sheet
    // that asks for one. Nothing is listed when nothing is true.
    promises?: FollowPromises;
    // The stamp card this code opens, for the layouts that draw one.
    // Its own colours, not the poster's: what is on the wall should be
    // what lands in their phone.
    card?: {
        stampsRequired: number;
        reward: string;
        terms?: string | null;
        colour?: string | null;
        header?: string | null;
        accent?: string | null;
        stampIcon?: string | null;
    } | null;
    className?: string;
};

// The parts every arrangement is built from, at module level because a
// component declared inside another one is a new type on every render.

function Logo({ url, size = "4.2em" }: { url?: string | null; size?: string }) {
    const src = storedImage(url);

    if (!src) return null;

    return (
        <Image
            src={src}
            alt=""
            width={96}
            height={96}
            className="shrink-0 rounded-[0.8em] object-cover"
            style={{ width: size, height: size }}
        />
    );
}

function Name({
    businessName,
    place,
    onColour,
}: {
    businessName: string;
    place?: string | null;
    // On the coloured band, where the second line is faded against it.
    onColour: boolean;
}) {
    return (
        <div className="min-w-0">
            <p className="truncate font-semibold" style={{ fontSize: "1.9em", lineHeight: 1.1 }}>
                {businessName}
            </p>
            {place && (
                <p
                    className={`mt-[0.2em] ${onColour ? "opacity-70" : "text-brand-ink/60"}`}
                    style={{ fontSize: "1.05em" }}
                >
                    {place}
                </p>
            )}
        </div>
    );
}

function Pill({
    children,
    colour,
    ink,
    dark,
}: {
    children: string;
    colour: string;
    ink: string;
    dark: boolean;
}) {
    return (
        <p
            className="rounded-full px-[1em] py-[0.35em] font-semibold uppercase tracking-[0.12em]"
            style={{
                fontSize: "0.95em",
                backgroundColor: dark ? "rgba(255,255,255,0.18)" : colour,
                // On the bold layout the pill sits on the band itself,
                // so it borrows the band's ink rather than its own.
                color: dark ? "inherit" : ink,
            }}
        >
            {children}
        </p>
    );
}

// Balanced: a headline across a poster leaves one word stranded on the
// last line otherwise.
function Title({ children, size }: { children: string; size: string }) {
    return (
        <h1 className="text-balance font-semibold tracking-tight" style={{ fontSize: size, lineHeight: 1.05 }}>
            {children}
        </h1>
    );
}

// Balanced like the headline above it: three lines with one word alone
// on the last is the commonest way a poster looks unfinished.
function Body({ children, dark }: { children: string; dark: boolean }) {
    return (
        <p
            className={`line-clamp-3 max-w-[24em] text-balance ${dark ? "opacity-80" : "text-brand-ink/75"}`}
            style={{ fontSize: "1.45em", lineHeight: 1.3 }}
        >
            {children}
        </p>
    );
}

// A row of empty stamps, the last one the reward. Drawn here rather
// than with components/stampCard-card.tsx because a poster is sized in em
// from one root font size — the same markup has to hold at A4, at A5
// and in a 72px thumbnail — while the card in the app is sized in
// pixels for a phone. The palette and the icons come from
// lib/stamp-card-design.ts either way, so the two can't drift apart on the
// thing that matters: what the stamps look like.
function StampRow({
    required,
    icon,
    colour,
    ink,
    size = "2.6em",
}: {
    required: number;
    icon: StampIcon;
    colour: string;
    ink: string;
    size?: string;
}) {
    const Icon = stampIcons[icon];
    // A couple already collected, the way every preview in the app
    // draws a card: a row of empty rings reads as a form to fill in,
    // and these are what a customer is being offered.
    const filled = Math.min(2, required - 1);
    // Eight to a row, as the card itself lays them out.
    const columns = Math.min(required, 8);

    // Width enough for exactly one row, so the wrap lands where it was
    // meant to and the short last row centres under the long one. A
    // grid would hang those four off the left.
    const gap = 0.45;
    const across = Number.parseFloat(size);

    return (
        <div
            className="mx-auto flex flex-wrap justify-center"
            style={{
                gap: `${gap}em`,
                width: `${columns * across + (columns - 1) * gap}em`,
            }}
        >
            {Array.from({ length: required }, (_, index) => {
                const isFilled = index < filled;
                const isReward = index === required - 1;

                return (
                    <span
                        key={index}
                        className={`flex items-center justify-center rounded-full border-[0.12em] ${isFilled ? "" : "border-dashed"}`}
                        style={{
                            width: size,
                            height: size,
                            borderColor: isFilled || isReward ? colour : "rgba(21, 20, 18,0.22)",
                            backgroundColor: isFilled ? colour : isReward ? `${colour}1a` : "transparent",
                            color: isFilled ? ink : colour,
                        }}
                    >
                        {isReward ? (
                            <FiGift aria-hidden="true" style={{ width: "55%", height: "55%" }} />
                        ) : (
                            isFilled && <Icon aria-hidden="true" style={{ width: "52%", height: "52%" }} />
                        )}
                    </span>
                );
            })}
        </div>
    );
}

// The card as they will carry it — the component the dashboard and the
// customer's own page draw, not a copy of it, so the picture on the
// wall cannot drift from the thing in their phone.
//
// It is built in pixels for a phone, and a poster is built in em from
// one root size, so it is zoomed to the width the sheet has room for.
// zoom scales the layout box too, which is what keeps the sheet's own
// spacing honest; a transform would leave a hole the card's full size.
function CardOnPoster({
    businessName,
    logoUrl,
    card,
    qrMarkup,
    fontSize,
    widthEm,
}: {
    businessName: string;
    logoUrl?: string | null;
    card: NonNullable<PosterProps["card"]>;
    qrMarkup: string;
    fontSize: number;
    widthEm: number;
}) {
    return (
        <div style={{ zoom: (widthEm * fontSize) / CARD_WIDTH }}>
            {/* Back to a page's own defaults: the card's text sizes are
                rem and px, so the few lines with no size of their own
                would inherit the poster's em scale and come out a
                quarter the size of everything beside them — and the
                sheet's centred text would centre the name over the line
                under it instead of ranging both left of the logo. */}
            <div className="text-left" style={{ width: `${CARD_WIDTH}px`, fontSize: "16px" }}>
                <StampCard
                    businessName={businessName}
                    logoUrl={logoUrl}
                    stampsRequired={card.stampsRequired}
                    reward={card.reward}
                    // The same two the previews show: a card nobody has
                    // started reads as a form rather than an offer.
                    stamps={Math.min(2, card.stampsRequired - 1)}
                    terms={card.terms}
                    // No code: nobody holds this one yet, and a made-up
                    // one on a wall is a code somebody will try to type.
                    //
                    // The card says "Show it when you pay" over its QR
                    // (mockup 214), which is what the one in a pocket
                    // is for. A card on a wall is the other way round,
                    // so the poster says what this one is for under it.
                    note={
                        <span className="flex flex-col gap-0.5 text-[14px] leading-[1.35]">
                            <span className="font-semibold">Scan to get your own</span>
                            <span className="text-[#4F4A42]">
                                It&apos;s free, and your stamps live in your phone.
                            </span>
                        </span>
                    }
                    // The only code on the sheet, and a window is
                    // further away than a pocket: about 50mm at A4.
                    qrSize="size-48"
                    // The poster's own code, so scanning the card in the
                    // picture joins the card in the picture.
                    qr={<span className="block size-full" dangerouslySetInnerHTML={{ __html: qrMarkup }} />}
                    colour={card.colour}
                    header={card.header}
                    accent={card.accent}
                    stampIcon={card.stampIcon}
                    // No shadow on paper, for the reason the code's
                    // tile has none: a printer flattens the blur into a
                    // solid grey rectangle round the card. The hairline
                    // border it already has keeps its edge.
                    className="border-brand-ink/10 print:shadow-none"
                />
            </div>
        </div>
    );
}

// No shadow on paper: a printer flattens the blur into a solid grey
// rectangle around the code, which reads as the words above and below
// running into it. A hairline keeps the card's edge instead.
function Code({ markup, size = "23em" }: { markup: string; size?: string }) {
    return (
        <div
            className="rounded-[1.4em] bg-white p-[1em] shadow-[0_0.4em_1.6em_rgba(21, 20, 18,0.12)] print:border print:border-brand-ink/10 print:shadow-none [&>svg]:h-full [&>svg]:w-full"
            style={{ width: size, height: size }}
            dangerouslySetInnerHTML={{ __html: markup }}
        />
    );
}

function ScanLines({ caption, dark }: { caption: string; dark: boolean }) {
    return (
        <>
            <p className="font-semibold" style={{ fontSize: "1.5em" }}>
                Point your phone camera here
            </p>
            <p
                className={`mt-[0.3em] ${dark ? "opacity-75" : "text-brand-ink/70"}`}
                style={{ fontSize: "1.05em" }}
            >
                {caption}
            </p>
        </>
    );
}

function Footer({ link, dark }: { link: string; dark: boolean }) {
    return (
        <footer
            className={`flex items-center justify-between px-[2.5em] py-[1.2em] ${dark ? "bg-white" : "border-t border-brand-ink/10"}`}
        >
            <Image
                src="/brand/promotello-horizontal-primary.svg"
                alt="Promotello"
                width={180}
                height={48}
                style={{ width: "9em", height: "auto" }}
            />
            <p className="text-brand-ink/70" style={{ fontSize: "0.95em" }}>
                {link.replace(/^https?:\/\//, "")}
            </p>
        </footer>
    );
}

export function QrPoster(props: PosterProps) {
    const {
        width,
        height,
        fontSize,
        businessName,
        place,
        logoUrl,
        offer,
        qrMarkup,
        wifiMarkup,
        wifiName,
        link,
        colour,
        headerColour,
        accentColour,
        layout,
        promises,
        eyebrow,
        headline,
        detail,
        eyebrowFallback,
    headlineFallback,
        caption,
        card,
        className = "",
    } = props;

    const wifiReady = layout === "wifi" && Boolean(wifiMarkup && wifiName);

    // A code that opens the business page lands on a list of offers, so
    // "claim it" has nothing to point at yet.
    const theme = posterTheme({ colour, header: headerColour, accent: accentColour });
    // A card layout with no card to draw is a classic poster: a code
    // saved as a stamp card and later pointed somewhere else still has
    // to print.
    const asked = posterLayout(layout);
    const chosen = isStampCardLayout(asked) && !card ? "classic" : asked;
    // The card's own stamp colour, for the layout that draws the stamps
    // without the card around them.
    const cardStamp = cardTheme({
        colour: card?.colour,
        header: card?.header,
        accent: card?.accent,
    }).stamp;
    const reviews = isReviewLayout(chosen);
    const dark = chosen === "bold" || chosen === "review_bold";
    const follows = chosen === "follow";
    const pill =
        eyebrow?.trim() ||
        eyebrowFallback?.trim() ||
        (reviews
            ? "Enjoyed it?"
            : follows
                ? "Follow us"
                : offer
                    ? "Exclusive offer"
                    : "Scan for offers");
    const title =
        headline?.trim() ||
        headlineFallback?.trim() ||
        (reviews
            ? "Leave us a review"
            : follows
                ? "Be first to know"
                : offer
                    ? offer.discount
                    : `See what's on at ${businessName}`);
    const body = follows || reviews ? detail?.trim() || null : offer ? detail?.trim() || offer.description : null;
    const scanLine =
        caption?.trim() ||
        (reviews
            // Said plainly, because the ask is the whole sheet. "It
            // takes a minute" is the objection answered before it is
            // raised, and it is true.
            ? "Scan to leave a review on Google. It takes a minute, and it helps us more than you'd think."
            : follows
                ? "Scan to follow. No app to download, and you can stop any time."
                : offer
                    ? "Claim it free on Promotello, then show your code when you pay."
                    // A stamp card is an invitation to start collecting,
                    // not a claim: "Claim it free, then show your code
                    // when you pay" is about a voucher, and it was what
                    // printed on every card poster (M5).
                    : card
                        ? "Scan to start collecting. No app to download — the card lives on your phone."
                        : "Every offer is free to claim on Promotello. Show your code when you pay.");

    // A written headline is usually a sentence, so it needs smaller type.
    const titleSize = headline?.trim() ? "3.4em" : offer ? "5.4em" : "3.8em";

    const sheet = `relative flex flex-col overflow-hidden ${dark ? "" : "bg-brand-paper text-brand-ink"} ${className}`;
    const style = {
        width,
        height,
        fontSize: `${fontSize}px`,
        ...(dark ? { backgroundColor: theme.header, color: theme.ink } : {}),
    };

    // Two codes, side by side, with the network one first. Somebody
    // standing in front of this wants the Wi-Fi; the offers are what
    // they read while the page loads, which is the only reason this
    // sheet gets on a wall at all.
    if (wifiReady) {
        return (
            <article className={sheet} style={style}>
                <header
                    className="flex items-center gap-[1em] px-[2.5em] py-[1.4em]"
                    style={{ backgroundColor: theme.header, color: theme.ink }}
                >
                    <Logo url={logoUrl} size="3.2em" />
                    <Name businessName={businessName} place={place} onColour />
                </header>

                <div className="flex flex-1 flex-col items-center justify-center px-[2.5em] text-center">
                    <p
                        className="font-semibold tracking-tight"
                        style={{ fontSize: "3.4em", lineHeight: 1.05 }}
                    >
                        Free Wi-Fi
                    </p>

                    <div className="mt-[1.2em] grid w-full grid-cols-2 items-start gap-[1.4em]">
                        <div className="flex flex-col items-center">
                            <Code markup={wifiMarkup!} size="13em" />
                            <p className="mt-[0.7em] font-semibold" style={{ fontSize: "1.3em" }}>
                                Join the Wi-Fi
                            </p>
                            {/* The name in print as well as in the code.
                                A phone that will not scan is the reason
                                anybody asks at the counter. */}
                            <p
                                className="mt-[0.15em] opacity-70"
                                style={{ fontSize: "1.05em", lineHeight: 1.35 }}
                            >
                                {wifiName}
                            </p>
                        </div>

                        <div className="flex flex-col items-center">
                            <Code markup={qrMarkup} size="13em" />
                            <p className="mt-[0.7em] font-semibold" style={{ fontSize: "1.3em" }}>
                                {offer ? "Claim this offer" : "See what's on"}
                            </p>
                            <p
                                className="mt-[0.15em] opacity-70"
                                style={{ fontSize: "1.05em", lineHeight: 1.35 }}
                            >
                                {offer?.discount ?? "Offers and our stamp card"}
                            </p>
                        </div>
                    </div>
                </div>

                <Footer link={link} dark={dark} />
            </article>
        );
    }

    if (follows) {
        return (
            <article className={sheet} style={style}>
                {/* Their name on the band, because this sheet asks for
                    something rather than giving something away: the
                    person has to know whose list they are joining
                    before they point a camera at it. */}
                <header
                    className="flex items-center gap-[1em] px-[2.5em] py-[1.4em]"
                    style={{ backgroundColor: theme.header, color: theme.ink }}
                >
                    <Logo url={logoUrl} size="3.2em" />
                    <Name businessName={businessName} place={place} onColour />
                </header>

                <div className="flex flex-1 flex-col items-center justify-center gap-[0.5em] px-[2.5em] py-[1.4em] text-center">
                    <Pill colour={theme.accent} ink={theme.accentInk} dark={dark}>{pill}</Pill>
                    <Title size={headline?.trim() ? "3em" : "4.2em"}>{title}</Title>
                    {body && <Body dark={dark}>{body}</Body>}

                    {/* The reasons, not a paragraph. Nobody reads a
                        poster; they read three lines of it, and these
                        are the three worth having. */}
                    <ul className="mt-[0.7em] space-y-[0.5em] text-left">
                        {followReasons(
                            promises ?? { emailsOffers: false, welcome: false, birthday: false },
                        ).map((reason) => (
                            <li key={reason} className="flex items-start gap-[0.6em]">
                                <span
                                    className="mt-[0.35em] inline-block shrink-0 rounded-full"
                                    style={{ width: "0.5em", height: "0.5em", backgroundColor: theme.accent }}
                                />
                                <span style={{ fontSize: "1.25em", lineHeight: 1.45 }}>{reason}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="mt-[0.9em]">
                        <Code markup={qrMarkup} size="19em" />
                    </div>

                    <div className="mt-[0.5em]">
                        <ScanLines caption={scanLine} dark={dark} />
                    </div>
                </div>

                <Footer link={link} dark={dark} />
            </article>
        );
    }

    // Asking for a review, in three arrangements of the same parts. The
    // business's name is on every one of them: a code on a till with no
    // name over it is the shape of every parking-meter scam people are
    // told to ignore.
    if (reviews) {
        const codeFirst = chosen === "review_code_first";
        const quiet = chosen === "review_quiet";

        return (
            <article className={sheet} style={style}>
                {codeFirst && (
                    <div
                        className="flex items-center justify-center py-[2.2em]"
                        style={{ backgroundColor: theme.header }}
                    >
                        <Code markup={qrMarkup} size="21em" />
                    </div>
                )}

                {!codeFirst && (
                    <header
                        className={`flex items-center gap-[1em] px-[2.5em] py-[1.4em] ${quiet ? "" : ""}`}
                        style={
                            quiet
                                ? undefined
                                : { backgroundColor: theme.header, color: theme.ink }
                        }
                    >
                        <Logo url={logoUrl} size="3.2em" />
                        <Name businessName={businessName} place={place} onColour={!quiet} />
                    </header>
                )}

                <div className="flex flex-1 flex-col items-center justify-center gap-[0.6em] px-[2.5em] py-[1.4em] text-center">
                    <Pill colour={theme.accent} ink={theme.accentInk} dark={dark}>{pill}</Pill>
                    <Title size={headline?.trim() ? "3.2em" : "4.6em"}>{title}</Title>
                    {body && <Body dark={dark}>{body}</Body>}

                    {!codeFirst && (
                        <div className="mt-[1em]">
                            <Code markup={qrMarkup} size="21em" />
                        </div>
                    )}

                    <div className="mt-[0.6em]">
                        <ScanLines caption={scanLine} dark={dark} />
                    </div>

                    {codeFirst && (
                        <div className="mt-[0.8em] flex items-center gap-[1em]">
                            <Logo url={logoUrl} size="3.2em" />
                            <p className="truncate font-semibold" style={{ fontSize: "1.6em" }}>
                                {businessName}
                            </p>
                        </div>
                    )}
                </div>

                <Footer link={link} dark={dark} />
            </article>
        );
    }

    if (chosen === "code_first") {
        return (
            <article className={sheet} style={style}>
                {/* The code is the whole top of the sheet: somebody at a
                    table has their phone out already. */}
                <div
                    className="flex items-center justify-center py-[2.2em]"
                    style={{ backgroundColor: theme.header }}
                >
                    <Code markup={qrMarkup} size="21em" />
                </div>

                <div className="flex flex-1 flex-col items-center justify-center gap-[0.5em] px-[2.5em] py-[1.5em] text-center">
                    <Pill colour={theme.accent} ink={theme.accentInk} dark={dark}>{pill}</Pill>
                    <Title size={titleSize}>{title}</Title>
                    {body && <Body dark={dark}>{body}</Body>}

                    <div className="mt-[0.6em] flex items-center gap-[1em]">
                        <Logo url={logoUrl} size="3.2em" />
                        <p className="truncate font-semibold" style={{ fontSize: "1.6em" }}>
                            {businessName}
                        </p>
                    </div>

                    <div className="mt-[0.4em]">
                        <ScanLines caption={scanLine} dark={dark} />
                    </div>
                </div>

                <Footer link={link} dark={dark} />
            </article>
        );
    }

    if (chosen === "bold") {
        return (
            <article className={sheet} style={style}>
                {/* Read from the pavement: no bands, no cream, the
                    offer as big as the sheet allows. */}
                <div className="flex flex-1 flex-col items-center justify-center gap-[0.6em] px-[2.5em] py-[2em] text-center">
                    <Pill colour={theme.accent} ink={theme.accentInk} dark={dark}>{pill}</Pill>
                    <Title size={titleSize}>{title}</Title>
                    {body && <Body dark={dark}>{body}</Body>}

                    <div className="mt-[0.8em]">
                        <Code markup={qrMarkup} size="21em" />
                    </div>

                    <div className="mt-[0.6em]">
                        <ScanLines caption={scanLine} dark={dark} />
                    </div>

                    <div className="mt-[1em] flex items-center gap-[0.8em]">
                        <Logo url={logoUrl} size="3em" />
                        <p className="truncate font-semibold" style={{ fontSize: "1.5em" }}>
                            {businessName}
                            {place && <span className="opacity-70"> · {place}</span>}
                        </p>
                    </div>
                </div>

                <Footer link={link} dark={dark} />
            </article>
        );
    }

    if (chosen === "stamp_card") {
        return (
            <article className={sheet} style={style}>
                {/* The card is the picture on this one: a row of empty
                    circles says "nine visits" faster than any line of
                    type can. */}
                <header
                    className="flex items-center gap-[1em] px-[2.5em] py-[1.4em]"
                    style={{ backgroundColor: theme.header, color: theme.ink }}
                >
                    <Logo url={logoUrl} size="3.2em" />
                    <Name businessName={businessName} place={place} onColour />
                </header>

                <div className="flex flex-1 flex-col items-center justify-center gap-[0.8em] px-[2.5em] py-[1em] text-center">
                    <Pill colour={theme.accent} ink={theme.accentInk} dark={dark}>{pill}</Pill>
                    <Title size={headline?.trim() ? "2.8em" : "3.4em"}>{title}</Title>

                    {/* One code on the sheet, and it is the one on the
                        card: a second copy of it above would be the
                        same scan twice, and the card is the thing worth
                        looking at. */}
                    <div className="mt-[0.4em]">
                        <CardOnPoster
                            businessName={businessName}
                            logoUrl={logoUrl}
                            card={card!}
                            qrMarkup={qrMarkup}
                            fontSize={fontSize}
                            widthEm={27}
                        />
                    </div>

                    <div className="mt-[0.4em]">
                        <ScanLines caption={scanLine} dark={dark} />
                    </div>
                </div>

                <Footer link={link} dark={dark} />
            </article>
        );
    }

    if (chosen === "stamp_strip") {
        return (
            <article className={sheet} style={style}>
                {/* No band and no card: the stamps themselves are the
                    whole middle of the sheet, big enough to count from
                    across a room. */}
                <header className="flex items-center gap-[1em] px-[2.5em] pt-[2.4em]">
                    <Logo url={logoUrl} size="3.4em" />
                    <Name businessName={businessName} place={place} onColour={false} />
                </header>

                <div className="flex flex-1 flex-col items-center justify-center gap-[1em] px-[2.5em] text-center">
                    <Pill colour={theme.accent} ink={theme.accentInk} dark={dark}>{pill}</Pill>
                    <Title size={headline?.trim() ? "3em" : "4em"}>{title}</Title>

                    {/* What the card asks for in the business's own
                        words, where the card itself isn't drawn to say
                        it. */}
                    {body && <Body dark={dark}>{body}</Body>}

                    <div className="mt-[0.3em] w-full">
                        <StampRow
                            required={card!.stampsRequired}
                            icon={readStampIcon(card!.stampIcon)}
                            colour={cardStamp}
                            ink={readableInk(cardStamp)}
                            size="3.4em"
                        />
                    </div>

                    <div className="mt-[0.8em]">
                        <Code markup={qrMarkup} size="19em" />
                    </div>

                    <div className="mt-[0.2em]">
                        <ScanLines caption={scanLine} dark={dark} />
                    </div>
                </div>

                <Footer link={link} dark={dark} />
            </article>
        );
    }

    if (chosen === "minimal") {
        return (
            <article className={sheet} style={style}>
                {/* Nothing shouting: a name, a code, and one line. */}
                <header className="flex items-center gap-[1em] px-[2.5em] pt-[2.4em]">
                    <Logo url={logoUrl} size="3.4em" />
                    <Name businessName={businessName} place={place} onColour={false} />
                </header>

                <div className="flex flex-1 flex-col items-center justify-center gap-[0.8em] px-[2.5em] text-center">
                    <Code markup={qrMarkup} size="24em" />

                    <h1
                        className="mt-[0.6em] text-balance font-semibold tracking-tight"
                        style={{ fontSize: headline?.trim() ? "2.8em" : "3.4em", lineHeight: 1.1 }}
                    >
                        {title}
                    </h1>

                    <p className="text-brand-ink/70" style={{ fontSize: "1.2em" }}>
                        Point your phone camera here
                    </p>
                </div>

                <Footer link={link} dark={dark} />
            </article>
        );
    }

    return (
        <article className={sheet} style={style}>
            <header
                className="flex items-center gap-[1em] px-[2.5em] py-[1.8em]"
                style={{ backgroundColor: theme.header, color: theme.ink }}
            >
                <Logo url={logoUrl} />
                <Name businessName={businessName} place={place} onColour />
            </header>

            <div className="flex flex-1 flex-col items-center justify-center px-[2.5em] py-[1.5em] text-center">
                <Pill colour={theme.accent} ink={theme.accentInk} dark={dark}>{pill}</Pill>

                <div className="mt-[0.5em]">
                    <Title size={titleSize}>{title}</Title>
                </div>

                {body && (
                    <div className="mt-[0.5em]">
                        <Body dark={dark}>{body}</Body>
                    </div>
                )}

                <div className="mt-[1.6em]">
                    <Code markup={qrMarkup} />
                </div>

                <div className="mt-[1em]">
                    <ScanLines caption={scanLine} dark={dark} />
                </div>
            </div>

            <Footer link={link} dark={dark} />
        </article>
    );
}

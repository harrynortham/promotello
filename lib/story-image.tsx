import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { BRAND_ACCENT, BRAND_INK, BRAND_PAPER } from "@/lib/brand";
import { ImageResponse } from "next/og";

// Share images for an offer or event, in brand colours, using the offer's
// photo when it has one. Built with next/og.
//   story: 1080×1920, Instagram and Facebook stories
//   post:  1080×1080, Instagram and Facebook feed posts
//   og:    1200×630, link previews on WhatsApp, Facebook, X and iMessage

export type ShareImageFormat = "story" | "post" | "og" | "place";

type ShareImageContent = {
    eyebrow: string;
    headline: string;
    badge?: string;
    detail?: string;
    // The business's own colour, for the one thing on a place's
    // link preview that carries any.
    accent?: string | null;
    business: string;
    url: string;
    imageUrl?: string | null;
};

// The display face, as a file, because next/font/google hands the
// browser a stylesheet and hands next/og nothing. Satori needs the
// bytes, so the one weight these images set is in the repo
// (public/fonts/README.md says why it is not loaded like the rest).
//
// Not covered by a unit test: node --test cannot load a .tsx, and
// these are .tsx because satori takes elements. They are checked by
// rendering one -- /opengraph-image on the dev server is the quickest,
// since the photo variants are blocked locally by next/og's SSRF
// guard, the local Supabase host being a private address.
//
// Read once per process rather than per image: an og image is
// rendered on a request, and three of these go out for every share.
let displayFont: Promise<Buffer> | null = null;

function bricolage() {
    displayFont ??= readFile(
        join(process.cwd(), "public/fonts/bricolage-grotesque-extrabold.ttf"),
    );

    return displayFont;
}

const sizes: Record<ShareImageFormat, { width: number; height: number }> = {
    story: { width: 1080, height: 1920 },
    post: { width: 1080, height: 1080 },
    og: { width: 1200, height: 630 },
    // A link preview is a link preview whatever it is of.
    place: { width: 1200, height: 630 },
};

function Badge({ text, size }: { text: string; size: number }) {
    return (
        <div
            style={{
                display: "flex",
                alignSelf: "flex-start",
                background: BRAND_ACCENT,
                color: BRAND_INK,
                fontSize: size,
                fontWeight: 700,
                padding: `${size * 0.28}px ${size * 0.62}px`,
                borderRadius: 999,
            }}
        >
            {text}
        </div>
    );
}

function Story({ content }: { content: ShareImageContent }) {
    return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", fontFamily: "Bricolage Grotesque", background: BRAND_INK, color: BRAND_PAPER }}>
            {content.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={content.imageUrl} alt="" width={1080} height={760} style={{ width: 1080, height: 760, objectFit: "cover" }} />
            ) : (
                <div style={{ display: "flex", height: 300 }} />
            )}
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "70px 90px 110px" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                    <div style={{ fontSize: 40, letterSpacing: 6, textTransform: "uppercase", color: BRAND_ACCENT }}>{`${content.eyebrow} · ${content.business}`}</div>
                    {content.badge && (
                        <div style={{ display: "flex", marginTop: 44 }}>
                            <Badge text={content.badge} size={58} />
                        </div>
                    )}
                    <div style={{ display: "flex", width: 900, fontSize: content.headline.length > 40 ? 76 : 92, fontWeight: 700, lineHeight: 1.08, marginTop: 36 }}>{content.headline}</div>
                    {content.detail && <div style={{ fontSize: 46, marginTop: 30, opacity: 0.8 }}>{content.detail}</div>}
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                    <div style={{ fontSize: 42, opacity: 0.7 }}>Claim it free on</div>
                    <div style={{ fontSize: 72, fontWeight: 700, color: BRAND_ACCENT }}>promotello</div>
                    <div style={{ fontSize: 34, opacity: 0.6, marginTop: 8 }}>{content.url}</div>
                </div>
            </div>
        </div>
    );
}

function Post({ content }: { content: ShareImageContent }) {
    return (
        <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Bricolage Grotesque", background: BRAND_INK, color: BRAND_PAPER }}>
            {content.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={content.imageUrl} alt="" width={1080} height={1080} style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1080, objectFit: "cover" }} />
            )}
            <div
                style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: 1080,
                    height: 1080,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    padding: 80,
                    backgroundImage: "linear-gradient(to bottom, rgba(21, 20, 18,0.05) 25%, rgba(21, 20, 18,0.95) 72%)",
                }}
            >
                <div style={{ fontSize: 34, letterSpacing: 5, textTransform: "uppercase", color: BRAND_ACCENT }}>{content.business}</div>
                {content.badge && (
                    <div style={{ display: "flex", marginTop: 28 }}>
                        <Badge text={content.badge} size={46} />
                    </div>
                )}
                <div style={{ display: "flex", width: 920, fontSize: content.headline.length > 40 ? 62 : 76, fontWeight: 700, lineHeight: 1.08, marginTop: 24 }}>{content.headline}</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 36 }}>
                    <div style={{ fontSize: 34, opacity: 0.8 }}>{content.detail ?? ""}</div>
                    <div style={{ fontSize: 46, fontWeight: 700, color: BRAND_ACCENT }}>promotello</div>
                </div>
            </div>
        </div>
    );
}

// A place's own link preview, following the page it links to
// (mockups 142 to 144): cream, the name, and the offer in their
// colour when one is on. No photograph across the left.
//
// Its own renderer. LinkPreview draws the other four -- the site, the
// blog, an offer, a business listing -- and this brief is about the
// place page.
function PlaceLinkPreview({ content }: { content: ShareImageContent }) {
    const accent = content.accent ?? BRAND_ACCENT;

    return (
        <div
            style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                fontFamily: "Bricolage Grotesque",
                background: BRAND_PAPER,
                color: BRAND_INK,
                padding: 72,
            }}
        >
            <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", fontSize: 64, fontWeight: 800, letterSpacing: -2 }}>
                    {content.headline}
                </div>

                {content.detail && (
                    <div style={{ display: "flex", fontSize: 30, marginTop: 18, color: "#4F4A42" }}>
                        {content.detail}
                    </div>
                )}
            </div>

            {content.badge && (
                <div
                    style={{
                        display: "flex",
                        alignSelf: "flex-start",
                        background: accent,
                        color: BRAND_INK,
                        borderRadius: 999,
                        padding: "18px 34px",
                        fontSize: 34,
                        fontWeight: 800,
                    }}
                >
                    {content.badge}
                </div>
            )}

            <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: "#4F4A42" }}>
                on promotello.
            </div>
        </div>
    );
}

function LinkPreview({ content }: { content: ShareImageContent }) {
    return (
        <div style={{ width: "100%", height: "100%", display: "flex", fontFamily: "Bricolage Grotesque", background: BRAND_INK, color: BRAND_PAPER }}>
            {content.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={content.imageUrl} alt="" width={520} height={630} style={{ width: 520, height: 630, objectFit: "cover" }} />
            )}
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "56px 60px" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                    <div style={{ fontSize: 26, letterSpacing: 4, textTransform: "uppercase", color: BRAND_ACCENT }}>{content.business}</div>
                    {content.badge && (
                        <div style={{ display: "flex", marginTop: 26 }}>
                            <Badge text={content.badge} size={34} />
                        </div>
                    )}
                    <div style={{ display: "flex", width: 560, fontSize: content.headline.length > 50 ? 46 : 56, fontWeight: 700, lineHeight: 1.1, marginTop: 22 }}>{content.headline}</div>
                    {content.detail && <div style={{ fontSize: 28, marginTop: 18, opacity: 0.8 }}>{content.detail}</div>}
                </div>
                <div style={{ fontSize: 36, fontWeight: 700, color: BRAND_ACCENT }}>promotello</div>
            </div>
        </div>
    );
}

// The photo, as bytes the renderer already holds rather than an address
// for it to go and get.
//
// ImageResponse fetches an <img src> itself, from inside its own
// sandbox, and that fetch cannot reach a Supabase stack on
// http://127.0.0.1:55321 -- the address every stored photo has in
// development. The whole route then died with the connection reset,
// so a shared offer with a photo had no link preview at all locally.
// A public https URL works, which is why this was invisible until the
// seed gave its offers photos.
//
// Fetching here is not an extra round trip: it replaces the one the
// renderer was making. And if the photo cannot be had at all, the
// image is drawn without it -- a preview in the brand's colours is
// worth more than a 500.
async function inlined(url: string | null | undefined) {
    if (!url || url.startsWith("data:")) return url ?? null;

    try {
        const response = await fetch(url);

        if (!response.ok) return null;

        const type = response.headers.get("content-type") ?? "image/jpeg";
        const bytes = Buffer.from(await response.arrayBuffer());

        return `data:${type};base64,${bytes.toString("base64")}`;
    } catch {
        return null;
    }
}

export async function shareImage(raw: ShareImageContent, format: ShareImageFormat = "story") {
    const content = { ...raw, imageUrl: await inlined(raw.imageUrl) };

    const element =
        format === "post" ? (
            <Post content={content} />
        ) : format === "place" ? (
            <PlaceLinkPreview content={content} />
        ) : format === "og" ? (
            <LinkPreview content={content} />
        ) : (
            <Story content={content} />
        );

    return new ImageResponse(element, {
        ...sizes[format],
        fonts: [
            {
                name: "Bricolage Grotesque",
                data: await bricolage(),
                weight: 800,
                style: "normal",
            },
        ],
        headers: { "Content-Disposition": `inline; filename=${format}.png` },
    });
}

// Kept for the event route.
export function storyImage(content: ShareImageContent) {
    return shareImage(content, "story");
}

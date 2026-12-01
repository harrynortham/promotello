import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { qrLink, qrSvg } from "@/lib/qr";
import { wifiPayload, type Wifi } from "@/lib/wifi";
import { requestOrigin } from "@/lib/request-origin";
import { createClient } from "@/utils/supabase/server";
import { QrPoster } from "@/components/qr-poster";
import { followPromises } from "@/lib/follow-promises";
import { PrintToolbar } from "./print-toolbar";
import { posterSize, sheetSize } from "@/lib/poster-sizes";

// Saving a poster as a PDF names the file after the page, so a static
// title gave every poster a business ever printed the same name and a
// dialog asking to overwrite the last one. The title says which poster
// this is: the business, the spot it is for, and the paper.
import { stillRunning } from "@/lib/offers";

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
    const robots = { index: false, follow: false };
    const [{ codeId }, { size: sizeParam }] = await Promise.all([params, searchParams]);

    // Who is asking decides what this says, so it is never prerendered.
    // Without this the title is worked out while the shell is being
    // built, and the Supabase client reading a token's expiry is
    // Date.now() during a prerender, which Next refuses.
    await connection();

    const supabase = await createClient();

    // RLS: only this code's own team sees it, and a stranger gets the
    // plain title rather than a business's name.
    const { data: code } = await supabase
        .from("qr_codes")
        .select("code, label, businesses ( name )")
        .eq("id", codeId)
        .maybeSingle();

    // absolute: the site's " | Promotello" suffix would be in the
    // filename too, and a browser has to mangle the pipe.
    if (!code) {
        return { title: { absolute: "QR poster" }, robots };
    }

    const business = Array.isArray(code.businesses) ? code.businesses[0] : code.businesses;
    const paper = posterSize(sizeParam).label;

    // Dashes and brackets only: a browser builds the filename out of
    // this, and a slash or a colon is a filename it has to mangle.
    const title = [business?.name, "QR poster", code.label]
        .filter(Boolean)
        .join(" - ")
        .replace(/[\\/:*?"<>|]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    // The code on the end, as the downloaded image carries it: two
    // spots can be called the same thing, and a business saving its
    // second Till poster shouldn't be asked to overwrite its first.
    return { title: { absolute: `${title} (${paper}) - ${code.code}` }, robots };
}

type PageProps = {
    params: Promise<{ codeId: string }>;
    searchParams: Promise<{ size?: string }>;
};

function todayIso() {
    return new Date().toISOString().slice(0, 10);
}

async function Poster({ params, searchParams }: PageProps) {
    await connection();

    const [{ codeId }, { size: sizeParam }] = await Promise.all([params, searchParams]);
    const size = posterSize(sizeParam);
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login?next=/business/dashboard");
    }

    // RLS only returns codes for businesses this user belongs to.
    const { data: qr } = await supabase
        .from("qr_codes")
        .select(
            `
                id, code, label, offer_id, stamp_card_program_id, follows, business_id, poster_colour, poster_layout, poster_header, poster_accent,
                poster_eyebrow, poster_headline, poster_description,
                businesses ( name, logo_url, category, business_locations ( region, city ) )
            `,
        )
        .eq("id", codeId)
        .maybeSingle();

    if (!qr) {
        notFound();
    }

    const business = Array.isArray(qr.businesses) ? qr.businesses[0] : qr.businesses;
    const location = Array.isArray(business?.business_locations)
        ? business.business_locations[0]
        : business?.business_locations;

    // The offer the code opens, if it opens one. A code pointed at the
    // business page carries the business's own words instead, which is
    // what its preview showed when it was made — and it can't go stale
    // behind a window when the offer it borrowed ends.
    const offerQuery = qr.offer_id
        ? supabase
            .from("offers")
            .select("title, discount, description")
            .eq("id", qr.offer_id)
            .eq("business_id", qr.business_id)
            .eq("approval_status", "approved")
            .or(stillRunning(todayIso()))
            .is("plan_paused_at", null)
            .limit(1)
        : Promise.resolve({ data: [] as { title: string; discount: string; description: string }[] });

    // The card, when the code opens one. Its words are the poster's:
    // what it takes to fill, and what it is worth.
    const stampCardQuery = qr.stamp_card_program_id
        ? supabase
            .from("stamp_card_programs")
            .select("stamps_required, reward, terms, card_colour, card_header, card_accent, stamp_icon")
            .eq("id", qr.stamp_card_program_id)
            .eq("is_active", true)
            .is("closed_at", null)
            .maybeSingle()
        : Promise.resolve({ data: null });

    const [{ data: offers }, { data: stampCard }, origin, promises] = await Promise.all([
        offerQuery,
        stampCardQuery,
        requestOrigin(),
        // Only the sheet that asks to be followed lists them, and it
        // lists what this business can actually do today.
        qr.follows ? followPromises(qr.business_id) : Promise.resolve(undefined),
    ]);
    const offer = offers?.[0] ?? null;
    const link = qrLink(origin, qr.code);
    const svg = await qrSvg(link);

    // The network, for the two-code sheet. Read only when that layout
    // is chosen: the row is team-only and there is no reason to touch
    // it for a poster that will not print it.
    const { data: wifi } =
        qr.poster_layout === "wifi"
            ? await supabase
                  .from("business_wifi")
                  .select("ssid, password, security, hidden")
                  .eq("business_id", qr.business_id)
                  .maybeSingle()
            : { data: null };

    const payload = wifi ? wifiPayload(wifi as Wifi) : null;
    // A darker code than the page one, because it sits beside it and
    // two identical squares is the one way somebody scans the wrong one.
    const wifiSvg = payload ? await qrSvg(payload) : null;
    const dims = size;
    const sheet = sheetSize(size);
    const place = location?.region || location?.city;

    return (
        <>
            {/* Printing is the whole point of this page, so the print
                rules are not an afterthought:

                - print-color-adjust keeps the navy band, the coral pill
                  and the cream paper. Without it the browser drops every
                  background and the poster comes out white.
                - The page box is the poster exactly, with no margin of
                  its own, so nothing is scaled to fit or pushed onto a
                  second sheet.
                - The body's default margin would make the poster wider
                  than the printable area, which is what makes a browser
                  shrink the whole thing. */}
            <style>{`
                @page { size: ${dims.page}; margin: 0; }

                @media print {
                    html, body {
                        margin: 0;
                        padding: 0;
                        width: ${sheet.width};
                        height: ${sheet.height};
                        background: #fff !important;
                    }

                    body * {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                }
            `}</style>

            <PrintToolbar
                backHref={`/business/${qr.business_id}/posters`}
                codeId={qr.id}
                size={size.value}
                sizeHrefs={{
                    a4: `/poster/${qr.id}?size=a4`,
                    a5: `/poster/${qr.id}?size=a5`,
                    a5x2: `/poster/${qr.id}?size=a5x2`,
                    a6x4: `/poster/${qr.id}?size=a6x4`,
                }}
            />

            {/* Copies sharing a sheet, to be cut apart. Two sit side by
                side on a landscape A4; four tile two by two on a
                portrait one. On screen the cut lines sit between them;
                on paper the lines are all that is added. */}
            <div className="flex justify-center bg-[#E9E4DD] py-10 print:bg-white print:py-0">
                <div
                    // A grid rather than a wrapping row: the cut line is
                    // a 1px border, which is enough to push the second
                    // card past the sheet's width and drop it onto a
                    // row of its own. Columns do not reflow.
                    className={dims.copies === 4 ? "grid grid-cols-2" : "flex"}
                    style={dims.copies === 4 ? { width: sheet.width } : undefined}
                >
                {Array.from({ length: dims.copies }, (_, copy) => (
                    <div
                        key={copy}
                        className={[
                            // Down the middle, and across it when there
                            // are four: the second of each pair carries
                            // the vertical line, the bottom pair the
                            // horizontal one.
                            dims.copies === 4
                                ? copy % 2 === 1
                                    ? "border-l border-dashed border-brand-ink/30"
                                    : ""
                                : copy > 0
                                    ? "border-l border-dashed border-brand-ink/30"
                                    : "",
                            dims.copies === 4 && copy >= 2
                                ? "border-t border-dashed border-brand-ink/30"
                                : "",
                        ]
                            .filter(Boolean)
                            .join(" ") || undefined}
                    >
                    <QrPoster
                        width={dims.width}
                        height={dims.height}
                        fontSize={16 * dims.scale}
                        wifiMarkup={wifiSvg}
                        wifiName={wifi?.ssid ?? null}
                        businessName={business?.name ?? ""}
                        place={place}
                        logoUrl={business?.logo_url}
                        offer={
                            offer ??
                            (stampCard
                                ? {
                                    discount: `Get ${stampCard.reward.charAt(0).toLowerCase() + stampCard.reward.slice(1)}`,
                                    description: stampCard.terms,
                                }
                                : null)
                        }
                        eyebrowFallback={stampCard ? `Collect ${stampCard.stamps_required} stamps` : null}
                        promises={promises}
                        card={
                            stampCard
                                ? {
                                    stampsRequired: stampCard.stamps_required,
                                    reward: stampCard.reward,
                                    terms: stampCard.terms,
                                    colour: stampCard.card_colour,
                                    header: stampCard.card_header,
                                    accent: stampCard.card_accent,
                                    stampIcon: stampCard.stamp_icon,
                                }
                                : null
                        }
                        caption={
                            stampCard
                                ? "Join free on Promotello and collect a stamp every time you visit."
                                : null
                        }
                        qrMarkup={svg}
                        link={link}
                        colour={qr.poster_colour}
                        headerColour={qr.poster_header}
                        accentColour={qr.poster_accent}
                        layout={qr.poster_layout}
                        eyebrow={qr.poster_eyebrow}
                        headline={qr.poster_headline}
                        detail={qr.poster_description}
                        className="shadow-2xl print:shadow-none"
                    />
                    </div>
                ))}
                </div>
            </div>
        </>
    );
}

export default function PosterPage(props: PageProps) {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#E9E4DD]" />}>
            <Poster {...props} />
        </Suspense>
    );
}

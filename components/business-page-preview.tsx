import { FiGift } from "react-icons/fi";

import { BrowserFrame } from "@/components/product-visuals";
import { PlacePageHeader } from "@/components/place-page-header";
import { storedImage } from "@/lib/images";

export type PagePreview = {
    name: string;
    category?: string | null;
    area?: string | null;
    city?: string | null;
    // "Open till 5" and "14 Gloucester Road", the two rows mockup 192
    // draws under the dashed boxes as each is answered.
    hours?: string | null;
    street?: string | null;
    description?: string | null;
    // Their one line, above the description.
    tagline?: string | null;
    logoUrl?: string | null;
    coverImageUrl?: string | null;
    // The offer on the card at the bottom: a real one, or the one we
    // suggested when we built the page.
    offer?: string | null;
};

function Initials({ name }: { name: string }) {
    const letters = name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0)).join("").toUpperCase();

    return (
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[#E8E2D3] text-xl font-semibold text-brand-ink">
            {letters}
        </span>
    );
}

// Their page, small enough to sit beside something else. It is on the
// preview we email them and in the setup flow afterwards, deliberately:
// the thing they were shown is the thing they are filling in, and they
// can watch it fill.
//
// Blank where something is missing rather than hiding it, so an empty
// strip where a cover photo goes reads as a thing to do.
export function BusinessPagePreview({
    page,
    className = "",
    // Show the Follow button that a real page has under its
    // description, rather than an offer block that no page has there.
    follow = false,
    // How many offers the page is showing. On a preview that is the one
    // sample offer; the real page counts its live ones.
    offers,
}: {
    page: PagePreview;
    className?: string;
    follow?: boolean;
    offers?: number;
}) {
    const where = [page.area, page.city]
        .filter((part, index, parts) => part && parts.indexOf(part) === index)
        .join(", ");

    const cover = storedImage(page.coverImageUrl);
    const logo = storedImage(page.logoUrl);

    return (
        <BrowserFrame url="promotello.com/businesses/…" label={`${page.name}'s page on Promotello`} className={className}>
            <div className="bg-brand-paper p-5 text-brand-ink">
                {/* The same header the real page draws (mockups 142
                    to 144), so what they are shown while filling the
                    page in is what the page does. No cover: the page
                    has not had one since the photos became the photos. */}
                <PlacePageHeader
                    name={page.name}
                    logoUrl={page.logoUrl ?? null}
                    accent="#C8F53C"
                    statusLine={[page.category, where].filter(Boolean).join(" · ") || null}
                    tagline={page.tagline || null}
                    description={page.description || null}
                    size="preview"
                />

                {/* What is actually under the description on a real
                    page. The offer block that used to sit here was
                    invented — on the live page offers are a section of
                    their own further down, and this is where Follow is. */}
                {follow ? (
                    <>
                        {/* "Current offers" is what the real page calls
                            the section this points at. */}
                        {offers !== undefined && offers > 0 && (
                            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-brand-ink/10 bg-white p-2.5">
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                                    <FiGift aria-hidden="true" className="size-3.5 text-brand-accent-text" />
                                    {offers} current offer{offers === 1 ? "" : "s"}
                                </span>

                                <span className="rounded-lg bg-brand-accent px-2.5 py-1 text-[11px] font-semibold text-brand-on-accent">
                                    View offers
                                </span>
                            </div>
                        )}
                    </>
                ) : (
                    page.offer && (
                        <div className="mt-4 rounded-xl border border-brand-ink/10 bg-white p-3">
                            <span className="inline-flex rounded-full bg-brand-accent px-2.5 py-0.5 text-xs font-semibold text-brand-on-accent">
                                Offer
                            </span>
                            <p className="mt-1.5 text-sm font-semibold">{page.offer}</p>
                            <div className="mt-2 rounded-lg bg-brand-accent py-1.5 text-center text-xs font-semibold text-brand-on-accent">
                                Claim offer
                            </div>
                        </div>
                    )
                )}
            </div>
        </BrowserFrame>
    );
}

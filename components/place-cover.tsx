import Image from "next/image";

import { ShopLogo } from "@/components/shop-logo";
import { photoSrc } from "@/lib/business-photos";

// The wide photo across the top of a place's page (mockups 212 and
// 213), with the logo hanging over its bottom-left corner.
//
// The cover is the place's first photo -- one picture to think about
// rather than two (20270415090000) -- and cover_position says which
// band of it to keep, because the strip is far wider than anything
// anybody uploads.
//
// Shown as it is: no filter, no gradient, nothing written over it. It
// is their photo of their place.

export type PlaceCover = {
    storage_path: string;
    caption: string | null;
    // 0 is the top of the photo, 100 the bottom, 50 the middle. A
    // photo saved before the column existed has none, and the middle
    // is where it was already being cropped.
    cover_position?: number | null;
};

export function PlaceCoverPhoto({
    cover,
    name,
    logoUrl,
    accent,
}: {
    cover: PlaceCover;
    name: string;
    logoUrl: string | null;
    accent: string;
}) {
    const src = photoSrc(cover.storage_path);

    // Nothing to draw. The name row has already been told there is a
    // cover and has dropped its logo, so this cannot quietly return
    // null -- place-page.tsx decides once, by asking the same
    // question, and only passes a cover it can draw.
    if (!src) return null;

    return (
        // The height is the wrapper's, so the page does not jump while
        // the photo loads; the padding under it is the room the logo
        // hangs into. Edge to edge on a phone, which means breaking
        // back out of the page's own 20px gutter.
        // 213 leaves 28px above the photo; 212 runs it straight up
        // under the header, which is what a phone wants.
        <div className="relative -mx-5 pb-9 lg:mx-auto lg:mt-7 lg:w-full lg:max-w-[1040px] lg:pb-12">
            <Image
                src={src}
                alt={cover.caption ?? name}
                width={1040}
                height={320}
                priority
                sizes="(min-width: 1024px) 1040px, 100vw"
                // 320 tall in the 1040 column (213), said as the shape it
                // is rather than as a number: 13/4 is 320 at 1040, and
                // it is still 320 there. It also means the page
                // editor's preview, which renders these desktop
                // styles inside a 548 column, gets a cover in
                // proportion instead of a 320 slab.
                className="block h-[190px] w-full object-cover lg:aspect-[13/4] lg:h-auto lg:rounded-[22px]"
                style={{ objectPosition: `50% ${cover.cover_position ?? 50}%` }}
            />

            {/* Over the photo's bottom-left edge, so the page still
                opens with whose it is. A circle here rather than the
                rounded square the name row uses, which is what 212
                and 213 draw against a photo; ShopLogo brings its own
                4px cream ring. The size is a class, not the prop,
                because it changes with the width. */}
            <div className="absolute bottom-0 left-5 lg:left-7">
                <ShopLogo
                    name={name}
                    logoUrl={logoUrl}
                    accent={accent}
                    className="!size-[72px] !rounded-[50%] lg:!size-[96px]"
                />
            </div>
        </div>
    );
}

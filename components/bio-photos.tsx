import Image from "next/image";

import { photoSrc } from "@/lib/business-photos";

// The room, the counter, what they make.
//
// A strip rather than a grid: this page is a column of rows on a phone,
// and a gallery that takes three screens of scrolling pushes the one
// thing somebody came for off the bottom. Six at most, and they swipe.

export function BioPhotos({
    photos,
    businessName,
}: {
    photos: { id: string; storage_path: string; caption: string | null }[];
    businessName: string;
}) {
    const shown = photos
        .map((photo) => ({ ...photo, src: photoSrc(photo.storage_path) }))
        .filter((photo) => photo.src);

    if (shown.length === 0) return null;

    return (
        <ul
            aria-label={`Photos of ${businessName}`}
            // Mockup 142: three across, square, 14px corners. It was
            // a sideways scroller, which hides whatever is off the
            // right-hand edge.
            className="m-0 grid list-none grid-cols-3 gap-2 p-0"
        >
            {shown.map((photo) => (
                <li key={photo.id} className="m-0">
                    <Image
                        src={photo.src!}
                        alt={photo.caption ?? ""}
                        width={320}
                        height={240}
                        className="aspect-square h-auto w-full rounded-[14px] object-cover"
                    />
                </li>
            ))}
        </ul>
    );
}

import { storedImage } from "@/lib/images";

// Photos of the place, on a business page.
//
// The numbers here must match public.photo_plan_limit() in
// 20270222090000. The form reads them so the Add button can be
// disabled before anybody tries, and the database enforces them,
// because a limit that only exists in a React component is a limit
// anybody can step round with a fetch.
export const FREE_PHOTO_LIMIT = 6;
export const PRO_PHOTO_LIMIT = 25;

export function photoLimit(hasPro: boolean) {
    return hasPro ? PRO_PHOTO_LIMIT : FREE_PHOTO_LIMIT;
}

// What the database raises when the limit is reached, so the page can
// say the same thing rather than showing a Postgres error.
export const PHOTO_LIMIT_CODE = "P0004";

export type BusinessPhoto = {
    id: string;
    storage_path: string;
    caption: string | null;
    sort_order: number;
    plan_paused_at?: string | null;
};

// The words under a photo for somebody who cannot see it.
//
// A caption when there is one. Otherwise the business and the position,
// because "image" repeated nine times tells a screen reader nothing,
// and the position at least matches what a sighted person is being
// told by the grid.
export function photoAlt(photo: Pick<BusinessPhoto, "caption">, businessName: string, index: number) {
    const caption = photo.caption?.trim();

    return caption || `${businessName}, photo ${index + 1}`;
}

// Where a photo moved to, as the rows to write.
//
// Returned rather than applied, so the page can show the new order
// immediately and the write can be checked against exactly what was
// shown. Every position is renumbered from zero: gaps and ties are how
// a list ends up in a different order on the next load than the one
// somebody just dragged it into.
export function reordered(photos: BusinessPhoto[], from: number, to: number) {
    if (from === to || from < 0 || to < 0 || from >= photos.length || to >= photos.length) {
        return photos.map((photo, at) => ({ ...photo, sort_order: at }));
    }

    const moved = [...photos];
    const [lifted] = moved.splice(from, 1);

    moved.splice(to, 0, lifted);

    return moved.map((photo, at) => ({ ...photo, sort_order: at }));
}

// The public url for a stored path. One place, so the bucket is named
// once.
export const PHOTO_BUCKET = "business-logos";

export function photoUrl(supabaseUrl: string, path: string) {
    return `${supabaseUrl}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

// The src for a photo, from the bare path the column holds, checked
// against the Supabase origin on the way out.
//
// A photo is stored as a path and a logo as a whole url, which is a
// difference nothing announces: the place's page passed the path
// straight to storedImage(), which takes urls, so it answered null and
// the photo strip drew an empty heading. Nobody saw it because no
// seeded business had photos. One function now, so the two cannot be
// confused again.
export function photoSrc(path: string | null | undefined) {
    if (!path) return null;

    return storedImage(photoUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", path));
}

// The one picture that stands for a business where a picture is
// needed and there is no room to show its photos: a link preview, a
// share image, a listing card, an email.
//
// Not the page. The page opens with the logo and the name on cream
// (mockups 142 to 144) and shows photos only in the photos section,
// in the order the business put them in. Nothing a business reads
// calls this a cover, because there is no longer such a thing.
//
// Its first photo by sort order, or the image we draw in their own
// colour when they have none. businesses.cover_image_url holds that
// drawn image and nothing else now: 20270415090000 turned every
// uploaded one into a first photo.
//
// A paused photo is not used. A plan change put it away, so it is not
// on the page at all, and a preview nobody can open is worse than the
// drawn one.
export function previewImageFor(
    photos: Pick<BusinessPhoto, "storage_path" | "sort_order" | "plan_paused_at">[] | null | undefined,
    business: { cover_image_url?: string | null } | null | undefined,
    supabaseUrl: string,
) {
    const first = (photos ?? [])
        .filter((photo) => !photo.plan_paused_at)
        .sort((a, b) => a.sort_order - b.sort_order)[0];

    if (first) {
        return photoUrl(supabaseUrl, first.storage_path);
    }

    // Nothing of theirs, so the one we drew -- which is what
    // cover_image_url is for now.
    return business?.cover_image_url ?? null;
}

"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    IMAGE_ACCEPT,
    MIN_COVER_WIDTH,
    coverTooNarrow,
    imageFileError,
    uploadBusinessImage,
} from "@/lib/business-images";
import { photoSrc } from "@/lib/business-photos";
import { createClient } from "@/utils/supabase/client";

// The "Cover photo" section of the Your page editor (mockups 59 and
// 149): the wide photo across the top of their page, or the dashed box
// offering one.
//
// The cover is their first photo, so this writes to business_photos
// like the Photos screen does -- there is no second upload path and no
// second bucket. What is new here is "Move it", which saves which band
// of the photo shows in a strip far wider than anything anybody
// uploads.

// The three buttons under the preview are the second choice on an
// ink panel, which is what onInk is for -- 59 draws them as outlined
// cream pills and the variant is that pill. The rest of this editor
// already uses it for Copy and Open it.

export type CoverPhoto = {
    id: string;
    storage_path: string;
    caption: string | null;
    cover_position: number | null;
};

export function CoverPhotoPanel({
    businessId,
    cover,
}: {
    businessId: string;
    cover: CoverPhoto | null;
}) {
    const router = useRouter();
    const file = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);
    // The slider's value while they are moving it, so the preview
    // follows the drag rather than the save.
    const [moving, setMoving] = useState<number | null>(null);
    const [, startSaving] = useTransition();

    // photoSrc(), not storedImage(): storage_path is a bare path and
    // storedImage() wants a URL, so this panel said "No cover photo
    // yet" about a photo the page was drawing.
    const src = cover ? photoSrc(cover.storage_path) : null;
    const position = moving ?? cover?.cover_position ?? 50;

    async function choose(chosen: File) {
        setProblem(null);

        const wrongFile = imageFileError(chosen);

        if (wrongFile) {
            setProblem(wrongFile);
            return;
        }

        setBusy(true);

        const tooNarrow = await coverTooNarrow(chosen);

        if (tooNarrow) {
            setProblem(tooNarrow);
            setBusy(false);
            return;
        }

        const supabase = createClient();
        const upload = await uploadBusinessImage(supabase, businessId, "photo", chosen);

        if ("error" in upload) {
            setProblem(upload.error ?? "That photo couldn't be uploaded.");
            setBusy(false);
            return;
        }

        // Changing the cover replaces the photo that was the cover;
        // adding one when there is none puts it first, which is what
        // makes it the cover at all.
        const { error } = cover
            ? await supabase
                  .from("business_photos")
                  .update({ storage_path: upload.path, cover_position: 50 })
                  .eq("id", cover.id)
            : await supabase
                  .from("business_photos")
                  .insert({ business_id: businessId, storage_path: upload.path, sort_order: -1 });

        if (error) {
            setProblem(error.message || "That photo couldn't be saved.");
            await supabase.storage.from("business-logos").remove([upload.path]);
            setBusy(false);
            return;
        }

        setMoving(null);
        setBusy(false);
        startSaving(() => router.refresh());
    }

    async function savePosition(next: number) {
        if (!cover) return;

        setBusy(true);

        const supabase = createClient();
        const { error } = await supabase
            .from("business_photos")
            .update({ cover_position: next })
            .eq("id", cover.id);

        setProblem(error ? "That couldn't be saved. Try again." : null);
        setBusy(false);

        if (!error) startSaving(() => router.refresh());
    }

    async function remove() {
        if (!cover) return;

        setBusy(true);
        setProblem(null);

        const supabase = createClient();
        const { error } = await supabase.from("business_photos").delete().eq("id", cover.id);

        if (error) {
            setProblem("That photo couldn't be removed.");
            setBusy(false);
            return;
        }

        await supabase.storage.from("business-logos").remove([cover.storage_path]);
        setMoving(null);
        setBusy(false);
        startSaving(() => router.refresh());
    }

    return (
        <section className="flex flex-col gap-4 rounded-[24px] bg-[#24221F] p-6">
            <div className="flex items-center gap-2.5">
                <h2 className="font-heading text-[22px] font-extrabold tracking-[-0.4px] text-[#F4F0E6]">
                    Cover photo
                </h2>
                <span className="text-[13px] font-semibold text-[#A8A39A]">Optional</span>
            </div>

            <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                A wide photo across the top of your page. Your place, your counter, your people.
            </p>

            {problem && (
                <Alert kind="error">
                    <AlertDescription>{problem}</AlertDescription>
                </Alert>
            )}

            <input
                ref={file}
                type="file"
                accept={IMAGE_ACCEPT}
                className="sr-only"
                onChange={(event) => {
                    const chosen = event.target.files?.[0];

                    event.target.value = "";

                    if (chosen) void choose(chosen);
                }}
            />

            {src && cover ? (
                <>
                    <Image
                        src={src}
                        alt={cover.caption ?? "Your cover photo"}
                        width={1040}
                        height={320}
                        className="block w-full max-w-[560px] rounded-[16px] object-cover"
                        style={{ aspectRatio: "1040 / 320", objectPosition: `50% ${position}%` }}
                    />

                    {/* Which part shows. A slider rather than a crop:
                        the photo is kept whole and the page decides
                        what to show of it, so the same photo can be
                        moved again later without being re-uploaded. */}
                    {moving !== null && (
                        <label className="flex max-w-[560px] flex-col gap-2 text-[13px] text-[#A8A39A]">
                            Drag to pick the part that shows.
                            <input
                                type="range"
                                min={0}
                                max={100}
                                step={1}
                                value={position}
                                aria-label="Which part of the photo shows"
                                className="h-[44px] w-full accent-[#C8F53C]"
                                onChange={(event) => setMoving(Number(event.target.value))}
                            />
                        </label>
                    )}

                    <div className="flex flex-wrap gap-2.5">
                        {moving === null ? (
                            <>
                                <Button type="button" variant="onInk" size="sm" disabled={busy} onClick={() => file.current?.click()}>
                                    Change photo
                                </Button>

                                <Button type="button" variant="onInk" size="sm" disabled={busy} onClick={() => setMoving(cover.cover_position ?? 50)}>
                                    Move it
                                </Button>

                                <Button type="button" variant="onInk" size="sm" disabled={busy} onClick={remove}>
                                    Remove
                                </Button>
                            </>
                        ) : (
                            <>
                                <Button type="button" variant="onInk" size="sm" disabled={busy} onClick={async () => {
                                        await savePosition(position);
                                        setMoving(null);
                                    }}>
                                    Save
                                </Button>

                                <Button type="button" variant="onInk" size="sm" disabled={busy} onClick={() => setMoving(null)}>
                                    Cancel
                                </Button>
                            </>
                        )}
                    </div>

                    <p className="text-[13px] leading-[1.5] text-[#A8A39A]">
                        We show it as it is, with no filter. It&apos;s cropped to a wide strip, so
                        &quot;Move it&quot; picks the part that shows. Remove takes the photo off
                        your page altogether.
                    </p>
                </>
            ) : (
                <div className="flex flex-col items-start gap-3 rounded-[16px] border-2 border-dashed border-[#6B665D] px-[18px] py-[22px]">
                    <span className="font-heading text-[18px] font-extrabold tracking-[-0.3px] text-[#F4F0E6]">
                        No cover photo yet
                    </span>

                    <p className="text-[14.5px] leading-[1.45] text-[#D9D4C8]">
                        Your page works without one. With one, it looks like yours.
                    </p>

                    <Button
                        type="button"
                        variant="paper"
                        disabled={busy}
                        onClick={() => file.current?.click()}
                    >
                        {busy ? "Adding…" : "Add a photo"}
                    </Button>

                    <p className="text-[13px] leading-[1.5] text-[#A8A39A]">
                        JPG or PNG, at least {MIN_COVER_WIDTH}px wide. We show it as it is, with no
                        filter.
                    </p>
                </div>
            )}
        </section>
    );
}

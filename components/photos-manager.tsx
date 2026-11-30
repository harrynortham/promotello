"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FiChevronLeft, FiMove } from "react-icons/fi";

import { ImagePicker } from "@/components/image-picker";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { imageRules, uploadBusinessImage } from "@/lib/business-images";
import {
    PHOTO_LIMIT_CODE,
    PRO_PHOTO_LIMIT,
    photoAlt,
    reordered,
    type BusinessPhoto,
} from "@/lib/business-photos";
import { createClient } from "@/utils/supabase/client";

// The photos on a business's page (docs/restyle/mockups/71).
//
// The first one is the cover. There is no separate cover to set any
// more and no second screen to set it on, so this page decides what
// goes across the top of their page, and says so.
//
// Nothing here has a Save button. Uploading, reordering and removing
// each happen the moment they are done, which is why the mockup's
// "Save changes" is not built.
//
// Captions are gone from the screen. The column is still there and
// still read by photoAlt(), which falls back to the business name and
// the position -- nobody wrote captions, and a text field under every
// tile made a grid of pictures look like a form.

function Panel({
    title,
    trailing,
    children,
}: {
    title: string;
    trailing?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <section className="flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="font-heading text-[22px] font-extrabold tracking-normal">{title}</h2>
                {trailing}
            </div>

            {children}
        </section>
    );
}

// The two cards down the side, which are a heading and some words.
function SidePanel({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="flex flex-col gap-3.5 rounded-[24px] bg-[#24221F] p-6 text-brand-paper">
            <h2 className="font-heading text-[24px] font-extrabold leading-[1.02] tracking-[-0.5px]">
                {title}
            </h2>

            {children}
        </section>
    );
}

export function PhotosManager({
    businessId,
    businessName,
    photos: saved,
    limit,
    hasPro,
    pagePath,
}: {
    businessId: string;
    businessName: string;
    photos: BusinessPhoto[];
    limit: number;
    hasPro: boolean;
    // Their public page, for "View my page". Null until they have a
    // handle, in which case there is nothing to open.
    pagePath: string | null;
}) {
    const router = useRouter();

    // Held here as well as on the server so a drag lands instantly and
    // the write follows. The server's copy is what survives a reload.
    const [photos, setPhotos] = useState(saved);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState("");
    const [dragging, setDragging] = useState<number | null>(null);
    const [confirming, setConfirming] = useState<BusinessPhoto | null>(null);
    const [uploads, setUploads] = useState(0);
    // Picking a new cover: the button under the grid turns every other
    // photo into one, rather than putting an action on every tile for
    // the one time anybody does this.
    const [choosing, setChoosing] = useState(false);

    const shown = photos.filter((photo) => !photo.plan_paused_at);
    const paused = photos.filter((photo) => photo.plan_paused_at);
    const full = shown.length >= limit;

    async function add(file: File) {
        setBusy(true);
        setProblem("");

        const supabase = createClient();
        const upload = await uploadBusinessImage(supabase, businessId, "photo", file);

        if ("error" in upload) {
            setProblem(upload.error ?? "That photo couldn't be uploaded.");
            setBusy(false);
            return;
        }

        const { data, error } = await supabase
            .from("business_photos")
            .insert({
                business_id: businessId,
                storage_path: upload.path,
                // Onto the end, where they can then move it.
                sort_order: photos.length,
            })
            .select("id, storage_path, caption, sort_order, plan_paused_at")
            .single();

        if (error) {
            // The database is what holds the line, so this is the real
            // message rather than a guess made before trying.
            setProblem(
                error.code === PHOTO_LIMIT_CODE ? error.message : "That photo couldn't be saved.",
            );
            // The file is already in storage and nothing points at it,
            // so take it back out rather than leave it there.
            await supabase.storage.from("business-logos").remove([upload.path]);
            setBusy(false);
            return;
        }

        setPhotos((current) => [...current, data as BusinessPhoto]);
        setUploads((count) => count + 1);
        setBusy(false);
        router.refresh();
    }

    async function move(from: number, to: number) {
        if (to < 0 || to >= photos.length) return;

        const next = reordered(photos, from, to);

        setPhotos(next);
        setBusy(true);

        const supabase = createClient();

        // One row at a time rather than an upsert of all of them: an
        // upsert needs every column of every row, and getting one
        // wrong would rewrite something else while reordering.
        await Promise.all(
            next.map((photo) =>
                supabase
                    .from("business_photos")
                    .update({ sort_order: photo.sort_order })
                    .eq("id", photo.id),
            ),
        );

        setBusy(false);
        router.refresh();
    }

    async function remove(photo: BusinessPhoto) {
        setBusy(true);
        setProblem("");

        const supabase = createClient();
        const { error } = await supabase.from("business_photos").delete().eq("id", photo.id);

        if (error) {
            setProblem("That photo couldn't be removed.");
            setBusy(false);
            return;
        }

        // The row and the file. A row deleted without its file is how a
        // bucket fills with things nothing points at -- and the first
        // version of this did exactly that, because the bucket had no
        // delete policy and storage refuses without raising anything.
        // Hence reading the error rather than assuming.
        const { error: fileError } = await supabase.storage
            .from("business-logos")
            .remove([photo.storage_path]);

        if (fileError) {
            setProblem("The photo is off your page, but its file could not be removed.");
        }

        setPhotos((current) => current.filter((other) => other.id !== photo.id));
        setBusy(false);
        router.refresh();
    }

    // Which photo is the cover: the first one the plan is still
    // showing. Same rule as coverFor() on the server, because a page
    // that marks a different photo from the one on their page is worse
    // than not marking one at all.
    const coverId = shown[0]?.id ?? null;

    // Removing the cover hands the badge to whatever is behind it, and
    // the confirmation says so rather than letting them find out.
    const removingCover = confirming !== null && confirming.id === coverId;
    const nextCover = shown.find((photo) => photo.id !== coverId) ?? null;

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                    <Link
                        href={`/business/${businessId}/bio`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-[#A8A39A] hover:text-brand-paper"
                    >
                        <FiChevronLeft aria-hidden="true" size={16} />
                        My page
                    </Link>

                    <h1 className="font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                        Photos
                    </h1>

                    <p className="text-[17px] text-[#D9D4C8]">
                        Show them the place before they walk in.
                    </p>
                </div>

                {pagePath && (
                    <div className="flex flex-wrap gap-2.5">
                        <Link
                            href={pagePath}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[52px] items-center rounded-full border-2 border-brand-paper px-[26px] font-heading text-[17px] font-extrabold hover:bg-brand-paper/10"
                        >
                            View my page
                        </Link>
                    </div>
                )}
            </header>

            <div className="flex flex-wrap items-start gap-6">
                <div className="flex min-w-0 flex-[3_1_440px] flex-col gap-4">
                    <Panel title="Add photos">
                        {/* The picker does the choosing, cropping and
                            uploading. The drop zone is its frame, so
                            there is one way in rather than two. */}
                        <div className="flex flex-col items-center gap-2.5 rounded-[22px] border-2 border-dashed border-[#A8A39A] px-6 py-9 text-center">
                            <span className="font-heading text-[24px] font-extrabold">
                                Drop photos here
                            </span>

                            <span className="text-[15px] text-[#D9D4C8]">
                                or pick them from your phone or computer. Phone photos are fine.
                            </span>

                            <ImagePicker
                                key={uploads}
                                id="add-photo"
                                label="Choose photos"
                                hint={imageRules()}
                                aspect={4 / 3}
                                maxSize={1400}
                                quality={0.82}
                                convertToJpeg
                                modal
                                bare
                                disabled={busy || full}
                                onChange={(file) => {
                                    if (file) void add(file);
                                }}
                            />
                        </div>

                        {/* The types and the size, from the code that
                            enforces them. */}
                        <span className="text-[13px] text-[#A8A39A]">{imageRules()}</span>

                        {full && (
                            <p className="rounded-[14px] bg-brand-ink px-4 py-3 text-[14px] leading-6 text-[#D9D4C8]">
                                {hasPro
                                    ? `That is all ${limit}. Remove one to add another.`
                                    : `That is all ${limit} on Free. Remove one to add another, or `}

                                {!hasPro && (
                                    <Link
                                        href={`/business/${businessId}/billing`}
                                        className="font-semibold text-brand-accent underline underline-offset-2"
                                    >
                                        go Pro for {PRO_PHOTO_LIMIT}
                                    </Link>
                                )}
                                {!hasPro && "."}
                            </p>
                        )}

                        {problem && (
                            <p
                                role="alert"
                                className="rounded-[14px] bg-[#4A1F1A] px-4 py-3 text-[14px] leading-6 text-[#FFD9D2]"
                            >
                                {problem}
                            </p>
                        )}
                    </Panel>

                    <Panel
                        title="On your page"
                        trailing={
                            <span className="text-[15px] text-[#A8A39A]">
                                {shown.length} of {limit}
                            </span>
                        }
                    >
                        <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                            Drag to change the order. The first one with the Cover badge goes
                            across the top of your page.
                        </p>

                        {photos.length > 0 ? (
                            <ul // The mockup's floor is 130px, which at 375 leaves
                                // 267px for the grid and so puts one tile on a
                                // row: two would need 127.5px each. 120 below
                                // sm gives the two across a phone wants, and
                                // sm and up is the mockup's own number.
                                className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3 p-0 sm:grid-cols-[repeat(auto-fill,minmax(130px,1fr))]">
                                {photos.map((photo, at) => {
                                    const isCover = photo.id === coverId;

                                    return (
                                        <li
                                            key={photo.id}
                                            draggable={!busy}
                                            onDragStart={() => setDragging(at)}
                                            onDragOver={(event) => event.preventDefault()}
                                            onDrop={() => {
                                                if (dragging !== null && dragging !== at) {
                                                    void move(dragging, at);
                                                }
                                                setDragging(null);
                                            }}
                                            onDragEnd={() => setDragging(null)}
                                            className={`relative box-border flex aspect-square cursor-grab items-center justify-center overflow-hidden rounded-[16px] bg-[#4A463F] active:cursor-grabbing ${
                                                isCover ? "border-[3px] border-brand-accent" : ""
                                            } ${dragging === at ? "opacity-60" : ""} ${
                                                photo.plan_paused_at ? "opacity-50" : ""
                                            }`}
                                        >
                                            <Image
                                                src={publicUrl(photo.storage_path)}
                                                alt={photoAlt(photo, businessName, at)}
                                                fill
                                                sizes="(min-width: 640px) 200px, 45vw"
                                                className="object-cover"
                                            />

                                            {isCover && (
                                                <span className="absolute left-2 top-2 z-10 rounded-full bg-brand-accent px-2 py-[3px] text-[11px] font-semibold uppercase tracking-[1px] text-brand-ink">
                                                    Cover
                                                </span>
                                            )}

                                            {photo.plan_paused_at && (
                                                <span className="absolute left-2 top-2 z-10 rounded-full bg-brand-ink px-2 py-[3px] text-[11px] font-semibold uppercase tracking-[1px] text-[#D9D4C8]">
                                                    Paused
                                                </span>
                                            )}

                                            {!choosing && (
                                            <button
                                                type="button"
                                                aria-label={`Remove ${photoAlt(photo, businessName, at)}`}
                                                disabled={busy}
                                                onClick={() => setConfirming(photo)}
                                                className="absolute right-0.5 top-0.5 z-10 flex size-11 cursor-pointer items-center justify-center"
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className="flex size-7 items-center justify-center rounded-full bg-brand-ink text-[16px] text-brand-paper"
                                                >
                                                    ×
                                                </span>
                                            </button>
                                            )}

                                            {/* A handle, so it is clear
                                                the tile is draggable.
                                                It is the picture that
                                                drags, not this. */}
                                            {!choosing && (
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute bottom-2 left-2 z-10 flex size-7 items-center justify-center rounded-full bg-brand-ink/80 text-brand-paper"
                                                >
                                                    <FiMove size={13} />
                                                </span>
                                            )}

                                            {/* While they are choosing a
                                                new cover, every photo
                                                that could be one is the
                                                button. */}
                                            {choosing && !isCover && !photo.plan_paused_at && (
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() => {
                                                        setChoosing(false);
                                                        void move(at, 0);
                                                    }}
                                                    className="absolute inset-0 z-20 flex cursor-pointer items-center justify-center bg-brand-ink/70 p-2 text-center font-heading text-[13px] font-extrabold text-brand-paper hover:bg-brand-ink/85"
                                                >
                                                    Make this the cover
                                                </button>
                                            )}

                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="text-[15px] leading-[1.5] text-[#A8A39A]">
                                Nothing yet. The first one you add becomes your cover.
                            </p>
                        )}

                        {shown.length > 1 && (
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setChoosing((on) => !on)}
                                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border-2 border-[#4A463F] px-4 text-[14px] font-semibold text-brand-paper hover:bg-brand-paper/10"
                                >
                                    {choosing ? "Cancel" : "Make another photo the cover"}
                                </button>

                                {choosing && (
                                    <span className="text-[14px] text-[#A8A39A]">
                                        Pick the one you want at the top of your page.
                                    </span>
                                )}
                            </div>
                        )}

                        {paused.length > 0 && (
                            <p className="rounded-[14px] bg-brand-ink px-4 py-3 text-[14px] leading-6 text-[#D9D4C8]">
                                {paused.length} {paused.length === 1 ? "photo is" : "photos are"}{" "}
                                still here but off your page while you are on Free. They come back
                                if you upgrade — nothing has been deleted.
                            </p>
                        )}
                    </Panel>
                </div>

                <aside className="flex min-w-0 flex-[2_1_320px] flex-col gap-4">
                    <SidePanel title="What works">
                        <ul className="m-0 list-none p-0">
                            {[
                                { title: "Your frontage", why: "So people recognise the door" },
                                {
                                    title: "The thing you're known for",
                                    why: "The bun, the haircut, the bouquet",
                                },
                                { title: "A face", why: "People come back for people" },
                            ].map((row) => (
                                <li
                                    key={row.title}
                                    className="flex min-h-[60px] flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-[#3A3731] py-2"
                                >
                                    <span className="flex min-w-0 flex-[1_1_180px] flex-col">
                                        <span className="text-[16px] font-semibold">{row.title}</span>
                                        <span className="text-[13px] text-[#A8A39A]">{row.why}</span>
                                    </span>
                                </li>
                            ))}

                            <li className="border-t border-[#3A3731]" />
                        </ul>
                    </SidePanel>

                    {/* Only with nothing to show. Once there is a photo
                        this is answering a question nobody has. */}
                    {photos.length === 0 && (
                        <SidePanel title="No photos yet?">
                            <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">
                                Your page still looks finished. We make a cover from your colour
                                until you add one.
                            </p>
                        </SidePanel>
                    )}
                </aside>
            </div>

            <Dialog open={confirming !== null} onOpenChange={(next) => !next && setConfirming(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Remove this photo?</DialogTitle>
                        <DialogDescription>
                            It comes off your page and the file is deleted. There is no undo — you
                            would have to upload it again.
                            {removingCover &&
                                (nextCover
                                    ? " This one is your cover, so the next photo takes its place at the top of your page."
                                    : " This one is your cover, so your page goes back to the colour cover we make for you.")}
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter>
                        <DialogClose
                            render={<Button type="button" variant="outline" disabled={busy} />}
                        >
                            Keep it
                        </DialogClose>

                        <Button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                                const going = confirming;
                                setConfirming(null);
                                if (going) void remove(going);
                            }}
                        >
                            {busy ? "Removing…" : "Remove it"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function publicUrl(path: string) {
    return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/business-logos/${path}`;
}

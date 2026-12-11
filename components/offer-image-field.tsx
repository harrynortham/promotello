"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { Area } from "react-easy-crop";

import { ImageCropper, cropImage } from "@/components/image-cropper";
import { AlertFieldError } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { IMAGE_ACCEPT, imageFileError } from "@/lib/business-images";

// Every offer carries a picture of its own. A listing is a wall of
// photographs, and a card without one is a flat tile beside them.
//
// Written before the editor was rebuilt from mockup 57, which dropped
// it -- so for months no business could put a photo on an offer, while
// every card was drawn around one and all 35 offers in the database had
// one. Reconnected, and no longer marked required: a photo nobody has
// to hand should not stop an offer going up, least of all the first
// one, which gets written on the last step of setup. The card has a
// gradient for the empty case and always did.
//
// Drawn from mockup 246, beside ImagePicker rather than as a fourth
// shape inside it. ImagePicker already carries three (surface, modal,
// bare) for six callers -- setup, the photos page, the cover photo,
// the category image and two admin screens -- and this shares almost
// no markup with any of them: one big dashed target, the photo at the
// size the card uses, drag and drop, and a redrawn dialog. What is
// shared is the work: the file check, the cropping surface, and
// cropImage itself.

const ASPECT = 16 / 10;
const MAX_SIZE = 1600;

// One word for it. imageFileError says "image" and is shared with the
// logo, the cover photo, the category image and admin, so the wording
// is turned over here rather than in everybody's copy.
function inPhotoWords(problem: string) {
    return problem
        .replace("Please choose a PNG, JPG or WebP image.", "That's not a photo we can use. Try a JPG, PNG or WebP.")
        .replace(/^The image must be/, "The photo must be");
}

// Subscribed rather than measured once in an effect: the server has
// no pointer to ask about, and a tablet with a keyboard folded on and
// off changes the answer while the form is open.
const DROPPABLE = "(hover: hover) and (pointer: fine)";

function useCanDrop() {
    const subscribe = useCallback((changed: () => void) => {
        const query = window.matchMedia(DROPPABLE);

        query.addEventListener("change", changed);

        return () => query.removeEventListener("change", changed);
    }, []);

    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(DROPPABLE).matches,
        // On the server nobody can drop anything, so the words are
        // not in the markup and do not flash away on a phone.
        () => false,
    );
}

export function OfferImageField({
    savedImageUrl = null,
    disabled = false,
    error,
    onChange,
    onRemove,
}: {
    // An image already on the offer, when one is being edited.
    savedImageUrl?: string | null;
    disabled?: boolean;
    error?: string;
    onChange: (file: File | null, previewUrl: string | null) => void;
    onRemove?: () => void;
}) {
    const id = "image";
    const titleId = useId();
    const file = useRef<HTMLInputElement>(null);
    const box = useRef<HTMLButtonElement>(null);
    const lineUp = useRef<HTMLButtonElement>(null);

    const [chosen, setChosen] = useState<File | null>(null);
    const [chosenUrl, setChosenUrl] = useState<string | null>(null);
    const [cropArea, setCropArea] = useState<Area | null>(null);
    const [zoom, setZoom] = useState(1);
    const [croppedUrl, setCroppedUrl] = useState<string | null>(null);
    const [fileError, setFileError] = useState("");
    const [liningUp, setLiningUp] = useState(false);
    const [removed, setRemoved] = useState(false);
    const [dragging, setDragging] = useState(false);

    // A photo dropped on the box is the same as one chosen from the
    // chooser, and only a pointer that can hover can drop one. A phone
    // is never offered it, and never shows the words.
    const canDrop = useCanDrop();

    useEffect(() => () => {
        if (chosenUrl) URL.revokeObjectURL(chosenUrl);
    }, [chosenUrl]);

    useEffect(() => () => {
        if (croppedUrl) URL.revokeObjectURL(croppedUrl);
    }, [croppedUrl]);

    // Back where they left, not at the top of a long form. This waits
    // for the render that closes the dialog, because the button it
    // hands the cursor to may not be on the page yet at the moment it
    // closes: choosing the first photo draws the chosen state for the
    // first time, and the dashed box it was pressed from is gone.
    // "Use this photo" used to leave the cursor on the body.
    const sendFocusBack = useRef(false);

    useEffect(() => {
        if (liningUp || !sendFocusBack.current) return;

        sendFocusBack.current = false;
        (box.current ?? lineUp.current)?.focus();
    }, [liningUp]);

    const photo = croppedUrl ?? (removed ? null : savedImageUrl);
    const problem = fileError || error;

    // What the dialog is showing: the photo they just picked, or the
    // one already on the offer when "Line it up" is pressed on it.
    const liningUpSrc = chosenUrl ?? (liningUp ? photo : null);
    const savedOne = !chosenUrl;

    function take(picked: File | null) {
        // Let the same photo be picked again after "Choose another".
        if (file.current) file.current.value = "";
        if (!picked) return;

        const wrong = imageFileError(picked);

        setFileError(wrong ? inPhotoWords(wrong) : "");
        if (wrong) return;

        setChosen(picked);
        setChosenUrl(URL.createObjectURL(picked));
        setCropArea(null);
        setZoom(1);
        setLiningUp(true);
        sendFocusBack.current = true;
    }

    function closeDialog() {
        setChosen(null);
        setChosenUrl(null);
        setCropArea(null);
        setLiningUp(false);
    }

    async function useThisPhoto() {
        const src = liningUpSrc;

        if (!src || !cropArea) return;

        try {
            const blob = await cropImage(src, cropArea, {
                type: "image/jpeg",
                maxSize: MAX_SIZE,
                // A photo already on the offer is served from storage,
                // which is another origin to the canvas.
                fromAnotherOrigin: savedOne,
            });
            const name = (chosen?.name ?? "photo").replace(/\.[^.]+$/, "") + ".jpg";
            const url = URL.createObjectURL(blob);

            setCroppedUrl(url);
            onChange(new File([blob], name, { type: blob.type }), url);
            setRemoved(false);
            setFileError("");
        } catch {
            setFileError("That photo couldn't be prepared. Please choose another.");
            return;
        }

        setChosen(null);
        setChosenUrl(null);
        setLiningUp(false);
    }

    function remove() {
        setCroppedUrl(null);
        setFileError("");
        setRemoved(true);
        onChange(null, null);
        onRemove?.();
    }

    // A photo already on the offer is lined up again from its own
    // address; one just picked, from the file in hand.
    function lineUpAgain() {
        setCropArea(null);
        setLiningUp(true);
        sendFocusBack.current = true;
    }

    return (
        <div className="flex flex-col gap-2">
            <span className="text-[14px] font-semibold text-[#F4F0E6]">
                A photo <span className="font-normal text-[#A8A39A]">(optional)</span>
            </span>

            {photo ? (
                <div className="flex flex-col gap-3 rounded-[18px] border-2 border-[#8C877D] bg-[#2E2B27] p-3">
                    <div className="flex items-center gap-3.5">
                        {/* A thumbnail, not the photo full width: the
                            offer card in the preview shows it at full
                            size now, so drawing it twice made the
                            field the biggest thing on the form
                            (246, changed 11 Dec 2026). */}
                        <span className="aspect-[16/10] w-[112px] flex-none overflow-hidden rounded-[12px] bg-[#24221F] sm:w-[144px]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={photo} alt="" className="block size-full object-cover" />
                        </span>

                        <span className="flex min-w-0 flex-col gap-[3px]">
                            <span className="text-[16px] font-semibold text-[#F4F0E6]">
                                Photo added
                            </span>

                            {/* Where it went. The two columns wrap when
                                there is less than 768px for them, so
                                the preview is beside the form or about
                                two screens below it -- and which one is
                                a container query on the row that wraps,
                                not a guess at a breakpoint. A phone and
                                a squeezed laptop both get the second
                                line. */}
                            <span className="text-[14px] leading-[1.4] text-[#A8A39A]">
                                <span className="@max-[768px]:hidden">
                                    It&apos;s on your offer card in the preview.
                                </span>
                                <span className="@min-[768px]:hidden">
                                    It&apos;s on your offer card, further down.
                                </span>
                            </span>
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button ref={lineUp} type="button" variant="onInk" size="sm" disabled={disabled} onClick={lineUpAgain}>
                            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" />
                            </svg>
                            Line it up
                        </Button>

                        <Button type="button" variant="onInk" size="sm" disabled={disabled} onClick={() => file.current?.click()}>
                            Change photo
                        </Button>

                        {/* A way out, which is what quietOnInk is for.
                            246 draws it as underlined text; the
                            variant is the same job in the dashboard's
                            own shape. */}
                        <Button type="button" variant="quietOnInk" size="sm" disabled={disabled} onClick={remove}>
                            Remove
                        </Button>
                    </div>
                </div>
            ) : (
                <>
                    <button
                        ref={box}
                        type="button"
                        disabled={disabled}
                        aria-describedby={`${id}-hint`}
                        {...(problem ? { "aria-invalid": true as const, "aria-describedby": `${id}-hint ${id}-error` } : null)}
                        onClick={() => file.current?.click()}
                        onDragOver={canDrop ? (event) => { event.preventDefault(); setDragging(true); } : undefined}
                        onDragLeave={canDrop ? () => setDragging(false) : undefined}
                        onDrop={canDrop ? (event) => {
                            event.preventDefault();
                            setDragging(false);
                            take(event.dataTransfer.files?.[0] ?? null);
                        } : undefined}
                        className={`flex w-full cursor-pointer flex-col items-center gap-2.5 rounded-[18px] border-2 border-dashed bg-[#2E2B27] px-5 py-[26px] text-center outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8F53C] disabled:cursor-not-allowed disabled:opacity-60 ${
                            dragging
                                ? "border-[#C8F53C]"
                                : problem
                                  ? "border-[#FF6B4A]"
                                  : "border-[#8C877D]"
                        }`}
                    >
                        <span className="flex size-[52px] items-center justify-center rounded-full bg-[#24221F]">
                            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F4F0E6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="5" width="18" height="14" rx="3" />
                                <circle cx="9" cy="10" r="1.5" />
                                <path d="M4 17l5-4.5 3.5 3 3-2.5L20 17" />
                            </svg>
                        </span>

                        <span className="font-heading text-[20px] font-extrabold tracking-[-0.3px] text-[#F4F0E6]">
                            {dragging ? "Drop it here" : "Add a photo"}
                        </span>

                        <span className="max-w-[320px] text-[15px] leading-[1.4] text-[#D9D4C8]">
                            {dragging
                                ? "Let go and we'll line it up next."
                                : "A card with a photo gets looked at."}
                        </span>

                        {!dragging && (
                            <span className="mt-0.5 flex flex-wrap items-center justify-center gap-3">
                                <span className="inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-full border-2 border-[#F4F0E6] px-[18px] text-[15px] font-semibold text-[#F4F0E6]">
                                    Choose a photo
                                </span>

                                {canDrop && <span className="text-[14px] text-[#A8A39A]">or drop one here</span>}
                            </span>
                        )}
                    </button>

                    <span id={`${id}-hint`} className="text-[13px] leading-[1.4] text-[#A8A39A]">
                        Landscape works best. JPG, PNG or WebP.
                    </span>
                </>
            )}

            <AlertFieldError id={`${id}-error`}>{problem || undefined}</AlertFieldError>

            <input
                ref={file}
                id={id}
                type="file"
                accept={IMAGE_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => take(event.target.files?.[0] ?? null)}
            />

            {liningUp && liningUpSrc && (
                <LineItUp
                    src={liningUpSrc}
                    titleId={titleId}
                    zoom={zoom}
                    ready={cropArea !== null}
                    onZoom={setZoom}
                    onCrop={setCropArea}
                    onUse={useThisPhoto}
                    onAnother={() => file.current?.click()}
                    onClose={closeDialog}
                />
            )}
        </div>
    );
}

// "Line it up" (246): a centred box on a computer, a sheet from the
// bottom on a phone. Its own dialog rather than the shared one --
// that one is a cream card with its own header, footer and widths,
// and this is drawn to the millimetre on ink.
function LineItUp({
    src,
    titleId,
    zoom,
    ready,
    onZoom,
    onCrop,
    onUse,
    onAnother,
    onClose,
}: {
    src: string;
    titleId: string;
    zoom: number;
    ready: boolean;
    onZoom: (zoom: number) => void;
    onCrop: (area: Area) => void;
    onUse: () => void;
    onAnother: () => void;
    onClose: () => void;
}) {
    const panel = useRef<HTMLDivElement>(null);

    // Escape closes it, and Tab cannot leave it: behind it is a long
    // form, and a cursor loose in that form while this is open is the
    // thing a dialog exists to prevent.
    useEffect(() => {
        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") {
                onClose();
                return;
            }

            if (event.key !== "Tab" || !panel.current) return;

            const reachable = panel.current.querySelectorAll<HTMLElement>(
                'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
            );

            if (!reachable.length) return;

            const first = reachable[0];
            const last = reachable[reachable.length - 1];

            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener("keydown", onKey);

        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    useEffect(() => {
        panel.current?.querySelector("button")?.focus();
    }, []);

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
            <div aria-hidden="true" className="absolute inset-0 bg-black/60" onClick={onClose} />

            <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="relative flex w-full max-w-[520px] flex-col gap-3.5 rounded-t-[26px] border-2 border-[#4A463F] bg-[#24221F] p-[18px] sm:rounded-[26px] sm:p-6"
            >
                {/* The handle a sheet is dragged by. A phone reads it
                    as "this came up from the bottom"; on a computer the
                    box is centred and does not need one. */}
                <span aria-hidden="true" className="h-[5px] w-11 self-center rounded-full bg-[#4A463F] sm:hidden" />

                <div className="flex items-start justify-between gap-3">
                    <span className="flex flex-col gap-1">
                        <span id={titleId} className="font-heading text-[24px] font-extrabold tracking-[-0.5px] text-[#F4F0E6]">
                            Line it up
                        </span>

                        <span className="text-[15px] leading-[1.4] text-[#D9D4C8]">
                            Drag the photo to move it. This is the part people will see.
                        </span>
                    </span>

                    <Button type="button" variant="chipOnInk" size="icon-sm" aria-label="Close" className="flex-none" onClick={onClose}>
                        <span aria-hidden="true" className="text-[20px]">×</span>
                    </Button>
                </div>

                <ImageCropper
                    bare
                    src={src}
                    aspect={ASPECT}
                    allowSpace={false}
                    zoom={zoom}
                    onZoomChange={onZoom}
                    onCropChange={onCrop}
                />

                <label className="flex items-center gap-3">
                    <span className="text-[14px] font-semibold text-[#F4F0E6]">Zoom</span>

                    {/* 246's track: how far they have zoomed in lime
                        behind the knob, the rest #4A463F. The browser
                        paints a range as one colour either side of the
                        thumb, so the fill is a gradient cut at the
                        value, and the knob is drawn by hand. */}
                    <input
                        type="range"
                        min={1}
                        max={3}
                        step={0.01}
                        value={zoom}
                        onChange={(event) => onZoom(Number(event.target.value))}
                        style={{
                            background: `linear-gradient(to right, #C8F53C 0 ${((zoom - 1) / 2) * 100}%, #4A463F ${((zoom - 1) / 2) * 100}% 100%)`,
                        }}
                        className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full outline-none [color-scheme:dark] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8F53C] [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#151412] [&::-moz-range-thumb]:bg-[#F4F0E6] [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#151412] [&::-webkit-slider-thumb]:bg-[#F4F0E6]"
                    />
                </label>

                {/* A phone stacks them, the answer on top and full
                    width; a computer puts them in a row at the right,
                    the answer last (246). Written in the phone's order
                    and reversed on the row, so the reading order and
                    the tab order stay the same on both. */}
                <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start sm:gap-2.5">
                    {/* The one thing the dialog is asking for. */}
                    <Button type="button" variant="primary" size="md" block className="sm:w-auto" disabled={!ready} onClick={onUse}>
                        Use this photo
                    </Button>

                    <Button type="button" variant="onInk" size="md" block className="sm:w-auto" onClick={onAnother}>
                        Choose another
                    </Button>
                </div>
            </div>
        </div>
    );
}

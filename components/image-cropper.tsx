"use client";

import { useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { FiMinus, FiPlus } from "react-icons/fi";

import { Button } from "@/components/ui/button";
import { encodingFor } from "@/lib/images";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.1;

// Drag to reposition and zoom (slider, buttons, scroll or pinch) an image
// before it's saved. With allowSpace, zooming out below 1 leaves space around
// a wide logo instead of cutting it off; without it (photos) the image always
// fills the frame. Pass the crop to cropImage() when saving.
export function ImageCropper({
    src,
    aspect = 1,
    round = false,
    allowSpace = true,
    onCropChange,
    // The offer's photo field (246) draws its own frame and its own
    // zoom slider, on a dark dialog. "bare" gives it the dragging
    // surface and nothing else: no zoom row, no hint, no rounded
    // cream box. Off by default, so the screens already using this
    // keep every part of it.
    bare = false,
    zoom: outerZoom,
    onZoomChange,
}: {
    src: string;
    aspect?: number;
    round?: boolean;
    allowSpace?: boolean;
    onCropChange: (area: Area) => void;
    bare?: boolean;
    // Lifted out only when bare, so the slider can live in the
    // dialog's own row rather than under the frame.
    zoom?: number;
    onZoomChange?: (zoom: number) => void;
}) {
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [ownZoom, setOwnZoom] = useState(1);
    const minZoom = allowSpace ? MIN_ZOOM : 1;
    const zoom = outerZoom ?? ownZoom;

    const changeZoom = (next: number) => {
        const held = Math.min(MAX_ZOOM, Math.max(minZoom, Number(next.toFixed(2))));

        if (onZoomChange) onZoomChange(held);
        else setOwnZoom(held);
    };

    if (bare) {
        return (
            <div className="relative w-full overflow-hidden rounded-[14px] bg-black" style={{ aspectRatio: String(aspect) }}>
                <Cropper
                    image={src}
                    crop={crop}
                    zoom={zoom}
                    minZoom={minZoom}
                    maxZoom={MAX_ZOOM}
                    zoomSpeed={0.2}
                    aspect={aspect}
                    cropShape={round ? "round" : "rect"}
                    restrictPosition={!allowSpace}
                    objectFit={allowSpace ? "contain" : "cover"}
                    onCropChange={setCrop}
                    onZoomChange={changeZoom}
                    onCropComplete={(_, pixels) => onCropChange(pixels)}
                />
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {/* A wide crop gets a wider frame, so it isn't a thin strip.
                Capped, and capped again against the window: left to fill a
                desktop column the square frame was 864px tall and pushed
                Save 450px below the fold. The cap is on the width, so the
                shape holds and a phone still gets the full width.

                Two points of vh came off each when the buttons grew to
                their mockup heights: Save finished 12px below an
                800px-tall laptop window, which is the one thing this
                cap exists to prevent. */}
            <div
                className={`relative mx-auto w-full overflow-hidden rounded-2xl bg-brand-ink ${aspect > 1 ? "aspect-[4/3] max-w-[min(30rem,46vh)]" : "aspect-square max-w-[min(22rem,34vh)]"}`}
            >
                <Cropper
                    image={src}
                    crop={crop}
                    zoom={zoom}
                    minZoom={minZoom}
                    maxZoom={MAX_ZOOM}
                    zoomSpeed={0.2}
                    aspect={aspect}
                    cropShape={round ? "round" : "rect"}
                    restrictPosition={!allowSpace}
                    objectFit={allowSpace ? "contain" : "cover"}
                    onCropChange={setCrop}
                    onZoomChange={changeZoom}
                    onCropComplete={(_, pixels) => onCropChange(pixels)}
                />
            </div>

            <div className="flex items-center gap-3">
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Zoom out"
                    onClick={() => changeZoom(zoom - ZOOM_STEP)}
                    disabled={zoom <= minZoom}
                >
                    <FiMinus aria-hidden="true" />
                </Button>

                <input
                    type="range"
                    aria-label="Zoom"
                    min={minZoom}
                    max={MAX_ZOOM}
                    step={0.01}
                    value={zoom}
                    onChange={(event) => changeZoom(Number(event.target.value))}
                    className="h-2 min-w-0 flex-1 cursor-pointer accent-brand-accent"
                />

                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Zoom in"
                    onClick={() => changeZoom(zoom + ZOOM_STEP)}
                    disabled={zoom >= MAX_ZOOM}
                >
                    <FiPlus aria-hidden="true" />
                </Button>
            </div>

            <p className="text-center text-xs text-brand-ink/65">
                {allowSpace
                    ? "Drag to reposition. Zoom in to trim the edges, or out to fit the whole image."
                    : "Drag to reposition, and zoom in to focus on the best part."}
            </p>
        </div>
    );
}

function loadImage(src: string, fromAnotherOrigin = false) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();

        // Asked for by CORS only when the caller says the file is
        // somewhere else -- a photo already saved to storage, which
        // "Line it up" re-crops. Without it the canvas is tainted and
        // toBlob throws; with it on a src that serves no CORS headers
        // the image would not load at all, so it stays opt-in.
        if (fromAnotherOrigin) image.crossOrigin = "anonymous";

        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("The image couldn't be read."));
        image.src = src;
    });
}

// Draws the cropped area onto a canvas, at most `maxSize` pixels wide. Areas
// outside the image stay transparent (white for JPEGs, which can't be).
// Whether anything in the canvas is see-through. The only question that
// decides PNG or JPEG, and the only honest way to answer it: a file's
// type says it *can* carry transparency, not that it does. Both of the
// WebP logos we had were fully opaque, and as PNG they came out four and
// eight times bigger than they needed to be.
function hasTransparency(context: CanvasRenderingContext2D, width: number, height: number) {
    const { data } = context.getImageData(0, 0, width, height);

    for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 255) return true;
    }

    return false;
}

export async function cropImage(
    src: string,
    area: Area,
    {
        type = "auto",
        maxSize = 1024,
        // 0.92 is right for a logo and a cover, where there is one of
        // each. A gallery is twenty-five of them, and the difference
        // between 0.92 and 0.82 on a photograph is hard to see and
        // roughly half the bytes.
        quality = 0.92,
        fromAnotherOrigin = false,
    }: { type?: string; maxSize?: number; quality?: number; fromAnotherOrigin?: boolean } = {},
) {
    const image = await loadImage(src, fromAnotherOrigin);
    const scale = Math.min(1, maxSize / Math.max(area.width, area.height));

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(area.width * scale);
    canvas.height = Math.round(area.height * scale);

    const context = canvas.getContext("2d");
    if (!context) throw new Error("The image couldn't be cropped.");

    if (type === "image/jpeg") {
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, canvas.width, canvas.height);
    }

    context.imageSmoothingQuality = "high";
    context.drawImage(
        image,
        area.x, area.y, area.width, area.height,
        0, 0, canvas.width, canvas.height,
    );

    // "auto" is a logo: PNG where it needs transparency, JPEG where it
    // doesn't. Never WebP, whatever was chosen — Outlook on Windows
    // renders mail through Word, which has never supported it, so a
    // .webp logo arrives in an email as a red cross and lib/email.ts
    // refuses to send one (docs/LAUNCH-FUNNEL.md).
    const encodeAs = encodingFor(
        type,
        type === "auto" && hasTransparency(context, canvas.width, canvas.height),
    );

    // Chosen after the fact, so the white behind a flattened logo has to
    // go in now rather than before the draw.
    if (encodeAs === "image/jpeg" && type === "auto") {
        context.globalCompositeOperation = "destination-over";
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.globalCompositeOperation = "source-over";
    }

    return new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("The image couldn't be cropped."))),
            encodeAs,
            quality,
        );
    });
}

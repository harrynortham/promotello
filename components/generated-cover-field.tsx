"use client";

import { useEffect, useRef, useState } from "react";
import { AlertFieldError } from "@/components/ui/alert";

import { Button } from "@/components/ui/button";
import { DEFAULT_ICON } from "@/lib/cover-icon-default";
import { CoverColourPicker } from "@/components/cover-colour-picker";
import { CoverIconPicker } from "@/components/cover-icon-picker";

// A cover built from the business's own colours rather than a photo.
//
// Most of these businesses have no photo worth using and no time to
// send one, and a preview page with a grey box at the top of it is a
// worse advert than one with their name on their own colour. So: press
// it, look at it, press it again until it is right.
//
// The preview is the real thing at full size, not an approximation of
// it — the same route draws what gets saved, so what is on screen is
// what the business will see.
export function GeneratedCoverField({
    name,
    categoryId,
    logo,
    disabled,
    onChange,
}: {
    name: string;
    categoryId: string;
    logo: File | null;
    disabled?: boolean;
    // The cover as a file, ready to upload the same way a photo is, or
    // null when there isn't one.
    onChange: (file: File | null) => void;
}) {
    const [variation, setVariation] = useState(0);
    // Which of lucide's marks goes on it.
    const [icon, setIcon] = useState(DEFAULT_ICON);
    // A colour picked by hand, or null while the logo's own is in use.
    const [colour, setColour] = useState<string | null>(null);
    // What the drawing actually used, told to us by the route.
    const [autoColour, setAutoColour] = useState<string | null>(null);
    const [autoSource, setAutoSource] = useState<string | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [problem, setProblem] = useState("");

    // The object URL of whatever is on screen, so it can be let go of.
    const shown = useRef<string | null>(null);

    useEffect(() => {
        return () => {
            if (shown.current) URL.revokeObjectURL(shown.current);
        };
    }, []);

    async function draw(next: number, mark: string = icon, pick: string | null = colour) {
        setIsDrawing(true);
        setProblem("");

        try {
            const body = new FormData();
            body.set("categoryId", categoryId);
            body.set("icon", mark);
            if (pick) body.set("colour", pick);
            body.set("variation", String(next));
            // The logo has not been uploaded anywhere yet, so its bytes
            // go up with the request. Without it the cover still works;
            // it just uses the trade's colour instead of theirs.
            if (logo) body.set("logo", logo);

            const response = await fetch("/api/admin/cover", { method: "POST", body });

            if (!response.ok) throw new Error("The cover couldn't be drawn.");

            // Only worth keeping while nothing is picked: once there
            // is a choice, the "from the logo" reading is what it would
            // go back to, not what it is showing.
            if (!pick) {
                setAutoColour(response.headers.get("X-Cover-Colour"));
                setAutoSource(response.headers.get("X-Cover-Source"));
            }

            const blob = await response.blob();

            if (shown.current) URL.revokeObjectURL(shown.current);
            shown.current = URL.createObjectURL(blob);

            setUrl(shown.current);
            setVariation(next);
            // Named like a photo, because from here on it is treated as
            // one: the same upload, the same bucket, the same column.
            onChange(new File([blob], "cover.png", { type: "image/png" }));
        } catch {
            setProblem("The cover couldn't be drawn. Try again.");
        } finally {
            setIsDrawing(false);
        }
    }

    function clear() {
        if (shown.current) URL.revokeObjectURL(shown.current);
        shown.current = null;
        setUrl(null);
        setVariation(0);
        setIcon(DEFAULT_ICON);
        setColour(null);
        onChange(null);
    }

    return (
        <div className="space-y-3">
            {url && (
                // A blob that exists only in this tab; there is nothing
                // for the image optimiser to fetch.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={url}
                    alt={`A generated cover for ${name || "the business"}`}
                    className="aspect-video w-full rounded-xl border border-brand-ink/10 object-cover"
                />
            )}

            {/* Only once there is something to compare it against.
                Before that it is a control over an empty box. */}
            {url && (
                <CoverColourPicker
                    logo={logo}
                    auto={autoColour}
                    autoSource={autoSource}
                    value={colour}
                    disabled={disabled || isDrawing}
                    onChange={(next) => {
                        setColour(next);
                        void draw(variation, icon, next);
                    }}
                />
            )}

            {url && (
                <CoverIconPicker
                    value={icon}
                    disabled={disabled || isDrawing}
                    onChange={(next) => {
                        setIcon(next);
                        // Redrawn at the variation they are already
                        // looking at, so swapping the mark changes the
                        // mark and nothing else.
                        void draw(variation, next);
                    }}
                />
            )}

            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant={url ? "outline" : "quiet"}
                    disabled={disabled || isDrawing}
                    onClick={() => draw(url ? variation + 1 : 0)}
                >
                    {isDrawing ? "Drawing…" : url ? "Try another" : "Generate a cover"}
                </Button>

                {url && (
                    <Button
                        type="button"
                        size="sm"
                        variant="quiet"
                        disabled={disabled || isDrawing}
                        onClick={clear}
                    >
                        Remove it
                    </Button>
                )}
            </div>

            <p className="text-xs leading-5 text-brand-ink/60">
                {url
                    ? "Saved with the preview, and replaced the moment they upload a photo of their own."
                    : "Their logo's colour and their trade, with no words on it — the page prints the name right underneath. For a business with no photo worth using."}
            </p>

            {problem && <AlertFieldError id="cover-error">{problem}</AlertFieldError>}
        </div>
    );
}

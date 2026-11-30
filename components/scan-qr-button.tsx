"use client";

import jsQR from "jsqr";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FiCamera } from "react-icons/fi";

import { Button } from "@/components/ui/button";
import { readScannedCode, scannedCodeFrom, type ScanResult, type ScannedKind } from "@/lib/card-code";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

// Scanning a customer's QR from the dashboard, for staff who are
// already on the page with a phone in their hand. A stamp card's QR
// opens /stamp/<code> and a voucher's opens /redeem/<code> when read by
// the phone's own camera app; this does the same without leaving the
// browser.
//
// BarcodeDetector where the browser has it (Android Chrome), jsQR
// everywhere else, including iOS Safari, which has no detector.

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };

export function ScanQrButton({
    kind = "stamp",
    label = "Scan a card",
    title = "Scan the customer's card",
    description = "Point the camera at the QR code on their card. It opens the same page as scanning it with your phone's camera.",
    className = "",
    onScan,
    open: openProp,
    onOpenChange,
    trigger = true,
}: {
    // What the code is: a stamp card to stamp, or a voucher to mark used.
    kind?: ScannedKind;
    label?: string;
    title?: string;
    description?: string;
    className?: string;
    // Given one, the scan is handed back instead of navigating, so a
    // dialog can show the result without leaving the page. Without
    // one it goes to /<kind>/<code> as it always has, which is what
    // Redemptions and the stamp card page still want.
    onScan?: (result: ScanResult) => void;
    // Driven from outside, so "Scan another" can put the camera back
    // without a second button on the screen to press.
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    // False hides the button and leaves only the dialog.
    trigger?: boolean;
}) {
    const router = useRouter();
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const frameRef = useRef<number | null>(null);

    const [ownOpen, setOwnOpen] = useState(false);

    // Controlled when it is given an open prop, its own otherwise.
    const open = openProp ?? ownOpen;
    const setOpen = useCallback(
        (next: boolean) => {
            setOwnOpen(next);
            onOpenChange?.(next);
        },
        [onOpenChange],
    );
    const [problem, setProblem] = useState("");

    const stop = useCallback(() => {
        if (frameRef.current !== null) {
            cancelAnimationFrame(frameRef.current);
            frameRef.current = null;
        }

        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
    }, []);

    useEffect(() => stop, [stop]);

    useEffect(() => {
        if (!open) {
            stop();
            return;
        }

        let cancelled = false;

        async function start() {
            // Cleared here rather than in the effect body: a setState in
            // the body of an effect cascades a render.
            setProblem("");

            if (!navigator.mediaDevices?.getUserMedia) {
                setProblem("This browser can't open the camera. Type the code instead.");
                return;
            }

            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: "environment" },
                });

                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }

                streamRef.current = stream;

                const video = videoRef.current;
                if (!video) return;

                video.srcObject = stream;
                await video.play();

                const canvas = document.createElement("canvas");
                const context = canvas.getContext("2d", { willReadFrequently: true });

                const maker = (window as { BarcodeDetector?: new (options: { formats: string[] }) => Detector })
                    .BarcodeDetector;
                const detector = maker ? new maker({ formats: ["qr_code"] }) : null;

                const read = async () => {
                    if (cancelled || !video.videoWidth) {
                        frameRef.current = requestAnimationFrame(read);
                        return;
                    }

                    let text: string | null = null;

                    if (detector) {
                        const found = await detector.detect(video).catch(() => []);
                        text = found[0]?.rawValue ?? null;
                    } else if (context) {
                        canvas.width = video.videoWidth;
                        canvas.height = video.videoHeight;
                        context.drawImage(video, 0, 0, canvas.width, canvas.height);
                        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
                        text = jsQR(pixels.data, pixels.width, pixels.height)?.data ?? null;
                    }

                    if (text && onScan) {
                        // Reading both kinds: a link says which it is,
                        // and a bare code cannot (lib/card-code.ts).
                        const result = readScannedCode(text);

                        if (result) {
                            stop();
                            setOpen(false);
                            onScan(result);
                            return;
                        }
                    } else if (text) {
                        const code = scannedCodeFrom(kind, text);

                        if (code) {
                            stop();
                            router.push(`/${kind}/${code}`);
                            return;
                        }
                    }

                    frameRef.current = requestAnimationFrame(read);
                };

                frameRef.current = requestAnimationFrame(read);
            } catch {
                setProblem(
                    "We couldn't use the camera. Allow camera access for this site, or type the code instead.",
                );
            }
        }

        start();

        return () => {
            cancelled = true;
            stop();
        };
    }, [open, router, stop, kind, onScan, setOpen]);

    return (
        <>
            {trigger && (
                <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className={className}
                    onClick={() => setOpen(true)}
                >
                    <FiCamera aria-hidden="true" />
                    {label}
                </Button>
            )}

            <Dialog
                open={open}
                onOpenChange={(next) => {
                    setOpen(next);
                    if (!next) stop();
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{title}</DialogTitle>

                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>

                    {problem ? (
                        <p className="rounded-xl bg-[#E8E2D3] px-4 py-3 text-sm text-brand-ink/75">
                            {problem}
                        </p>
                    ) : (
                        <div className="relative overflow-hidden rounded-xl bg-brand-ink">
                            <video
                                ref={videoRef}
                                muted
                                playsInline
                                className="aspect-square w-full object-cover"
                            />

                            {/* Where to hold the card. */}
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-8 rounded-xl border-2 border-white/70"
                            />
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

"use client";

import { cn } from "@/lib/utils";
import { BRAND_INK } from "@/lib/brand";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { brandQrSvg } from "@/lib/qr";

// QR code for a claimed voucher. Staff scan it with their phone camera to
// open /redeem/<code> and mark the voucher used.
export function VoucherQr({ code, className = "" }: { code: string; className?: string }) {
    const [svg, setSvg] = useState("");

    useEffect(() => {
        QRCode.toString(`${window.location.origin}/redeem/${code}`, {
            type: "svg",
            errorCorrectionLevel: "H",
            margin: 1,
            color: { dark: BRAND_INK, light: "#FFFFFF" },
        })
            .then((markup) => setSvg(brandQrSvg(markup)))
            .catch(() => setSvg(""));
    }, [code]);

    return (
        <div
            role="img"
            aria-label="Voucher QR code for staff to scan"
            // cn(), not a template string: a caller passing its own
            // radius or padding was landing beside these rather than
            // replacing them, so the offer page's 18px tile came out
            // at 14px.
            className={cn("rounded-xl bg-white p-2 [&>svg]:h-full [&>svg]:w-full", className)}
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    );
}

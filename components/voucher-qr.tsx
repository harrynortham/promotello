"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { BRAND_INK } from "@/lib/brand";
import { CARD_QR_PAGE } from "@/lib/card-design";
import { brandQrSvg } from "@/lib/qr";

// The QR on an offer a customer holds. Staff scan it with their phone
// camera to open /redeem/<code> and mark it used.
//
// The white tile round it is part of the card's design
// (lib/card-design.ts, mockups 200 and 214), not something a page
// decides: it was passed in as a className, and the offer page's tile
// came out at 14px because its radius landed beside the component's
// own rather than replacing it. A caller says how big, and nothing
// else.
export function VoucherQr({ code, size = CARD_QR_PAGE.tile }: { code: string; size?: string }) {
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
            aria-label="The QR code for staff to scan"
            className="[&>svg]:h-full [&>svg]:w-full"
            style={{
                width: size,
                height: size,
                boxSizing: "border-box",
                background: "#FFFFFF",
                borderRadius: CARD_QR_PAGE.tileRadius,
                padding: CARD_QR_PAGE.tilePadding,
            }}
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    );
}

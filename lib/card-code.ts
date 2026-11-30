// The code out of whatever a QR carried.
//
// A stamp card's QR holds the link staff land on when they scan it
// with a phone camera (/stamp/<code>); a voucher's holds /redeem/<code>.
// Both codes are ten characters, so a code typed or read by hand is
// taken at face value and the page it opens decides what it is.

export type ScannedKind = "stamp" | "redeem";

export function scannedCodeFrom(kind: ScannedKind, text: string) {
    const value = text.trim();

    const link = value.match(new RegExp(`/${kind}/([a-z0-9]{6,32})`, "i"));
    if (link) return link[1].toUpperCase();

    const bare = value.match(/^([a-z0-9]{10})$/i);
    if (bare) return bare[1].toUpperCase();

    return null;
}

// A stamp card, which is where this started.
export function cardCodeFrom(text: string) {
    return scannedCodeFrom("stamp", text);
}

// What a single scan or typed code turned out to be.
//
// "either" is not a failure: the two codes are the same shape. Both
// columns default to
// upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)), so both
// are ten characters of hex, from the same generator. Nothing in a
// bare code says which it is, and no amount of reading it will.
//
// A link does say. /redeem/<code> is a voucher and /stamp/<code> is a
// stamp card, because the QR a customer shows carries the address it
// opens. So a scan is nearly always certain and only a typed code has
// to be looked up both ways.
export type ScanResult =
    | { kind: "redeem"; code: string }
    | { kind: "stamp"; code: string }
    | { kind: "either"; code: string };

export function readScannedCode(text: string): ScanResult | null {
    const value = text.trim();

    const redeem = value.match(/\/redeem\/([a-z0-9]{6,32})/i);
    if (redeem) return { kind: "redeem", code: redeem[1].toUpperCase() };

    const stamp = value.match(/\/stamp\/([a-z0-9]{6,32})/i);
    if (stamp) return { kind: "stamp", code: stamp[1].toUpperCase() };

    // Typed, or a QR holding the code alone. Spaces come out because
    // the code is printed in groups to be read aloud.
    const bare = value.replace(/\s+/g, "").match(/^([a-z0-9]{6,16})$/i);
    if (bare) return { kind: "either", code: bare[1].toUpperCase() };

    return null;
}

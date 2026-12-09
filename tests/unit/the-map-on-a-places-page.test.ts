import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { staticMapUrl } from "@/lib/static-map";

const AT = { latitude: 51.4497, longitude: -2.5986 };

test("no key, no map: the page falls back to the drawn tile", () => {
    delete process.env.GOOGLE_MAPS_STATIC_KEY;
    assert.equal(staticMapUrl(AT), null);
});

test("a place we have no coordinates for has no map either", () => {
    process.env.GOOGLE_MAPS_STATIC_KEY = "test-key";
    assert.equal(staticMapUrl({ latitude: null, longitude: null }), null);
    delete process.env.GOOGLE_MAPS_STATIC_KEY;
});

test("the address carries the place, the shape of the tile and the key", () => {
    process.env.GOOGLE_MAPS_STATIC_KEY = "test-key";

    const url = new URL(staticMapUrl(AT)!);

    assert.equal(url.host, "maps.googleapis.com");
    assert.equal(url.searchParams.get("center"), "51.4497,-2.5986");
    assert.equal(url.searchParams.get("markers"), "color:0x151412|51.4497,-2.5986");
    // 640 by 169 is 492 by 130 (mockup 213) at the largest free size,
    // and scale 2 draws it sharp.
    assert.equal(url.searchParams.get("size"), "640x169");
    assert.equal(url.searchParams.get("scale"), "2");
    assert.equal(url.searchParams.get("key"), "test-key");
    assert.equal(url.searchParams.get("signature"), null);

    delete process.env.GOOGLE_MAPS_STATIC_KEY;
});

test("with a signing secret, every address is signed", () => {
    process.env.GOOGLE_MAPS_STATIC_KEY = "test-key";
    process.env.GOOGLE_MAPS_SIGNING_SECRET = "dGVzdC1zZWNyZXQ=";

    const signature = new URL(staticMapUrl(AT)!).searchParams.get("signature");

    assert.ok(signature, "a signature");
    // Google's url-safe base64: no + and no /, or the address is
    // rejected before it reaches a map.
    assert.doesNotMatch(signature!, /[+/]/);

    delete process.env.GOOGLE_MAPS_STATIC_KEY;
    delete process.env.GOOGLE_MAPS_SIGNING_SECRET;
});

test("the key is never read where the block is drawn", () => {
    // The page editor is "use client" and draws PlacePage for its
    // live preview, so everything under it is in that bundle. A key
    // read there is a key shipped to the browser -- and a non-public
    // env var read there is simply empty, so the preview would lose
    // its map. The finished address arrives as a prop instead.
    for (const file of ["components/shop-blocks.tsx", "components/place-page.tsx"]) {
        assert.doesNotMatch(readFileSync(file, "utf8"), /GOOGLE_MAPS/, file);
    }

    assert.match(readFileSync("components/shop-blocks.tsx", "utf8"), /mapUrl/);

    // Built in the two server files that render the page, and nowhere
    // else.
    const editor = readFileSync(
        "app/(business)/business/(business-dashboard)/[businessId]/page/page.tsx",
        "utf8",
    );
    const route = readFileSync("app/bio/[handle]/page.tsx", "utf8");

    for (const file of [editor, route]) assert.match(file, /staticMapUrl\(/);
});

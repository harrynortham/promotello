import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { BRAND_ACCENT, BRAND_INK, BRAND_PAPER } from "@/lib/brand";
import { brandQrSvg } from "@/lib/qr";

// The badge in the middle of a QR code, and the one thing about it that
// is not a matter of taste: how much of the code it covers. Error
// correction H recovers about 30%, and the tile is the only thing
// eating into that, so a tile that grows is a code that stops scanning
// — on a printed poster, months after anybody changed this.

// A stand-in for what QRCode.toString() returns: the viewBox is all
// brandQrSvg() reads.
const code = (size = 37) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="#FFFFFF"/>` +
    `<path fill="${BRAND_INK}" d="M0 0h1v1H0z"/>` +
    `</svg>`;

const attr = (svg: string, tag: string, name: string) => {
    const element = svg.match(new RegExp(`<${tag}[^>]*>`, "g"))?.find((one) => one.includes(name));
    return Number(element?.match(new RegExp(`${name}="([\\d.]+)"`))?.[1]);
};

test("the badge is the new icon: ink square, paper p, lime dot", () => {
    const svg = brandQrSvg(code());

    // The icon's own three parts, each in a brand colour rather than a
    // hex typed in here.
    assert.match(svg, new RegExp(`<rect width="512" height="512" rx="[\\d.]+" fill="${BRAND_INK}"`));
    assert.match(svg, new RegExp(`<path fill="${BRAND_PAPER}" d="M102\\.8 384`));
    assert.match(svg, new RegExp(`<circle cx="[\\d.]+" cy="[\\d.]+" r="[\\d.]+" fill="${BRAND_ACCENT}"`));

    // And the white tile is still behind it.
    assert.match(svg, /<rect x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+" rx="[\d.]+" fill="#FFFFFF"\/>/);

    // The old coral symbol is gone, not sitting underneath.
    assert.doesNotMatch(svg, /M238 210/);
    assert.doesNotMatch(svg, /viewBox="0 0 340 370"/);
});

test("the tile has not grown", () => {
    const size = 37;
    const svg = brandQrSvg(code(size));

    // 26% of the code across, which is about 7% of its area. The
    // mockup draws 23.2% and says never bigger, so this is the ceiling.
    const tile = attr(svg, "rect", "rx");
    assert.ok(tile > 0, "the tile should be drawn");

    const width = Number(
        svg.match(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)"/)?.[1],
    );
    assert.ok(
        width / size <= 0.26 + 1e-9,
        `the tile is ${((width / size) * 100).toFixed(1)}% of the code, which is wider than 26%`,
    );

    // Centred, so it covers the middle rather than a corner finder.
    const x = Number(svg.match(/<rect x="([\d.]+)"/)?.[1]);
    assert.ok(Math.abs(x - (size - width) / 2) < 1e-9, "the tile should be centred");
});

test("the icon sits inside the tile, leaving the white ring", () => {
    const size = 37;
    const svg = brandQrSvg(code(size));

    const tile = Number(svg.match(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)"/)?.[1]);
    const icon = Number(svg.match(/<svg x="[\d.]+" y="[\d.]+" width="([\d.]+)"/)?.[1]);

    assert.ok(icon < tile, "the icon must not reach the edge of its tile");
    assert.ok(icon / tile > 0.7, "nor rattle around inside it");
});

test("the squares are drawn crisp and the badge is not", () => {
    const svg = brandQrSvg(code());

    // A rounded corner and a circle come out notched under crispEdges,
    // which the code itself needs.
    assert.match(svg, /shape-rendering="crispEdges"/);
    assert.match(svg, /<g shape-rendering="geometricPrecision">/);
});

test("a code with no viewBox is left alone", () => {
    const plain = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
    assert.equal(brandQrSvg(plain), plain);
});

// The drawing here has to stay the same drawing as the file the brand
// ships, or the posters and the app icon drift apart.
test("the badge matches the icon the brand ships", () => {
    const file = readFileSync("public/brand/restyle/svg/promotello-icon-dark.svg", "utf8");
    const svg = brandQrSvg(code());

    const p = file.match(/<path fill="#F4F0E6" d="([^"]+)"/)?.[1];
    assert.ok(p, "the shipped icon should have the p in it");
    assert.ok(svg.includes(p!), "the p in the badge is not the p in the file");

    const dot = file.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);
    assert.ok(dot, "the shipped icon should have the dot in it");
    assert.match(svg, new RegExp(`cx="${dot![1]}" cy="${dot![2]}" r="${dot![3]}"`));

    const radius = file.match(/<rect width="512" height="512" rx="([\d.]+)"/)?.[1];
    assert.match(svg, new RegExp(`rx="${radius}"`));
});

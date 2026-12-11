import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The offer's photo field, drawn from mockup 246. Read rather than
// imported: the unit runner loads plain TypeScript, and this is a
// .tsx. The values are the ones a browser can be measured against.
const source = readFileSync("components/offer-image-field.tsx", "utf8");
const cropper = readFileSync("components/image-cropper.tsx", "utf8");

test("the box is 246's dashed target", () => {
    assert.match(source, /border-2 border-dashed/);
    assert.match(source, /rounded-\[18px\]/);
    assert.match(source, /bg-\[#2E2B27\]/);
    assert.match(source, /px-5 py-\[26px\]/);

    // Grey at rest, lime while a photo is over it, coral when the
    // last one was wrong.
    assert.match(source, /border-\[#8C877D\]/);
    assert.match(source, /border-\[#C8F53C\]/);
    assert.match(source, /border-\[#FF6B4A\]/);
});

test("the whole box is the button, not a button inside it", () => {
    // "Choose a photo" is drawn as a pill but is a span: a button
    // inside a button is not markup a browser will give you, and the
    // mockup's target is the whole box.
    const box = source.slice(source.indexOf("ref={box}"), source.indexOf("</button>", source.indexOf("ref={box}")));

    assert.match(box, /Choose a photo/);
    assert.doesNotMatch(box, /<button/);
});

test("it says what to do, and why, in 246's words", () => {
    assert.match(source, /Add a photo/);
    assert.match(source, /A card with a photo gets looked at\./);
    assert.match(source, /Landscape works best\. JPG, PNG or WebP\./);
    assert.match(source, /Drop it here/);
    assert.match(source, /Let go and we'll line it up next\./);
});

test("one word for it: photo, never image or device", () => {
    // What a person reads: the text between the tags, and the
    // sentences held in quotes. The code around it still says image,
    // because the column, the bucket and the shared cropper are all
    // named that, and a test of the comments is a test of nothing.
    // Minus what imageFileError says, which this field looks for in
    // order to say it differently -- the needle, not the answer.
    const said = source.replace(/\.replace\(\s*(?:\/[^/]+\/|"[^"]*")/g, ".replace(");

    const between = [...said.matchAll(/>([^<>{}]+)</g)].map(([, words]) => words);
    const quoted = [...said.matchAll(/"([A-Z][^"]*\s[^"]*)"/g)].map(([, words]) => words);

    const read = [...between, ...quoted]
        .map((words) => words.trim())
        .filter((words) => /[a-z]{3}/.test(words))
        .join(" | ");

    assert.ok(read.includes("Add a photo"), "the words were not found at all");
    assert.doesNotMatch(read, /\bimage\b/i);
    assert.doesNotMatch(read, /\bdevice\b/i);

    // And what it says instead, when the file is the wrong kind.
    assert.match(source, /That's not a photo we can use\. Try a JPG, PNG or WebP\./);
    assert.match(source, /The photo must be/);
});

test("the chosen photo is shown at the shape the card uses", () => {
    assert.match(source, /aspect-\[16\/10\]/);
    assert.match(source, /object-cover/);

    // Not a thumbnail with a width in pixels.
    assert.doesNotMatch(source, /width: 128/);
});

test("the three things you can do to it", () => {
    for (const action of ["Line it up", "Change photo", "Remove"]) {
        assert.ok(source.includes(action), `no "${action}"`);
    }
});

test("lining it up keeps the shape, the size and the format", () => {
    assert.match(source, /const ASPECT = 16 \/ 10;/);
    assert.match(source, /const MAX_SIZE = 1600;/);
    assert.match(source, /type: "image\/jpeg"/);
});

test("the dialog is a box on a computer and a sheet on a phone", () => {
    assert.match(source, /rounded-t-\[26px\]/);
    assert.match(source, /sm:rounded-\[26px\]/);
    assert.match(source, /items-end .*sm:items-center/);

    // Said to the browser, not only drawn.
    assert.match(source, /role="dialog"/);
    assert.match(source, /aria-modal="true"/);
    assert.match(source, /aria-labelledby=\{titleId\}/);
});

test("the dialog holds the cursor and hands it back", () => {
    assert.match(source, /event\.key === "Escape"/);
    assert.match(source, /event\.key !== "Tab"/);
    // Back to the control that opened it, not the top of a long
    // form -- the box, or the button where the box used to be.
    assert.match(source, /\(box\.current \?\? lineUp\.current\)\?\.focus\(\)/);
});

test("every control says where the cursor is", () => {
    // The box and the zoom slider are not buttons, so they say it
    // themselves, in lime.
    const own = source.match(/focus-visible:outline-\[#C8F53C\]/g) ?? [];

    assert.ok(own.length >= 2, `only ${own.length} of the two say it`);

    // Everything else is the Button component, which carries focus
    // with it -- and a colour in a Button's className is the one
    // thing the button rules forbid.
    const buttons = source.match(/<Button\b/g) ?? [];

    assert.ok(buttons.length >= 6, `only ${buttons.length} buttons`);
    assert.doesNotMatch(source, /<Button[^>]*className="[^"]*(?:outline-\[|bg-\[|border-\[|text-\[1)/);
});

test("the cropper's other callers keep their own chrome", () => {
    // bare is what this field passes; everything else gets the zoom
    // row, the hint and the cream box exactly as before.
    assert.match(cropper, /bare = false/);

    const bareBranch = cropper.slice(cropper.indexOf("if (bare)"), cropper.indexOf("return (\n        <div className=\"space-y-3\">"));

    assert.doesNotMatch(bareBranch, /Zoom out/);
    assert.doesNotMatch(bareBranch, /Drag to reposition/);
});

// The photo on the preview's card. The editor's whole claim is "How
// customers will see it", and it was drawing a card with no
// photograph on it while the offer's own page put one above the band.
const card = readFileSync("components/cards/offer-card.tsx", "utf8");
const preview = readFileSync("components/offer-preview.tsx", "utf8");
const offerPage = readFileSync("app/(marketing)/offers/[slug]/page.tsx", "utf8");
const newForm = readFileSync(
    "app/(business)/business/(business-dashboard)/[businessId]/offers/new/new-offer-form.tsx",
    "utf8",
);
const editForm = readFileSync(
    "app/(business)/business/(business-dashboard)/[businessId]/offers/[offerId]/edit/edit-offer-form.tsx",
    "utf8",
);

test("the card draws the photo above the band, as the offer's page does", () => {
    const shell = card.slice(card.indexOf("<CardShell"), card.indexOf("<Body"));

    assert.ok(
        shell.indexOf("{photo && (") < shell.indexOf("<Band"),
        "the photo is drawn under the band",
    );

    // 16:9 and cropped to fill, which is what the page draws.
    assert.match(card, /aspectRatio: "16 \/ 9"/);
    assert.match(card, /objectFit: "cover"/);
    assert.match(offerPage, /aspect-video w-full object-cover/);
});

test("the photo is the card's only new prop, and it is optional", () => {
    // 214 draws no photograph, so every other caller is untouched:
    // a list, a place's page and /me draw exactly what they did.
    assert.match(card, /photo\?: string \| null;/);
    assert.doesNotMatch(card, /photo: string/);
});

test("alt is empty, because the shell already says what it is", () => {
    const img = card.slice(card.indexOf("{photo && ("), card.indexOf("<Band"));

    assert.match(img, /alt=""/);
    assert.match(card, /label=\{`Offer: \$\{headline\}, from \$\{place\.name\}`\}/);
});

test("the preview hands it down, and both forms fill it", () => {
    assert.match(preview, /photo=\{values\.photo \?\? null\}/);
    assert.match(preview, /photo\?: string \| null;/);

    // Nothing is uploaded until Publish or Save, so a photo just
    // chosen is the object URL the field hands over with the file.
    for (const [what, form] of [["new", newForm], ["edit", editForm]] as const) {
        assert.match(form, /onImageChange=\{\(file, previewUrl\) => \{/, what);
        assert.match(form, /setPhotoUrl\(previewUrl\);/, what);
    }

    // Only the edit form has a saved one to fall back to, and
    // removing it has to take it off the card too.
    assert.match(editForm, /photoUrl \?\?\s*\n\s*\(clearPhoto \? null : storedImage\(offer\.image_url\)\)/);
    assert.match(editForm, /setPhotoUrl\(null\);/);
    assert.match(newForm, /photo: photoUrl,/);
});

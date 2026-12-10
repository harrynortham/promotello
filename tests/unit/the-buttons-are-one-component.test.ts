import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// The rules in docs/restyle/DESIGN.md under Buttons, enforced.
//
// There were 316 Buttons and 88 links hand-styled to look like one. The
// hand-styled ones were the problem: each was somebody's idea of the
// house button, so they were 32, 44, 46, 48, 50, 52, 54 and 56 pixels
// tall, in two faces and four weights, and the real component could not
// be changed without leaving most of them behind.
//
// So: every button and every button-like link is components/ui/button.tsx
// (mockup 191), and nothing styles one by hand.

function filesUnder(dir: string, out: string[] = []) {
    for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name === ".next") continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) filesUnder(path, out);
        else if (path.endsWith(".tsx")) out.push(path);
    }
    return out;
}

// What the component owns. A Button saying any of these in a className
// is a Button arguing with its own variant.
const OWNED: [RegExp, string][] = [
    [/^bg-/, "colour"],
    [/^text-\[?#/, "colour"],
    [/^text-(brand|white|black|muted|foreground|destructive)/, "colour"],
    [/^hover:(bg|text|border)/, "colour"],
    [/^text-(xs|sm|base|lg|xl|2xl)$/, "font size"],
    [/^text-\[\d+px\]$/, "font size"],
    [/^font-/, "font"],
    [/^tracking-/, "font"],
    [/^leading-/, "font"],
    [/^h-\d/, "height"],
    [/^min-h-/, "height"],
    [/^size-\d/, "height"],
    [/^px-/, "padding"],
    [/^py-/, "padding"],
    [/^p-\d/, "padding"],
    [/^border/, "border"],
    [/^rounded/, "radius"],
];

// Layout is still the caller's: where the button sits, and how wide it is
// in somebody else's grid.
function offendingClasses(className: string) {
    return className
        .split(/\s+/)
        .filter(Boolean)
        .flatMap((token) => {
            const owned = OWNED.find(([pattern]) => pattern.test(token));
            return owned ? [`${token} (${owned[1]})`] : [];
        });
}

// Every string a className is built from, whichever shape it arrives in:
// className="...", className={`...`}, className={cn("...", x)} and
// className={flag ? "..." : undefined}. Reading only the first two let a
// 54px sign-in button and a white-on-white edit pencil through, because
// cn() and a ternary are where a hand-styled button goes to hide.
function classNameLiterals(attrs: string) {
    const at = attrs.indexOf("className=");
    if (at < 0) return [];

    const rest = attrs.slice(at + "className=".length);

    if (rest.startsWith('"')) {
        const close = rest.indexOf('"', 1);
        return close < 0 ? [] : [rest.slice(1, close)];
    }

    if (!rest.startsWith("{")) return [];

    // Walk to the matching brace, so a nested cn(...) or object does not
    // end the value early.
    let depth = 0;
    let end = -1;

    for (let i = 0; i < rest.length; i += 1) {
        if (rest[i] === "{") depth += 1;
        else if (rest[i] === "}") {
            depth -= 1;
            if (depth === 0) {
                end = i;
                break;
            }
        }
    }

    const value = rest.slice(1, end < 0 ? rest.length : end);
    return [...value.matchAll(/"([^"]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? "");
}

// Reads a JSX opening tag, counting braces, so an onClick with a => in it
// does not end the tag early.
function tagEnd(text: string, from: number) {
    let depth = 0;
    let quote: string | null = null;

    for (let i = from; i < text.length; i += 1) {
        const ch = text[i];

        if (quote) {
            if (ch === "\\") { i += 1; continue; }
            if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
        else if (ch === "{") depth += 1;
        else if (ch === "}") depth -= 1;
        else if (ch === ">" && depth === 0) return i;
    }

    return -1;
}

const pages = [...filesUnder("app"), ...filesUnder("components")];

// Three Buttons carry a colour no variant has, because each is a state
// rather than a surface. They are listed one by one, with the line, so
// adding a fourth is a decision somebody has to write down.
const STATEFUL = new Set([
    // The pressed half of a toggle: "Following" is lime-tinted, "Follow"
    // is the plain outline. aria-pressed says which, and no variant in
    // mockup 191 has a pressed face.
    "components/follow-button.tsx",
    // The avatar that opens the account menu: a lime ring when there is
    // something unread, and padding that fits a face rather than words.
    "components/site/user-menu.tsx",
    // A pencil that floats over a business's own photograph, so it needs
    // to be translucent white -- the one thing none of the eight are.
    "app/(marketing)/businesses/[slug]/owner-edit.tsx",
]);

test("no Button is styled by hand", () => {
    const offenders: string[] = [];

    for (const path of pages) {
        // The component itself, and the primitives it is built from.
        if (path.startsWith("components/ui/")) continue;
        if (STATEFUL.has(path)) continue;

        const text = readFileSync(path, "utf8");

        for (const match of text.matchAll(/<(Button|SubmitButton)\b/g)) {
            const end = tagEnd(text, match.index + match[0].length);
            if (end < 0) continue;

            const attrs = text.slice(match.index + match[0].length, end);
            const bad = offendingClasses(classNameLiterals(attrs).join(" "));

            if (bad.length > 0) {
                const line = text.slice(0, match.index).split("\n").length;
                offenders.push(`${path}:${line} ${bad.join(", ")}`);
            }
        }
    }

    assert.deepEqual(
        offenders,
        [],
        `a Button's colour, height, padding, font, border and radius are the variant's and the size's:\n${offenders.join("\n")}`,
    );
});

// Tabs, chips, switches and the nav. Each of these carries a selected or
// unread state that no variant expresses, so forcing them through Button
// would put a ternary at every call site -- which is the thing this test
// exists to prevent, not an example of it.
const NOT_BUTTONS = [
    // Period and filter toggles: "7 days / 30 days / All", "Everyone /
    // New / Returning". The pill shows which one you are looking at.
    "app/(business)/business/(business-dashboard)/[businessId]/customers/page.tsx",
    "app/(business)/business/(business-dashboard)/[businessId]/used-and-stamped/page.tsx",
    "app/(business)/business/(business-dashboard)/[businessId]/how-its-going/page.tsx",
    "app/(business)/business/(business-dashboard)/[businessId]/stamp-card/cards-at-a-glance.tsx",
    // Monthly / Yearly only. Its three plan buttons are Buttons --
    // they hid behind this entry once and should not again.
    "app/(marketing)/pricing/plan-switch.tsx",
    "components/blog/blog-listing.tsx",
    // "Show: all / live / used" over the customer's own offers, with
    // aria-current="page" on the one being shown. Its action buttons
    // on the same page are Buttons.
    "app/dashboard/offers/offer-parts.tsx",
    // The same thing again in the What's new panel (mockup 229):
    // Everything, one chip per place you run, Just me, with
    // aria-pressed on the one being shown. Its "Try again" is a
    // Button, and the X and "Mark all read" are an icon and a text
    // link rather than pills.
    "components/site/whats-new-panel.tsx",
    // The account menu behind the avatar.
    //
    // components/site/customer-nav.tsx came off this list when it
    // became the tabs alone (mockup 206): the bell it used to carry
    // beside them was the part that drew itself.
    //
    "components/dashboard-account-menu.tsx",
    // Swatches of the colour a business is picking. The colour is the
    // content, so the swatch cannot take a variant's.
    "app/(business)/business/setup/[businessId]/step-link-colour.tsx",
    // The nav: an active page, and a bell that carries a count.
    "components/site/marketing-menu.tsx",
    "components/dashboard-phone-bar.tsx",
    "components/account-settings-nav.tsx",
    // A save bar that appears when something is dirty and has to match
    // the bar it sits in, not the page behind it.
    "components/profile-save-bar.tsx",
    // The same three choices again, drawn from mockup 192 on the
    // hours step: one is pressed and the other two are not, which no
    // variant says.
    "app/(business)/business/setup/setup-hours.tsx",
    // A row of choices behind role="radiogroup": "Same every day",
    // "Weekdays and weekends", "Each day on its own". One is chosen.
    "app/(business)/business/setup/setup-fields.tsx",
    "app/(business)/business/(business-dashboard)/[businessId]/billing/plan-picker.tsx",
    "app/(business)/business/(business-dashboard)/[businessId]/stamp-card/new-card-steps.tsx",
    // Tabs over a list: "Show: all / live / drafts".
    "app/(business)/business/(business-dashboard)/[businessId]/offers/offer-groups-view.tsx",
    "app/(business)/business/(business-dashboard)/[businessId]/how-its-going/how-its-going.tsx",
    // "Drop in:" -- the tokens a message can carry, as chips to insert.
    "app/(business)/business/(business-dashboard)/[businessId]/automations/message-field.tsx",
    // The admin nav, which marks the page you are on.
    "components/admin-nav.tsx",
    // A drawing of the product. Its pills are an illustration of a
    // dashboard, not controls on this page -- the same reason
    // product-visuals is exempt from the Messages test.
    "app/(marketing)/demo/demo-dashboard.tsx",
    "app/(marketing)/demo/demo-sides.tsx",
    // Category chips over the help articles. The file says so itself:
    // "These were small outline buttons, which is a different thing in
    // the same place."
    "components/help-centre.tsx",
    // The icon swatches on the stamp card, one of which is chosen.
    "components/stamp-card-design-picker.tsx",
    // Previous and next, drawn in white over a photograph. There is no
    // variant for "on somebody's photo" and there should not be one.
    "components/business-gallery.tsx",
    // ON and OFF: a poster's look, toggled. The constant is the shape
    // both states share, which is what a toggle needs and a variant is
    // not.
    "app/(business)/business/(business-dashboard)/[businessId]/posters/make-it-yours.tsx",
    // A4 or A5, toggled. Same shape, two states.
    "app/(business)/business/(business-dashboard)/[businessId]/posters/print-it.tsx",
    // The step indicator: a number in a circle, showing where you are.
    // It is a progress bar drawn as pills, and nothing in it is pressed.
    "app/(business)/business/(business-dashboard)/[businessId]/posters/step-bar.tsx",
    // Blog pagination: previous, next, and the page you are on.
    "components/blog/pagination.tsx",
    // Badges and a back link drawn over somebody's cover photograph,
    // blurred so they read over a light one and a dark one alike.
    "components/cover-badges.tsx",
    // The dashboard's section nav, which marks where you are.
    "components/dashboard-section-nav.tsx",
    // PILL_ON and PILL_OFF: which days an offer runs, toggled.
    "components/offer-editor-fields.tsx",
];

test("no link or element is hand-styled to look like a button", () => {
    const offenders: string[] = [];

    for (const path of pages) {
        if (path.startsWith("components/ui/") || NOT_BUTTONS.includes(path)) continue;

        const text = readFileSync(path, "utf8");

        for (const match of text.matchAll(/<(a|Link|button)\b/g)) {
            const end = tagEnd(text, match.index + match[0].length);
            if (end < 0) continue;

            const attrs = text.slice(match.index + match[0].length, end);
            const value = classNameLiterals(attrs).join(" ");
            if (!value.trim()) continue;

            // A pill: round, filled or firmly bordered, and tall enough
            // to be pressed. That is a button, whatever its tag.
            //
            // The fill can arrive as a style prop rather than a class --
            // a place's page paints its buttons in the business's own
            // colour, which is data. Three of those sat here unseen
            // because the test only ever looked at classes.
            const round = /\brounded-full\b/.test(value);
            const painted = /style=\{\{[^}]*\b(background|backgroundColor)\b/.test(attrs);
            const filled = /\bbg-[a-z[]/.test(value) || /\bborder-2\b/.test(value) || painted;
            const tall = /\b(h-\d|min-h-|size-\d)/.test(value);

            if (round && filled && tall) {
                const line = text.slice(0, match.index).split("\n").length;
                offenders.push(`${path}:${line} <${match[1]}>`);
            }
        }
    }

    assert.deepEqual(
        offenders,
        [],
        `use <Button render={<Link … />} nativeButton={false}> instead:\n${offenders.join("\n")}`,
    );
});

// A pill hidden in a constant is still a pill.
//
// app/(marketing)/prelaunch-home.tsx kept one in `const BUTTON = "..."`
// and spread it across five links. The tag's own className said only
// `${BUTTON} bg-brand-ink`, so the test above saw nothing -- and five of
// the home page's buttons sat outside the component for a whole
// migration.
test("no module constant is a button in disguise", () => {
    const offenders: string[] = [];

    for (const path of pages) {
        if (path.startsWith("components/ui/") || NOT_BUTTONS.includes(path)) continue;

        const text = readFileSync(path, "utf8");

        for (const match of text.matchAll(/^\s*const\s+\w+\s*=\s*[`"]([^`"]*)[`"]/gm)) {
            const value = match[1];
            const round = /\brounded-full\b/.test(value);
            const tall = /\b(h-\d|min-h-|size-\d)/.test(value);
            const shaped = /\b(px-|font-|bg-|border-2)/.test(value);

            if (round && tall && shaped) {
                const line = text.slice(0, match.index).split("\n").length;
                offenders.push(`${path}:${line}`);
            }
        }
    }

    assert.deepEqual(
        offenders,
        [],
        `a shared pill is a Button with a variant, not a string:\n${offenders.join("\n")}`,
    );
});

// The allow-list is a list of exceptions, not a place to put things. If a
// file on it stops having a pill in it, it comes off.
test("every file on the allow-list still needs to be", () => {
    const idle = NOT_BUTTONS.filter((path) => {
        const text = readFileSync(path, "utf8");
        return !/rounded-full/.test(text);
    });

    assert.deepEqual(idle, [], `these no longer hand-style anything and can come off the list:\n${idle.join("\n")}`);
});

// A raw <button> that never used the component at all.
//
// Everything above polices <Button> usages and links drawn to look like
// one. It missed a third thing: a plain <button> with the house look
// written into its className by hand, which never touches the
// component and so never trips a rule about it.
//
// page-editor.tsx had four of them -- PILL, GO, NUDGE and QUIET_LINK --
// and 31 buttons on the My page tab came out at 42px and 30px against
// a floor of 44. The test passed throughout.
//
// So: a <button> may not write a height, a radius, a border, a
// background or a font into its class. The real exceptions are already
// listed in NOT_BUTTONS and STATEFUL above.
// Two real exceptions, each a shape no variant has.
const NOT_PILLS = new Set([
    // The clear (x) inside the location search's own field. A 44px
    // Button in there would be taller than the input it sits in.
    "components/location-search.tsx",
    // An offer starter: a card you press, with a headline and a line
    // under it. Mockup 191 has no card face, and the business picker
    // on /business/dashboard is the same shape as a link.
    "components/offer-starters.tsx",
    // Sign out, at the foot of the one avatar menu (mockup 211). It
    // is a row the height and shape of the links above it -- 48px, a
    // 12px radius, an icon then a label -- and a pill in that column
    // would be the only one. The avatar itself is in the same file:
    // 52px, a lime ring round a cream circle, with the unread dot on
    // its edge, and no variant expresses "the menu is open".
    "components/site/avatar-menu.tsx",
]);

test("a raw <button> does not draw itself like one of ours", () => {
    // What a hand-rolled button of ours looks like: a pill, a fixed
    // height, a background or the heading face. min-h-11 on its own is
    // not here -- a plain underlined text button at 44px breaks
    // nothing, and the rule is about the house look and the 44px
    // floor.
    const drawn = /h-\[\d+px\]|rounded-full|rounded-\[\d+px\]|rounded-xl|border-2 |bg-\[#|bg-brand-(?:ink|paper|accent)|font-heading/;
    const offenders: string[] = [];

    for (const path of pages) {
        if (NOT_BUTTONS.includes(path) || STATEFUL.has(path) || NOT_PILLS.has(path)) continue;

        const src = readFileSync(path, "utf8");
        const lines = src.split("\n");

        for (const [index, line] of lines.entries()) {
            if (!/<button\b/.test(line)) continue;

            // The tag's own attributes, which may run over a few lines.
            const tag = lines.slice(index, index + 14).join(" ");

            // A switch, a radio or a tab is not a button wearing the
            // house look: DESIGN.md lists those as the real
            // exceptions, and each draws the state it is in.
            if (/role="(?:switch|radio|tab|checkbox)"/.test(tag)) continue;

            // aria-current="page" is a tab saying which one you are
            // looking at, whatever its role attribute says.
            if (/aria-current=/.test(tag)) continue;

            // aria-pressed is a chip showing whether it is on: the day
            // toggles and the period pills. Same exception as a tab.
            if (/aria-pressed=/.test(tag)) continue;
            const className = tag.match(/className=\{?[`"']([^`"']*)/)?.[1] ?? "";

            // A class held in a constant: follow it.
            const named = tag.match(/className=\{(?:`\$\{)?([A-Z_][A-Z_0-9]*)/)?.[1];
            const constant = named
                ? (src.match(new RegExp(`const ${named} =\\s*\\n?\\s*"([^"]*)"`))?.[1] ?? "")
                : "";

            if (drawn.test(className) || drawn.test(constant)) {
                offenders.push(`${path}:${index + 1}`);
            }
        }
    }

    assert.deepEqual(
        offenders,
        [],
        "These are buttons drawn by hand. Use components/ui/button.tsx, "
            + `whose smallest size is 44px:\n${offenders.join("\n")}`,
    );
});

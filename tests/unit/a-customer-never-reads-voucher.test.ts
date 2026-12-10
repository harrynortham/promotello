import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

// "offer" is the word a customer reads; "voucher" is what the
// database calls the row they hold (docs/VOICE.md's table: offer,
// not promotion, deal or voucher).
//
// The two had drifted apart badly. The avatar menu, the tab bar and
// the account email all said "My vouchers" while the page itself was
// titled "Your offers", two page titles said "Used vouchers" and
// "Expired vouchers", and the help page told people to open a menu
// row by a name nothing used. Worse, an error on the offer page sent
// them to "My vouchers" to check -- a row that does not exist.

// Where a customer reads -- and, since 10 December, where a business,
// an admin or somebody serving behind a counter reads too: the word
// is "offer" for all of them, and "voucher" is only what the database
// calls the row.
// The components are named one by one rather than the whole folder:
// components/ also holds the business's marketing pages and the
// illustrations on them, where "Scan-to-redeem vouchers" is being
// said to an owner about their own tools. A new piece of the
// customer's chrome belongs on this list.
const CUSTOMER_FACING = [
    "app/dashboard",
    "app/me",
    "app/follow",
    "app/stamp-card",
    "components/site",
    "components/cards",
    "components/dashboard-nav.tsx",
    "components/place-row.tsx",
    "components/stamp-card.tsx",
    "components/live-stamp-card.tsx",
    // The business's own screens, the admin's, and the one sheet of
    // A4 somebody keeps by the counter.
    "app/(business)",
    "app/admin",
    "app/staff-guide",
    "app/redeem",
    "app/(marketing)/faq",
    "app/(marketing)/help",
    "components/business-marketing.tsx",
    "components/business-period-summary.tsx",
    "components/product-visuals.tsx",
    "components/scan-voucher-illustration.tsx",
];

// Files whose whole job is that row. The word is in their names, in
// their types and in the columns they read.
const THE_ROW_ITSELF = /voucher-(card|list|status)\.tsx?$/;

function filesIn(dir: string): string[] {
    if (/\.tsx?$/.test(dir)) return existsSync(dir) ? [dir] : [];

    return existsSync(dir)
        ? readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
            entry.isDirectory()
                ? filesIn(join(dir, entry.name))
                : /\.tsx?$/.test(entry.name)
                  ? [join(dir, entry.name)]
                  : [],
        )
        : [];
}

// Prose, not an identifier: something in quotes with a space in it.
const SENTENCES = /"([^"\\\n]{0,200}? [^"\\\n]{0,200}?)"/g;

function sentencesSaying(code: string, word: RegExp) {
    // Comments explain why the row is called what it is; they are not
    // read by anybody but us.
    const withoutComments = code
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");

    return [...withoutComments.matchAll(SENTENCES)]
        .map((found) => found[1])
        .filter((said) => word.test(said));
}

test("no customer-facing page says voucher", () => {
    for (const dir of CUSTOMER_FACING) {
        for (const file of filesIn(dir)) {
            if (THE_ROW_ITSELF.test(file)) continue;

            const said = sentencesSaying(readFileSync(file, "utf8"), /voucher/i);

            assert.deepEqual(said, [], `${file} says voucher to a customer`);
        }
    }
});

// The customer's half of lib/notifications.ts. The business's half
// is in the same file and keeps the word: an owner reads "Customers
// can claim it now" about their own offer, and claims left is the
// number on the offer.
const CUSTOMER_NOTIFICATIONS = [
    "voucherExpiring",
    "voucherUsed",
    "voucherIssued",
    "rewardReady",
    "newStampCardCard",
    "rewardGiven",
    "newOfferFromFollowed",
    "followedBusinessClosed",
];

test("nor the notifications a customer gets", () => {
    const all = readFileSync("lib/notifications.ts", "utf8");

    for (const name of CUSTOMER_NOTIFICATIONS) {
        const at = all.indexOf(`export function ${name}`);

        assert.notEqual(at, -1, `${name} is not in lib/notifications.ts any more`);

        // Up to the next exported builder.
        const next = all.indexOf("\nexport function ", at + 1);
        const one = all.slice(at, next === -1 ? undefined : next);

        assert.deepEqual(sentencesSaying(one, /voucher/i), [], `${name} says voucher to a customer`);
    }
});

test("nor the emails a customer gets", () => {
    const emails = readFileSync("lib/account-emails.ts", "utf8");

    // The team invitation in this same file is read by staff, who do
    // redeem vouchers; this is the customer's welcome.
    const welcome = emails.slice(emails.indexOf("export function welcomeEmail"));

    assert.deepEqual(sentencesSaying(welcome, /voucher/i), []);
});

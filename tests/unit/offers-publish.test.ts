import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// An offer goes up when the shop presses publish
// (20270401090000). These are the three things that have to agree,
// and they live in three different places -- a policy, a trigger and
// a form -- so a change to one of them should fail here rather than
// quietly put the queue back.
const MIGRATION = readFileSync(
    "supabase/migrations/20270401090000_an_offer_goes_up_when_you_press_publish.sql",
    "utf8",
);

const NEW_OFFER_FORM = readFileSync(
    "app/(business)/business/(business-dashboard)/[businessId]/offers/new/new-offer-form.tsx",
    "utf8",
);

const EDIT_FORM = readFileSync(
    "app/(business)/business/(business-dashboard)/[businessId]/offers/[offerId]/edit/edit-offer-form.tsx",
    "utf8",
);

// The insert policy was the real gate: it required 'pending', so the
// database refused a live offer whatever the form asked for.
test("the insert policy lets a business publish", () => {
    const policy = MIGRATION.slice(MIGRATION.indexOf("create policy offers_insert_admins"));

    assert.match(policy, /approval_status = 'approved'/);
    assert.doesNotMatch(policy.slice(0, policy.indexOf(");")), /approval_status = 'pending'/);
});

test("the form agrees with the policy", () => {
    assert.match(NEW_OFFER_FORM, /approval_status: "approved"/);
    assert.doesNotMatch(NEW_OFFER_FORM, /approval_status: "pending"/);
});

// The edit used to withhold the rewritten words and leave the old
// ones in front of customers until somebody here answered.
test("an edit saves every field rather than holding some back", () => {
    // One update with the whole row. The editor no longer carries a
    // picture (mockup 57), so the row is all there is to save.
    assert.match(EDIT_FORM, /\.update\(row\)/);
    assert.doesNotMatch(EDIT_FORM, /submit_offer_edit/);
    assert.doesNotMatch(EDIT_FORM, /offer_edits/);
});

test("a rewrite still sends a notice", () => {
    assert.match(EDIT_FORM, /tellUsTheOfferChanged\(offerId\)/);
});

// Suspension is a different path and has to survive: it is the only
// way to pull something now that nothing is held back first.
test("the trigger records the change instead of un-publishing", () => {
    const trigger = MIGRATION.slice(MIGRATION.indexOf("require_review_of_edited_offer"));

    assert.match(trigger, /materially_edited_at/);
    assert.doesNotMatch(trigger, /new\.approval_status := 'pending'/);
});

test("business approval is untouched", () => {
    assert.doesNotMatch(MIGRATION, /businesses/);
});

// A platform admin on the local stack, so the admin can be walked
// through while it is being built.
//
// Local only, and it says so: it refuses to run against anything but
// a 127.0.0.1 Supabase, because creating a confirmed user with a
// known password is a thing you only ever want on your own machine.
//
// The password lives in .env.local beside the keys rather than in a
// chat log or a commit. Run: node --env-file=.env.local scripts/dev-admin.mjs

import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

if (!/127\.0\.0\.1|localhost/.test(url)) {
    console.error(`Refusing to run: ${url} is not a local Supabase.`);
    process.exit(1);
}

const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
});

const email = process.env.DEV_ADMIN_EMAIL ?? "dev-admin@promotello.test";
const env = readFileSync(".env.local", "utf8");
const existing = /^DEV_ADMIN_PASSWORD=(.*)$/m.exec(env)?.[1];
const password = existing || randomBytes(18).toString("base64url");

const { data: list } = await db.auth.admin.listUsers({ perPage: 200 });
let user = list?.users?.find((one) => one.email === email);

if (user) {
    await db.auth.admin.updateUserById(user.id, { password, email_confirm: true });
} else {
    const { data, error } = await db.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: "Dev Admin" },
    });

    if (error) {
        console.error(error.message);
        process.exit(1);
    }

    user = data.user;
}

await db.from("platform_admins").upsert({ user_id: user.id });

if (!existing) {
    appendFileSync(".env.local", `\nDEV_ADMIN_EMAIL=${email}\nDEV_ADMIN_PASSWORD=${password}\n`);
}

console.log(`${email} is a platform admin. The password is in .env.local as DEV_ADMIN_PASSWORD.`);

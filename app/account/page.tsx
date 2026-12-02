import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/utils/supabase/server";
import { AccountGoTo } from "@/components/account-settings-nav";

import ProfileForm from "./profile/profile-form";
import SecurityForm from "./security/security-form";

// "You" (mockups 136 and 139).
//
// One page where there were three: the account home, /account/profile
// and /account/security. Three cards -- Your photo, About you, How you
// sign in -- and nothing that needed a second page to hold it.

export const metadata = {
    title: "You",
};

function readText(value: unknown) {
    return typeof value === "string" ? value : "";
}

async function You() {
    await connection();

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const { data: birthday } = await supabase
        .from("customer_birthdays")
        .select("birth_month, birth_day")
        .eq("user_id", user.id)
        .maybeSingle();

    // "email" is the code we send them; "google" / "apple" are social
    // sign-ins, which the sign-in card has to account for.
    const providers = (user.app_metadata.providers ?? []) as string[];

    return (
        <>
            <ProfileForm
                key={user.id}
                initialProfile={{
                    name:
                        readText(user.user_metadata.full_name) ||
                        readText(user.user_metadata.name),
                    city: readText(user.user_metadata.city),
                    avatarPath: readText(user.user_metadata.avatar_path),
                    email: user.email ?? "",
                    birthMonth: birthday?.birth_month ?? null,
                    birthDay: birthday?.birth_day ?? null,
                }}
            />

            <SecurityForm
                email={user.email ?? ""}
                pendingEmail={user.new_email ?? ""}
                socialProviders={providers.filter((provider) => provider !== "email")}
            />

            {/* On a phone the rail's "Go to" sits here instead, under
                the person's own details rather than above them. */}
            <AccountGoTo />
        </>
    );
}

function YouLoading() {
    return (
        <div role="status" aria-label="Loading your details" className="flex flex-col gap-[18px]">
            <Skeleton className="h-[188px] rounded-[22px]" />
            <Skeleton className="h-[380px] rounded-[22px]" />
            <Skeleton className="h-[300px] rounded-[22px]" />
        </div>
    );
}

export default function AccountYouPage() {
    return (
        <div className="flex flex-col gap-[18px]">
            <header className="flex flex-col gap-1.5">
                <h1 className="m-0 font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                    You
                </h1>

                <p className="m-0 max-w-[620px] text-[17px] leading-[1.5] text-[#4F4A42]">
                    This is you everywhere on Promotello, whether you&apos;re running a place or
                    collecting stamps.
                </p>
            </header>

            <Suspense fallback={<YouLoading />}>
                <You />
            </Suspense>
        </div>
    );
}

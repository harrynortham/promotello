import Link from "next/link";

import { Suspense } from "react";
import { connection } from "next/server";

import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/utils/supabase/server";
import type { DeletionOutcome } from "./actions";
import { DeleteAccount } from "./delete-account";


async function DeleteAccountSection() {
    await connection();

    const supabase = await createClient();
    const { data } = await supabase.rpc("account_deletion_check");

    return <DeleteAccount outcomes={(data ?? []) as DeletionOutcome[]} />;
}

export default function AccountPrivacyPage() {
    return (
        <section className="flex flex-col gap-[18px]">
            <header className="flex flex-col gap-1.5">
                <h1 className="m-0 font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                    Privacy and data
                </h1>

                <p className="m-0 max-w-[620px] text-[17px] leading-[1.5] text-[#4F4A42]">
                    What we hold about you, how to get a copy, and how to leave.
                </p>
            </header>

            <Card className="gap-4 rounded-[22px] border-2 border-[#151412] bg-white shadow-none [--card-spacing:24px]">
                <CardHeader>

                    <CardTitle className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">Get a copy of your data</CardTitle>

                    <CardDescription className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                        Everything tied to your account, sent to you.
                    </CardDescription>
                </CardHeader>

                <CardContent className="flex flex-col items-start gap-4">

                    <p className="m-0 text-[14px] leading-[1.5] text-[#4F4A42]">
                        We answer from the support inbox. Write from your account
                        email, and don&rsquo;t send sign-in or voucher codes. We may
                        check it&rsquo;s you first.
                    </p>

                    <Button
                        size="lg"
                        variant="outline"
                        className="min-h-[50px] self-start rounded-full border-2 border-[#151412] bg-transparent px-6 font-heading text-[16px] font-extrabold text-[#151412]"
                        render={<Link href="/contact" />}
                        nativeButton={false}
                    >
                        Ask for my data
                    </Button>
                </CardContent>
            </Card>

            <Card className="gap-4 rounded-[22px] border-2 border-[#151412] bg-white shadow-none [--card-spacing:24px]">
                <CardHeader>

                    <CardTitle className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">How we handle your data</CardTitle>

                    <CardDescription className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                        One account covers you as a customer and as someone running a
                        place. Each place&rsquo;s own details live in its dashboard.
                    </CardDescription>
                </CardHeader>

                <CardContent className="flex flex-wrap gap-3">
                    <Button
                        render={<Link href="/legal/privacy" />}
                        nativeButton={false}
                        variant="outline"
                        className="min-h-12 rounded-full border-2 border-[#151412] bg-transparent px-5 text-[16px] font-semibold text-[#151412]"
                    >
                        Privacy policy
                    </Button>

                    <Button
                        render={<Link href="/legal/cookies" />}
                        nativeButton={false}
                        variant="outline"
                        className="min-h-12 rounded-full border-2 border-[#151412] bg-transparent px-5 text-[16px] font-semibold text-[#151412]"
                    >
                        Cookie policy
                    </Button>
                </CardContent>
            </Card>

            <Card className="gap-4 rounded-[22px] border-2 border-[#151412] bg-white shadow-none [--card-spacing:24px]">
                <CardHeader>

                    <CardTitle className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">Delete your account</CardTitle>

                    <CardDescription className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                        For good. This can&rsquo;t be undone.
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <Suspense fallback={<Skeleton className="h-40 rounded-xl" />}>
                        <DeleteAccountSection />
                    </Suspense>
                </CardContent>
            </Card>
        </section>
    );
}
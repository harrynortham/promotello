import Link from "next/link";
import {
    FiArrowRight,
    FiDownload,
    FiFileText,
    FiShield,
    FiTrash2,
    } from "react-icons/fi";

import { Suspense } from "react";
import { connection } from "next/server";

import { Badge } from "@/components/ui/badge";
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
                    <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-muted">
                        <FiDownload
                            aria-hidden="true"
                            className="size-5"
                        />
                    </div>

                    <CardTitle className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">Get a copy of your data</CardTitle>

                    <CardDescription className="m-0 text-[15px] leading-[1.5] text-[#4F4A42]">
                        Everything tied to your account, sent to you.
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-5">
                    <Badge variant="secondary">
                        Handled through support
                    </Badge>

                    <p className="text-sm leading-7 text-muted-foreground">
                        We answer from the support inbox. Write from your account
                        email, and don&rsquo;t send sign-in or voucher codes. We may
                        check it&rsquo;s you first.
                    </p>

                    <Button
                        size="lg"
                        render={<Link href="/contact" />}
                        nativeButton={false}
                        variant="outline"
                    >
                        Ask for my data
                        <FiArrowRight aria-hidden="true" />
                    </Button>
                </CardContent>
            </Card>

            <Card className="gap-4 rounded-[22px] border-2 border-[#151412] bg-white shadow-none [--card-spacing:24px]">
                <CardHeader>
                    <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-background">
                        <FiShield
                            aria-hidden="true"
                            className="size-5"
                        />
                    </div>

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
                        size="sm"
                    >
                        Privacy policy
                    </Button>

                    <Button
                        render={<Link href="/legal/cookies" />}
                        nativeButton={false}
                        variant="outline"
                        size="sm"
                    >
                        Cookie policy
                    </Button>
                </CardContent>
            </Card>

            <Card className="rounded-xl border-destructive/25 shadow-none">
                <CardHeader>
                    <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                        <FiTrash2
                            aria-hidden="true"
                            className="size-5"
                        />
                    </div>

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
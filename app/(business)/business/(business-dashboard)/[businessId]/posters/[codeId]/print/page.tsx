import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { posterSize } from "@/lib/poster-sizes";
import { PrintIt } from "../../print-it";
import { PosterActionLoading } from "@/components/dashboard-skeletons";
import { loadPoster } from "../poster-data";

// Mockup 102, reached again from the list: "Print it again".

type PageProps = {
    params: Promise<{ businessId: string; codeId: string }>;
    searchParams: Promise<{ size?: string }>;
};

async function PrintItAgainPage({ params, searchParams }: PageProps) {
    await connection();
    const [{ businessId, codeId }, { size }] = await Promise.all([params, searchParams]);
    const poster = await loadPoster(businessId, codeId);

    if (!poster) notFound();

    return (
        <PrintIt
            name={poster.label}
            codeId={codeId}
            businessId={businessId}
            size={posterSize(size ?? poster.poster_size).value}
        />
    );
}

export default function Page(props: PageProps) {
    return (
        <Suspense fallback={<PosterActionLoading rows={3} />}>
            <PrintItAgainPage {...props} />
        </Suspense>
    );
}

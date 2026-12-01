import { connection } from "next/server";
import { notFound } from "next/navigation";
import { posterSize } from "@/lib/poster-sizes";
import { PrintIt } from "../../print-it";
import { loadPoster } from "../poster-data";

// Mockup 102, reached again from the list: "Print it again".

type PageProps = {
    params: Promise<{ businessId: string; codeId: string }>;
    searchParams: Promise<{ size?: string }>;
};

export default async function PrintItAgainPage({ params, searchParams }: PageProps) {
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

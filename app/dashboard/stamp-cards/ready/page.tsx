import type { Metadata } from "next";

import { StampCardGroupPage } from "../group-page";

export const metadata: Metadata = {
    title: "Stamp cards ready to claim",
};

export default function Page(props: { searchParams: Promise<{ show?: string }> }) {
    return <StampCardGroupPage group="ready" {...props} />;
}

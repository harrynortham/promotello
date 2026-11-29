import { Suspense } from "react"

import { MarketingFooter } from "@/components/site/footers"
import { MarketingHeader } from "@/components/site/headers"

// The public site: the home page and every marketing page, which are
// served at the top level rather than under /business. One header and
// one footer across the lot.
export default function MarketingLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return <div className="flex flex-col min-h-dvh">
        <Suspense fallback={<header className="sticky top-0 z-50 h-20 bg-background/95 backdrop-blur-md" />}>
            <MarketingHeader />
        </Suspense>
        {children}
        <MarketingFooter />
    </div>
}

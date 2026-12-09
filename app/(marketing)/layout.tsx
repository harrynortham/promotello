import { Suspense } from "react"

import { PublicFooter } from "@/components/site/public-footer"
import { PublicHeader } from "@/components/site/public-header"

// The public site: the home page and every marketing page, which are
// served at the top level rather than under /business. One header and
// one footer across the lot.
export default function MarketingLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return <div className="flex flex-col min-h-dvh">
        {/* The stand-in has to be the colour the header will be,
            or the page opens cream and turns dark as the real one
            arrives. Every marketing page is on ink while the
            directory is off; /waitlist is the one that is not, and
            it is better for that one to settle than for the other
            ten to flash. */}
        <Suspense fallback={<header className="sticky top-0 z-50 h-20 bg-brand-ink/95 backdrop-blur-md" />}>
            <PublicHeader />
        </Suspense>
        {children}
        {/* Which footer a page gets is decided from its address, and
            reading the address is what stops a page being prerendered
            unless it streams (the header above has the same boundary
            for the same reason). The fallback is nothing rather than a
            band of the wrong height: the two footers are not the same
            size, and there is no content below this to be pushed. */}
        <Suspense fallback={null}>
            <PublicFooter />
        </Suspense>
    </div>
}

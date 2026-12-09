import { Suspense } from "react";

import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";

// A place's page (`/@handle`) under the customer header: mockup 207 on a
// phone signed out, 208 on a desktop signed in.
//
// It goes here rather than in components/place-page.tsx because the
// business dashboard draws that same component as a preview of a place's
// own page, and the brief for 206 is that the business dashboard keeps
// its own header. A layout only wraps what is served at this address.
//
// There are no tabs at the foot of a place's page -- those belong to the
// customer area -- so CustomerNav is not here.
// LayoutProps<"/bio/[handle]"> is what the rest of the app writes, but
// Next only adds a path to LayoutRoutes once it has generated types for
// it, and a fresh layout is not there until the next build -- so this
// one names the prop it actually takes.
export default function PlacePageLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col bg-brand-paper text-brand-ink">
            {/* Ink and the height it will be, so the page does not open
                with a cream gap (mockup 206, scenario 5). */}
            <Suspense fallback={<div className="h-16 bg-brand-ink lg:h-[76px]" />}>
                <CustomerHeader />
            </Suspense>

            {children}

            {/* The public version: somebody reading a place's page may
                run one themselves and not know this exists. */}
            <CustomerFooter variant="public" />
        </div>
    );
}

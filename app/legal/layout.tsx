
import { MarketingFooter } from "@/components/site/footers";
import { MarketingHeader } from "@/components/site/headers";

// docs/restyle/mockups/32-legal-page.html.
//
// It had a header and footer of its own, which is how it came to be
// pointing at /business after that became a redirect. The site has
// one header and one footer now, and this uses them.

export default function LegalLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col bg-brand-ink text-brand-paper">
            <MarketingHeader />

            <main className="flex-1 px-5 pb-16 pt-6">
                {/* Mockup 32 pads outside the 1120 column, so the
                    column is a full 1120 wide; this padded inwards to
                    1080. The 32px gap between the breadcrumb, the
                    card and the pills is the mockup's too. */}
                <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-8">
                    {/* The breadcrumb, the card and the pills are one
                        piece in the mockup, and only the page knows
                        its own name, so the document draws all three.
                        The layout is the ink behind them. */}
                    {children}
                </div>
            </main>

            <MarketingFooter />
        </div>
    );
}

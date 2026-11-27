import { MarketingFooter } from "@/components/site/footers";
import { MarketingHeader } from "@/components/site/headers";

// The blog is for business owners, so it uses the business site's header
// (with "Get started") and footer.
export default function BlogLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col bg-brand-ink text-brand-paper">
            <MarketingHeader />
            {children}
            <MarketingFooter />
        </div>
    );
}

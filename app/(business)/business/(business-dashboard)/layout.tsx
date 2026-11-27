import type { Metadata } from "next";

// Signed-in area: keep it out of search results.
export const metadata: Metadata = {
    robots: { index: false, follow: false },
};

// No site header here: the dashboard's own rail carries the wordmark,
// the shop, the navigation and the account menu
// (docs/restyle/mockups/84 to 86). BusinessAppHeader stays for the
// screens outside this group that still use it, such as /stamp.
//
// No AppFooter either -- mockups 82 and 83 put it inside the More
// tab on a phone and give the desktop one line, which is a change to
// that component rather than a wrapper here.
export default function BusinessDashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <div className="flex min-h-dvh flex-col">{children}</div>;
}

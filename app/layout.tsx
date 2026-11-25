import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { ForgetAnalyticsCookies } from "@/components/forget-analytics-cookies";
import { siteDescription, siteName, siteUrl } from "@/lib/site";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Display only, so just the weights the headings use.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["700", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${siteName} · Local offers from businesses near you`,
    template: `%s | ${siteName}`,
  },
  description: siteDescription,
  applicationName: siteName,
  openGraph: {
    type: "website",
    siteName,
    locale: "en_GB",
    title: siteName,
    description: siteDescription,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${bricolage.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="font-sans">
        {children}
        {/* Counts page views without cookies and without following
            anyone between sites, which is why there is nothing to ask
            about. Named in the privacy policy as a processor.

            Don't call its identify(): that is the one thing in the
            script that writes to local storage, and both policies say
            nothing is kept on the visitor's device. */}
        <Analytics />
        {/* How fast pages actually are for the people using them, from
            the browser's own timing APIs. Named in the privacy policy
            with what each measurement carries. */}
        <SpeedInsights />
        <ForgetAnalyticsCookies />
      </body>
    </html>
  );
}

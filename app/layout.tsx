import type { Metadata } from "next";
import { SiteShell } from "@/components/site-shell";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.gridunfurl.workers.dev";
// Search engine ownership checks: paste only the code from Search Console / Bing Webmaster Tools
// into these Cloudflare build variables, then redeploy.
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  ...(googleVerification || bingVerification
    ? {
        verification: {
          ...(googleVerification ? { google: googleVerification } : {}),
          ...(bingVerification ? { other: { "msvalidate.01": bingVerification } } : {}),
        },
      }
    : {}),
  icons: { icon: "/favicon.svg" },
  title: {
    default: "GridUnfurl — Free office automations, right in your browser",
    template: "%s | GridUnfurl",
  },
  description: "Free spreadsheet and office automations. Your files stay on your device.",
  applicationName: "GridUnfurl",
  openGraph: {
    title: "GridUnfurl",
    description: "Free office automations that keep your files on your device.",
    url: siteUrl,
    siteName: "GridUnfurl",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        {/* On a reload, start at the top of the page instead of where you were. Back/forward keeps its position. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var n=performance.getEntriesByType("navigation")[0];if(n&&n.type==="reload"){history.scrollRestoration="manual";window.scrollTo(0,0);addEventListener("load",function(){window.scrollTo(0,0);setTimeout(function(){history.scrollRestoration="auto"},0)})}}catch(e){}`,
          }}
        />
      </head>
      <body><SiteShell>{children}</SiteShell></body>
    </html>
  );
}

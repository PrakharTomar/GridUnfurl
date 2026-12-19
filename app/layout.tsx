import type { Metadata } from "next";
import { SiteShell } from "@/components/site-shell";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gridunfurl.tomarprakhar8650.workers.dev";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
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
      <body><SiteShell>{children}</SiteShell></body>
    </html>
  );
}

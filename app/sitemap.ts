import type { MetadataRoute } from "next";
import { categories, tools } from "@/tools/registry";

export const dynamic = "force-static";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gridunfurl.pages.dev";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages = ["", "/about", "/privacy", "/terms", "/request"].map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified: new Date("2026-12-06"),
  }));
  const categoryPages = categories.map((category) => ({
    url: `${siteUrl}/category/${category.slug}`,
    lastModified: new Date("2026-12-06"),
  }));
  const toolPages = tools.map((tool) => ({
    url: `${siteUrl}/tools/${tool.slug}`,
    lastModified: new Date("2026-12-06"),
  }));

  return [...staticPages, ...categoryPages, ...toolPages];
}

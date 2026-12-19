import type { MetadataRoute } from "next";
import { guides } from "@/guides/content";
import { populatedCategories, tools } from "@/tools/registry";

export const dynamic = "force-static";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gridunfurl.tomarprakhar8650.workers.dev";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages = ["", "/guides", "/about", "/privacy", "/terms", "/request"].map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified: new Date("2026-12-06"),
  }));
  const categoryPages = populatedCategories.map((category) => ({
    url: `${siteUrl}/category/${category.slug}`,
    lastModified: new Date("2026-12-06"),
  }));
  const toolPages = tools.map((tool) => ({
    url: `${siteUrl}/tools/${tool.slug}`,
    lastModified: new Date("2026-12-06"),
  }));

  const guidePages = guides.map((guide) => ({
    url: `${siteUrl}/guides/${guide.slug}`,
    lastModified: new Date("2026-12-19"),
  }));

  return [...staticPages, ...categoryPages, ...toolPages, ...guidePages];
}

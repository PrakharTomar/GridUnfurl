import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { ToolIcon } from "@/components/tool-icon";
import { guides } from "@/guides/content";
import { populatedCategories, tools } from "@/tools/registry";

export const metadata: Metadata = {
  title: "Guides",
  description: "Step-by-step guides for everyday spreadsheet and email jobs: matching lists, removing duplicates, mail merges, PDF tables and more.",
  alternates: { canonical: "/guides" },
};

export default function GuidesPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <p className="eyebrow flex items-center gap-1.5"><BookOpen size={14} /> Guides</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">How to get it done</h1>
      <p className="mt-2 max-w-2xl text-base leading-7 text-slate-600">Short, plain guides for the spreadsheet and email jobs that eat your week, with the manual way and the one-click way.</p>
      <div className="mt-10 space-y-10">
        {populatedCategories.map((category) => {
          const list = guides.filter((guide) => tools.find((tool) => tool.slug === guide.toolSlug)?.category === category.slug);
          if (list.length === 0) return null;
          return (
            <section key={category.slug}>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">{category.label}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {list.map((guide, index) => (
                  <Link
                    className="panel group animate-fade-up flex items-start gap-3 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-600/5"
                    href={`/guides/${guide.slug}`}
                    key={guide.slug}
                    style={{ "--delay": `${index * 50}ms` } as React.CSSProperties}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white"><ToolIcon size={18} slug={guide.toolSlug} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold leading-snug text-slate-900">{guide.title}</span>
                      <span className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Clock size={12} /> {guide.readMinutes} min read</span>
                    </span>
                    <ArrowRight className="mt-1 shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-600" size={16} />
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

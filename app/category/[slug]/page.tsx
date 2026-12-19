import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import { ToolCard } from "@/components/tool-card";
import { populatedCategories, getCategory, getToolsByCategory } from "@/tools/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return populatedCategories.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategory(slug);
  return category
    ? { title: category.label, description: `${category.description} Explore free browser-based ${category.label.toLowerCase()} tools from GridUnfurl.` }
    : {};
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();
  const categoryTools = getToolsByCategory(slug);

  return (
    <div className="mx-auto max-w-5xl">
      <Link className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-blue-700" href="/"><ArrowLeft size={14} /> All tools</Link>
      <div className="mt-8 max-w-2xl">
        <p className="eyebrow">Tool category</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{category.label}</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">{category.description}</p>
      </div>
      {categoryTools.length > 0 ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{categoryTools.map((tool, index) => <ToolCard index={index} key={tool.slug} tool={tool} />)}</div>
      ) : (
        <div className="panel mt-8 max-w-2xl p-7">
          <h2 className="text-base font-bold text-slate-900">More tools are on the way</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Have a repetitive task in mind? Tell us what you’d like to automate, and we’ll add it to the request list.</p>
          <Link className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-800" href="/request">Request an automation <ArrowRight size={15} /></Link>
        </div>
      )}
    </div>
  );
}

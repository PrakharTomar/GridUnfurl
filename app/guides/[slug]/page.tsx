import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Clock, Lightbulb, Wrench } from "lucide-react";
import { ToolDemo, hasToolDemo } from "@/components/tool-demo";
import { ToolIcon } from "@/components/tool-icon";
import { buttonProps } from "@/components/ui/button";
import { getGuide, guides } from "@/guides/content";
import { tools } from "@/tools/registry";

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return {};
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: `/guides/${guide.slug}` },
    openGraph: { title: guide.title, description: guide.description, type: "article" },
  };
}

export default async function GuideRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  const tool = guide && tools.find((item) => item.slug === guide.toolSlug);
  if (!guide || !tool) notFound();
  const isTemplate = tool.delivery === "sheets-template";
  const others = guides.filter((item) => item.slug !== guide.slug).slice(0, 4);
  const schema = [
    { "@context": "https://schema.org", "@type": "Article", headline: guide.title, description: guide.description },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: guide.faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
    },
  ];
  const toolCta = (
    <Link {...buttonProps("primary", "h-11 px-5")} href={`/tools/${tool.slug}`}>
      {isTemplate ? "Get the free template" : `Open ${tool.title}`} <ArrowRight size={16} />
    </Link>
  );

  return (
    <article className="mx-auto max-w-3xl">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <Link className="focus-ring inline-flex items-center gap-1 rounded hover:text-blue-700" href="/guides"><ArrowLeft size={13} /> All guides</Link>
      </nav>
      <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-slate-950 sm:text-4xl">{guide.title}</h1>
      <p className="mt-3 flex items-center gap-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1"><Clock size={13} /> {guide.readMinutes} min read</span>
        <span className="inline-flex items-center gap-1"><ToolIcon size={13} slug={tool.slug} /> Uses {tool.title}</span>
      </p>
      <p className="mt-5 text-base leading-7 text-slate-700">{guide.intro}</p>

      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
        <p className="flex-1 text-sm text-slate-700"><b className="text-slate-900">Short version:</b> {tool.oneLineResult} {isTemplate ? "Free, runs in your own Google account." : "Free, and your file never leaves your device."}</p>
        {toolCta}
      </div>

      {hasToolDemo(tool.slug) && <div className="mt-8"><ToolDemo slug={tool.slug} /></div>}

      <section className="mt-10">
        <h2 className="text-xl font-bold text-slate-900">Useful for</h2>
        <ul className="mt-3 space-y-2">
          {guide.useFor.map((item) => <li className="flex gap-2 text-sm leading-6 text-slate-700" key={item}><Check className="mt-1 shrink-0 text-emerald-600" size={15} />{item}</li>)}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold text-slate-900">Step by step</h2>
        <ol className="mt-5 space-y-0">
          {guide.steps.map((step, index) => (
            <li className="relative flex gap-4 pb-6 last:pb-0" key={step.title}>
              {index < guide.steps.length - 1 && <span aria-hidden="true" className="absolute left-[15px] top-9 bottom-0 w-px bg-blue-100" />}
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">{index + 1}</span>
              <div className="pt-1">
                <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Wrench className="text-slate-400" size={18} /> {guide.manual.title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{guide.manual.body}</p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold text-slate-900">Tips</h2>
        <ul className="mt-3 space-y-2">
          {guide.tips.map((tip) => <li className="flex gap-2 text-sm leading-6 text-slate-700" key={tip}><Lightbulb className="mt-1 shrink-0 text-amber-500" size={15} />{tip}</li>)}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold text-slate-900">Questions</h2>
        <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5">
          {guide.faq.map((item) => (
            <details className="group py-4" key={item.question}>
              <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-md text-sm font-semibold text-slate-800">
                {item.question}
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-base font-normal text-slate-500 transition duration-300 group-open:rotate-45 group-open:bg-blue-600 group-open:text-white">+</span>
              </summary>
              <p className="mt-3 pr-8 text-sm leading-6 text-slate-600">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-10 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 p-6 text-white sm:p-8">
        <h2 className="text-xl font-bold">Ready to try it?</h2>
        <p className="mt-1 text-sm text-blue-100">{tool.oneLineResult}</p>
        <Link {...buttonProps("light", "mt-4 h-11 px-5")} href={`/tools/${tool.slug}`}>{isTemplate ? "Get the template" : `Open ${tool.title}`} <ArrowRight size={16} /></Link>
      </section>

      <section className="mt-10 border-t border-slate-200 pt-8">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">More guides</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {others.map((item) => (
            <li key={item.slug}>
              <Link className="group flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-700 hover:bg-white hover:text-blue-700" href={`/guides/${item.slug}`}>
                <ToolIcon className="shrink-0 text-blue-600" size={15} slug={item.toolSlug} /><span className="min-w-0 flex-1">{item.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    </article>
  );
}

import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, ChevronRight, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { ToolCard } from "@/components/tool-card";
import { HomeToolSearch } from "@/components/home-tool-search";
import { Button } from "@/components/ui/button";
import { categories, tools } from "@/tools/registry";

export default function HomePage() {
  const featuredTool = tools.find((tool) => tool.slug === "list-matcher") ?? tools[0];
  const populatedCategories = categories.filter((category) => tools.some((tool) => tool.category === category.slug));

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <span className="flex h-6 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Free tools, no sign-up</span>
        <span className="text-slate-300">·</span><span>Private by design</span>
      </div>
      <section className="grid gap-8 pb-12 pt-9 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-10 lg:pb-16 lg:pt-14">
        <div>
          <p className="eyebrow">A little less busywork</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-[1.12] tracking-[-0.045em] text-slate-950 sm:text-5xl lg:text-[58px]">
            Let your spreadsheets <span className="text-blue-600">unfurl.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
            Free, handy automations for spreadsheets and office files. No accounts, no uploads—just useful tools that work right here.
          </p>
          <HomeToolSearch />
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href={`/tools/${featuredTool.slug}`}><Button className="h-11 px-5">Try the List Matcher <ArrowRight size={16} /></Button></Link>
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><ShieldCheck size={15} className="text-emerald-600" /> Files stay on your device</span>
          </div>
          <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500">
            {["No sign-up", "No file uploads", "Free to use"].map((item) => <span className="flex items-center gap-1.5" key={item}><Check size={13} className="text-emerald-600" />{item}</span>)}
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-4 rounded-[30px] bg-gradient-to-br from-blue-100/80 via-slate-100/50 to-emerald-100/60 blur-xl" />
          <Link className="panel relative block overflow-hidden p-6 transition hover:-translate-y-1 hover:shadow-lg sm:p-7" href={`/tools/${featuredTool.slug}`}>
            <div className="flex items-start justify-between">
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700">Try this tool</span>
              <ArrowUpRight className="text-slate-400" size={18} />
            </div>
            <div className="mt-7 flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-5">
              <div className="w-full max-w-[330px] rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="mb-3 flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-300" /><span className="h-2 w-2 rounded-full bg-amber-300" /><span className="h-2 w-2 rounded-full bg-emerald-300" /><span className="ml-auto text-[9px] text-slate-400">two-lists.xlsx</span></div>
                <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-slate-100 bg-slate-100 text-[9px]">
                  {["Your list", "Reference", "Result", "Asha Rao", "A. Rao", "Matched", "ravi kumar", "Ravi Kumar", "Matched", "Meera I.", "Meera Iyer", "Possible"].map((cell, index) => <span className={`animate-fade-up truncate px-2 py-2 ${index < 3 ? "bg-blue-50 font-semibold text-blue-700" : index % 3 === 2 ? (cell.startsWith("Possible") ? "bg-white font-semibold text-amber-600" : "bg-white font-semibold text-emerald-600") : "bg-white text-slate-600"}`} key={index} style={{ "--delay": `${300 + Math.floor(index / 3) * 220}ms` } as CSSProperties}>{cell}</span>)}
                </div>
                <div className="mt-3 flex items-center justify-between text-[9px]"><span className="font-medium text-slate-500">Match preview</span><span className="rounded bg-emerald-50 px-2 py-1 font-semibold text-emerald-700">Private & local</span></div>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Zap size={19} /></span>
              <span><span className="block text-base font-bold text-slate-900">{featuredTool.title}</span><span className="mt-1 block text-xs text-slate-500">{featuredTool.oneLineResult}</span></span>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold text-blue-700"><span>Open tool</span><ChevronRight size={15} /></div>
          </Link>
        </div>
      </section>

      <section className="border-t border-slate-200 py-10 sm:py-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div><p className="eyebrow">Browse the toolkit</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Small tools. Real time saved.</h2></div>
          <span className="hidden text-xs text-slate-500 sm:block">{tools.length} {tools.length === 1 ? "tool" : "tools"} available</span>
        </div>
        <div className="space-y-9">
          {populatedCategories.map((category) => (
            <div key={category.slug}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">{category.label}</h3>
                <Link className="flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800" href={`/category/${category.slug}`}>View category <ChevronRight size={14} /></Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{tools.filter((tool) => tool.category === category.slug).map((tool, index) => <ToolCard index={index} key={tool.slug} tool={tool} />)}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel my-3 p-6 sm:p-9">
        <div className="mx-auto max-w-4xl">
          <div className="text-center"><p className="eyebrow">Simple by design</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">How it works: 3 steps, your files stay on your device</h2></div>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {[["01", "Choose a tool", "Pick the small automation that fits the job."], ["02", "Add your file", "Your browser reads it locally—nothing is uploaded."], ["03", "Preview & save", "Check the result, then download a new file."]].map(([number, title, body]) => (
              <div className="text-center" key={number}><span className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-xs font-bold text-blue-700">{number}</span><h3 className="mt-3 text-sm font-bold text-slate-900">{title}</h3><p className="mx-auto mt-1.5 max-w-[220px] text-xs leading-5 text-slate-500">{body}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="my-8 flex flex-col gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div><div className="flex items-center gap-2 text-blue-100"><Sparkles size={16} /><span className="text-xs font-semibold uppercase tracking-wider">Have an idea?</span></div><h2 className="mt-2 text-xl font-bold">Wish a tool existed for your workflow?</h2><p className="mt-1 text-sm text-blue-100">Tell us what you’d like to automate next.</p></div>
        <Link href="/request"><Button className="shrink-0" variant="secondary">Request an automation <ArrowUpRight size={15} /></Button></Link>
      </section>
    </div>
  );
}

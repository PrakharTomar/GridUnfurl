import type { Metadata } from "next";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About GridUnfurl",
  description: "Learn about GridUnfurl, a small collection of free, private office automations.",
};

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl">
      <p className="eyebrow">About us</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">A little more room for the work that matters.</h1>
      <p className="mt-5 text-base leading-7 text-slate-600">GridUnfurl is a free collection of small automations for the spreadsheet and office tasks that eat into your day. The idea is simple: open a tool, get a useful result, and get back to what you were doing.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><ShieldCheck className="text-emerald-600" size={21} /><h2 className="mt-3 text-sm font-bold text-slate-900">Private by design</h2><p className="mt-2 text-sm leading-6 text-slate-600">Tools work in your browser. Your files stay on your device and are never uploaded.</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><Sparkles className="text-blue-600" size={21} /><h2 className="mt-3 text-sm font-bold text-slate-900">Useful, not complicated</h2><p className="mt-2 text-sm leading-6 text-slate-600">Each tool is designed to do one job clearly, with a preview before you save.</p></div>
      </div>
      <p className="mt-8 text-sm leading-6 text-slate-600">Have an idea for a tool? <Link className="inline-flex items-center gap-1 font-semibold text-blue-700" href="/request">Request an automation <ArrowRight size={14} /></Link></p>
    </article>
  );
}

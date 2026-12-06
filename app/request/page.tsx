import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Lightbulb, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Request an automation",
  description: "Suggest a free office or spreadsheet automation for GridUnfurl.",
};

export default function RequestPage() {
  const formUrl = process.env.NEXT_PUBLIC_GOOGLE_FORM_URL;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="max-w-2xl">
        <p className="eyebrow">Help shape the toolkit</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">What would you like to automate?</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">Tell us about the repetitive office task that takes up your time. We’ll use your idea to guide what we build next.</p>
      </div>
      <div className="panel mt-7 overflow-hidden">
        {formUrl ? (
          <iframe
            className="min-h-[700px] w-full border-0"
            loading="lazy"
            src={formUrl}
            title="GridUnfurl automation request form"
          />
        ) : (
          <div className="p-6 sm:p-9">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Lightbulb size={20} /></div>
            <h2 className="mt-4 text-lg font-bold text-slate-900">Request form coming soon</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">The request form hasn’t been connected yet. Set the <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">NEXT_PUBLIC_GOOGLE_FORM_URL</code> environment variable to embed your Google Form here.</p>
            <p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><LockKeyhole size={14} className="text-emerald-600" /> This form is separate from the tools; your files are never shared.</p>
          </div>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 px-4 py-3 text-xs text-blue-800">
        <span>Your suggestion helps keep GridUnfurl useful and free.</span>
        <Link href="/"><Button className="min-h-8 px-3 py-1 text-xs" variant="secondary">Back to tools <ArrowUpRight size={13} /></Button></Link>
      </div>
    </div>
  );
}

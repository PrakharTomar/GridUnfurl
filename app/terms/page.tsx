import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "Terms for using GridUnfurl's free browser-based office automations.",
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl">
      <p className="eyebrow">Terms of use</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">A few things to know.</h1>
      <p className="mt-4 text-base leading-7 text-slate-600">GridUnfurl provides free tools to help with common office and file tasks. By using the site, you agree to use the tools lawfully and to review any generated output before relying on it.</p>
      <section className="mt-8 space-y-6">
        <div><h2 className="text-base font-bold text-slate-900">Your files and results</h2><p className="mt-2 text-sm leading-6 text-slate-600">Tools process files in your browser and create new output files for you to download. You are responsible for keeping your original files and checking generated results for accuracy.</p></div>
        <div><h2 className="text-base font-bold text-slate-900">Availability</h2><p className="mt-2 text-sm leading-6 text-slate-600">The tools are provided free of charge and may be updated, changed, or temporarily unavailable. No particular result or uninterrupted availability is guaranteed.</p></div>
        <div><h2 className="text-base font-bold text-slate-900">Your responsibilities</h2><p className="mt-2 text-sm leading-6 text-slate-600">Only use files you have the right to process. Keep a backup of important data and verify the output before using it for decisions or business-critical work.</p></div>
      </section>
      <p className="mt-8 text-xs text-slate-400">Last updated December 6, 2026</p>
    </article>
  );
}

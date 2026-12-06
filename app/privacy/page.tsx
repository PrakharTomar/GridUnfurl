import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "GridUnfurl privacy information: your files stay on your device.",
};

export default function PrivacyPage() {
  return (
    <article className="prose-copy mx-auto max-w-3xl">
      <p className="eyebrow">Privacy</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Your files stay yours.</h1>
      <p className="mt-4 text-base leading-7 text-slate-600">GridUnfurl tools are designed to process files locally in your browser. Tool files are not uploaded to GridUnfurl or a processing server.</p>
      <section className="mt-8 space-y-6">
        <div><h2 className="text-base font-bold text-slate-900">Local processing</h2><p className="mt-2 text-sm leading-6 text-slate-600">When you select a file in a tool, the browser reads and processes it on your device. You can preview the result before downloading a new file. GridUnfurl does not modify your original file.</p></div>
        <div><h2 className="text-base font-bold text-slate-900">Request form</h2><p className="mt-2 text-sm leading-6 text-slate-600">The automation request page may embed a Google Form configured by the site operator. If you submit that form, the information you provide is handled by Google according to its own privacy terms.</p></div>
        <div><h2 className="text-base font-bold text-slate-900">Site hosting</h2><p className="mt-2 text-sm leading-6 text-slate-600">The site is delivered as static files. The hosting provider may process standard connection information required to serve the website. GridUnfurl does not add analytics or advertising trackers.</p></div>
        <div><h2 className="text-base font-bold text-slate-900">Questions</h2><p className="mt-2 text-sm leading-6 text-slate-600">This page describes the intended behavior of GridUnfurl. Update it with an appropriate contact address before publishing if users need a direct privacy contact.</p></div>
      </section>
      <p className="mt-8 text-xs text-slate-400">Last updated December 6, 2026</p>
    </article>
  );
}

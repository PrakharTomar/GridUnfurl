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
        <div><h2 className="text-base font-bold text-slate-900">Request form</h2><p className="mt-2 text-sm leading-6 text-slate-600">If you submit an automation request, your answers are stored in our Google Sheet and used only to reply to you. You can ask us to delete your request by emailing <a className="font-semibold text-blue-700 underline" href="mailto:gridunfurl@gmail.com">gridunfurl@gmail.com</a>.</p></div>
        <div><h2 className="text-base font-bold text-slate-900">Visit counter</h2><p className="mt-2 text-sm leading-6 text-slate-600">The number in the footer counts how many times the homepage has been opened. Opening the homepage adds one, and pages check the total every few seconds while you have them open. We don&rsquo;t store anything about you for it: no cookies, no IP address, no device details. It never touches your files.</p></div>
        <div><h2 className="text-base font-bold text-slate-900">Site hosting</h2><p className="mt-2 text-sm leading-6 text-slate-600">The site is delivered as static files. The hosting provider may process standard connection information required to serve the website. GridUnfurl does not add analytics or advertising trackers.</p></div>
        <div><h2 className="text-base font-bold text-slate-900">Questions</h2><p className="mt-2 text-sm leading-6 text-slate-600">For privacy questions or requests to delete your submission, email <a className="font-semibold text-blue-700 underline" href="mailto:gridunfurl@gmail.com">gridunfurl@gmail.com</a>.</p></div>
      </section>
      <p className="mt-8 text-xs text-slate-400">Last updated December 19, 2026</p>
    </article>
  );
}

import Link from "next/link";
import { ArrowRight, Code2, Copy, ExternalLink, ShieldCheck } from "lucide-react";
import { templateCopyUrl } from "@/tools/sheets-templates";
import type { ToolMetadata } from "@/tools/registry";
import { EmailTemplatePicker } from "@/components/email-template-picker";

const repoUrl = "https://github.com/PrakharTomar/GridUnfurl/tree/main";

const steps: Record<string, { title: string; body: string }[]> = {
  "html-mail-merge": [
    { title: "Make your copy", body: "Click the button below. Google asks you to confirm, then opens a copy in your own Drive. The copy and its script belong to you." },
    { title: "Set up and allow access", body: "In your copy, open the GridUnfurl Mail Merge menu → Set up sheets. Google asks for permission the first time (see the note below)." },
    { title: "Write your email in Gmail", body: "Write it once as a Gmail draft, typing {{First name}} wherever each person's name should go (see the example below). Or use the menu: Create an example draft." },
    { title: "Preview, test, send", body: "Use Preview to check counts and the first email, Send a test to me, then Send emails. Each row is marked Sent with the time." },
  ],
  "sheet-to-slides": [
    { title: "Make your copy", body: "Click the button below. Google asks you to confirm, then opens a copy in your own Drive. The copy and its script belong to you." },
    { title: "Set up and allow access", body: "In your copy, open the GridUnfurl Slides menu → Set up sheets, and allow access when Google asks (see the note below)." },
    { title: "Design your template", body: "In Google Slides, type {{Name}} or any column name in double curly brackets where values go. Or use the menu: Create a sample template." },
    { title: "Check, then generate", body: "Paste the template link into Settings, pick one deck or one file per row, then Check template and Generate slides." },
  ],
  "gmail-to-sheet": [
    { title: "Make your copy", body: "Click the button below. Google asks you to confirm, then opens a copy in your own Drive. The copy and its script belong to you." },
    { title: "Set up and allow access", body: "In your copy, open the GridUnfurl Gmail to Sheet menu → Set up sheets. Google asks for permission the first time (see the note below)." },
    { title: "Choose your emails", body: "In the Settings tab, fill only what you need, e.g. From = orders@example.com and After date = 01/04/2026. Preview search shows how many match." },
    { title: "Copy, then build contacts", body: "Copy emails to sheet adds one row per email. Run it again any time for new emails. Build contact list makes one row per sender." },
  ],
};

export function SheetsTemplatePanel({ tool }: { tool: ToolMetadata }) {
  const copyUrl = templateCopyUrl(tool.slug);
  const toolSteps = steps[tool.slug] ?? [];
  const sourceUrl = tool.sourcePath ? `${repoUrl}/${tool.sourcePath}` : repoUrl;

  return (
    <div className="space-y-6">
      <ol className="grid gap-4 sm:grid-cols-2">
        {toolSteps.map((step, index) => (
          <li className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4" key={step.title}>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">{index + 1}</span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
              <p className="mt-1 text-xs leading-5 text-slate-600">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-bold text-slate-900">Free · works with any Gmail or Google Workspace account</p>
          <p className="mt-1 text-xs text-slate-600">No add-on to install, no account with us.</p>
        </div>
        {copyUrl ? (
          <a
            className="focus-ring inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
            href={copyUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            <Copy size={16} /> Make a copy in Google Sheets <ExternalLink size={14} />
          </a>
        ) : (
          <Link
            className="focus-ring inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700"
            href={`/request?tool=${tool.slug}`}
          >
            Template coming soon · get notified <ArrowRight size={15} />
          </Link>
        )}
      </div>

      {tool.slug === "html-mail-merge" && <MailMergeExample />}
      {tool.slug === "html-mail-merge" && <EmailTemplatePicker />}
      {tool.slug === "gmail-to-sheet" && <GmailToSheetExample />}
      {tool.slug === "sheet-to-slides" && <SheetToSlidesExample />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-amber-950"><ShieldCheck size={16} /> &ldquo;Google hasn&rsquo;t verified this app&rdquo;</p>
          <p className="mt-1.5 text-xs leading-5 text-amber-900">
            You&rsquo;ll see this once, because the script in your copy is your own private copy that Google hasn&rsquo;t reviewed. Choose <b>Advanced</b>, then <b>Go to the project</b>, and allow access. It can only use your copy of the sheet and your Gmail, and it sends nothing to GridUnfurl.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-slate-900"><Code2 size={16} /> Read the code first</p>
          <p className="mt-1.5 text-xs leading-5 text-slate-600">
            Every line of the script is public. In your copy you can also open Extensions → Apps Script to see exactly what runs.
          </p>
          <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800" href={sourceUrl} rel="noopener noreferrer" target="_blank">
            View the source on GitHub <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </div>
  );
}

function Tag({ children }: { children: string }) {
  return <mark className="rounded bg-blue-100 px-1 font-semibold text-blue-800">{children}</mark>;
}

function MailMergeExample() {
  return (
    <section aria-labelledby="mail-merge-example" className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-900" id="mail-merge-example">How to write your email</h3>
      <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-600">
        Type a column header inside double curly brackets, like <Tag>{"{{First name}}"}</Tag>, wherever that person&rsquo;s value should appear.
        When you send, each person gets their own copy with their own details filled in. Capital letters and spaces inside the brackets don&rsquo;t matter;
        the spelling must match the column header.
      </p>
      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">1 · Your sheet (Recipients)</p>
          <table className="mt-2 w-full border-collapse text-left text-[11px]">
            <thead><tr className="bg-blue-50 text-slate-700">{["Email", "First name", "Company"].map((header) => <th className="border border-slate-200 px-1.5 py-1 font-semibold" key={header}>{header}</th>)}</tr></thead>
            <tbody className="text-slate-600">
              <tr><td className="border border-slate-200 px-1.5 py-1">asha@example.com</td><td className="border border-slate-200 px-1.5 py-1">Asha</td><td className="border border-slate-200 px-1.5 py-1">Sample Co</td></tr>
              <tr><td className="border border-slate-200 px-1.5 py-1">ravi@example.com</td><td className="border border-slate-200 px-1.5 py-1">Ravi</td><td className="border border-slate-200 px-1.5 py-1">Demo Ltd</td></tr>
            </tbody>
          </table>
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">2 · Your Gmail draft</p>
          <p className="mt-2 text-xs text-slate-700"><span className="text-slate-500">Subject:</span> Invitation for <Tag>{"{{First name}}"}</Tag> – Demo Day</p>
          <p className="mt-2 text-xs leading-5 text-slate-700">Hi <Tag>{"{{First name}}"}</Tag>,<br />We&rsquo;d love to have the <Tag>{"{{Company}}"}</Tag> team at our Demo Day.</p>
          <p className="mt-2 text-[11px] text-slate-500">Then paste the subject, exactly as written, into Settings B1.</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">3 · What Asha receives</p>
          <p className="mt-2 text-xs text-slate-700"><span className="text-slate-500">Subject:</span> Invitation for <b>Asha</b> – Demo Day</p>
          <p className="mt-2 text-xs leading-5 text-slate-700">Hi <b>Asha</b>,<br />We&rsquo;d love to have the <b>Sample Co</b> team at our Demo Day.</p>
          <p className="mt-2 text-[11px] text-slate-500">Ravi gets his own copy with Ravi and Demo Ltd.</p>
        </div>
      </div>
      <ul className="mt-4 grid gap-1.5 text-xs text-slate-600 sm:grid-cols-2">
        <li>• Bold text, links, images and attachments in the draft are kept.</li>
        <li>• Save it as a draft: write it in Compose, then close without sending.</li>
        <li>• A misspelled placeholder such as {"{{Frist name}}"} stops the send and tells you which one.</li>
        <li>• Stuck? Copy a ready-made template below, or use the sheet menu&rsquo;s <b>Create an example draft</b>.</li>
      </ul>
    </section>
  );
}

function GmailToSheetExample() {
  const columns = ["Date", "From name", "From email", "To", "Subject", "Body (start)", "Attachments", "Link"];
  const rows = [
    ["05-Jan-2026 10:42", "Asha Rao", "asha@example.com", "you@example.com", "Quarterly numbers", "Hi, please find the report…", "report.pdf", "Open"],
    ["03-Jan-2026 16:10", "Orders", "orders@shop.example", "you@example.com", "Your order #1042", "Thanks for your order…", "invoice.pdf", "Open"],
  ];
  return (
    <section aria-labelledby="gmail-to-sheet-example" className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-900" id="gmail-to-sheet-example">What you get</h3>
      <p className="mt-1 text-xs leading-5 text-slate-600">One row per email in the <b>Emails</b> tab, newest first, plus a <b>Contacts</b> tab with one row per sender.</p>
      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full border-collapse text-left text-[11px]">
          <thead><tr className="bg-blue-50 text-slate-700">{columns.map((column) => <th className="whitespace-nowrap border-b border-slate-200 px-2 py-1.5 font-semibold" key={column}>{column}</th>)}</tr></thead>
          <tbody className="text-slate-600">{rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td className={`whitespace-nowrap border-b border-slate-100 px-2 py-1.5 ${index === 7 ? "text-blue-700 underline" : ""}`} key={index}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] text-slate-500">Read-only: it never sends, labels, moves or deletes email.</p>
    </section>
  );
}

function SheetToSlidesExample() {
  const tag = (text: string) => <mark className="rounded bg-blue-100 px-1 font-semibold text-blue-800">{text}</mark>;
  return (
    <section aria-labelledby="sheet-to-slides-example" className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-900" id="sheet-to-slides-example">How the template works</h3>
      <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-600">
        Type a column name inside double curly brackets, like {tag("{{Name}}")}, on your slide. Each row of the sheet gets its own slide with its values filled in, keeping your fonts, colours and images.
      </p>
      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">1 · Your sheet (Data)</p>
          <table className="mt-2 w-full border-collapse text-left text-[11px]">
            <thead><tr className="bg-blue-50 text-slate-700">{["Name", "Designation", "Event"].map((header) => <th className="border border-slate-200 px-1.5 py-1 font-semibold" key={header}>{header}</th>)}</tr></thead>
            <tbody className="text-slate-600">
              <tr><td className="border border-slate-200 px-1.5 py-1">Asha Rao</td><td className="border border-slate-200 px-1.5 py-1">Head of Data</td><td className="border border-slate-200 px-1.5 py-1">Demo Day</td></tr>
              <tr><td className="border border-slate-200 px-1.5 py-1">Ravi Kumar</td><td className="border border-slate-200 px-1.5 py-1">Product Manager</td><td className="border border-slate-200 px-1.5 py-1">Demo Day</td></tr>
            </tbody>
          </table>
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">2 · Your template slide</p>
          <div className="mt-2 flex aspect-video flex-col justify-center rounded-lg border border-slate-200 border-l-4 border-l-blue-600 px-4">
            <p className="text-[8px] font-bold uppercase tracking-wider text-slate-500">Certificate of participation</p>
            <p className="mt-1 text-sm font-bold text-slate-900">{tag("{{Name}}")}</p>
            <p className="mt-1 text-[10px] text-blue-700">{tag("{{Designation}}")}</p>
            <p className="mt-1 text-[10px] text-slate-600">for taking part in {tag("{{Event}}")}</p>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">3 · What you get, per row</p>
          <div className="mt-2 flex aspect-video flex-col justify-center rounded-lg border border-slate-200 border-l-4 border-l-blue-600 bg-white px-4">
            <p className="text-[8px] font-bold uppercase tracking-wider text-slate-500">Certificate of participation</p>
            <p className="mt-1 text-sm font-bold text-slate-900">Asha Rao</p>
            <p className="mt-1 text-[10px] text-blue-700">Head of Data</p>
            <p className="mt-1 text-[10px] text-slate-600">for taking part in Demo Day</p>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">Ravi gets his own slide, or his own file and PDF.</p>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-slate-500">No template yet? The sheet&rsquo;s menu has <b>Create a sample template</b>, which makes this certificate for you to edit.</p>
    </section>
  );
}

"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { emailTemplates, templateBodyHtml, templateColumns } from "@/tools/html-mail-merge/templates";

type CopyState = "" | "subject" | "body" | "error";

function highlight(text: string) {
  return text.split(/(\{\{[^{}]+\}\}|\[[^\]]+\])/g).map((part, index) => {
    if (/^\{\{/.test(part)) return <mark className="rounded bg-blue-100 px-0.5 font-semibold text-blue-800" key={index}>{part}</mark>;
    if (/^\[/.test(part)) return <mark className="rounded bg-amber-100 px-0.5 text-amber-900" key={index}>{part}</mark>;
    return <span key={index}>{part}</span>;
  });
}

async function copyRich(html: string, text: string): Promise<void> {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);
    return;
  }
  await navigator.clipboard.writeText(text);
}

export function EmailTemplatePicker() {
  const [selectedId, setSelectedId] = useState(emailTemplates[0].id);
  const [copied, setCopied] = useState<CopyState>("");
  const template = emailTemplates.find((item) => item.id === selectedId) ?? emailTemplates[0];
  const columns = templateColumns(template);

  async function copy(kind: "subject" | "body") {
    try {
      if (kind === "subject") await navigator.clipboard.writeText(template.subject);
      else await copyRich(templateBodyHtml(template), template.body);
      setCopied(kind);
      window.setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("error");
    }
  }

  return (
    <section aria-labelledby="email-templates" className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-900" id="email-templates">Ready-made email templates</h3>
      <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-600">
        Pick one, copy the subject and body into a new Gmail draft, and change what you like.{" "}
        <mark className="rounded bg-blue-100 px-0.5 font-semibold text-blue-800">{"{{Blue}}"}</mark> parts are filled in for each person from your sheet.{" "}
        <mark className="rounded bg-amber-100 px-0.5 text-amber-900">[Yellow]</mark> parts are for you to replace once in Gmail.
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-[220px_1fr]">
        <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible" role="listbox" aria-label="Email templates">
          {emailTemplates.map((item) => (
            <button
              aria-selected={item.id === template.id}
              className={`focus-ring shrink-0 rounded-xl border px-3 py-2 text-left text-xs transition ${item.id === template.id ? "border-blue-400 bg-blue-50 text-blue-900" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"}`}
              key={item.id}
              onClick={() => { setSelectedId(item.id); setCopied(""); }}
              role="option"
              type="button"
            >
              <span className="block font-semibold">{item.name}</span>
              <span className="mt-0.5 hidden text-[11px] text-slate-500 lg:block">{item.useFor}</span>
            </button>
          ))}
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <p className="min-w-0 text-xs text-slate-700"><span className="text-slate-500">Subject: </span>{highlight(template.subject)}</p>
            <button className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300" onClick={() => void copy("subject")} type="button">
              {copied === "subject" ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} {copied === "subject" ? "Copied" : "Copy subject"}
            </button>
          </div>
          <div className="whitespace-pre-line px-4 py-3 text-xs leading-5 text-slate-700">{highlight(template.body)}</div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3">
            <p className="text-[11px] text-slate-600">
              Columns your sheet needs: {columns.map((column, index) => <span key={column}>{index > 0 && ", "}<b>{column}</b></span>)}
            </p>
            <button className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700" onClick={() => void copy("body")} type="button">
              {copied === "body" ? <Check size={13} /> : <Copy size={13} />} {copied === "body" ? "Copied" : "Copy email body"}
            </button>
          </div>
        </div>
      </div>
      <p aria-live="polite" className="mt-3 text-[11px] text-slate-500">
        {copied === "error"
          ? "Your browser blocked copying. Select the text above and copy it with Ctrl+C (⌘C on Mac)."
          : "In Gmail: Compose → paste the subject and body → replace the yellow parts → close the draft. Then paste the same subject into Settings B1 of your sheet."}
      </p>
    </section>
  );
}

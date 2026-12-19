import Link from "next/link";
import type { ComponentType } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, FileSpreadsheet, LockKeyhole } from "lucide-react";
import { ToolCard } from "@/components/tool-card";
import ExcelFormatterTool from "@/tools/excel-formatter/Tool";
import DataCleanerTool from "@/tools/data-cleaner/Tool";
import ListMatcherTool from "@/tools/list-matcher/Tool";
import SheetMergerTool from "@/tools/sheet-merger/Tool";
import DuplicateFinderTool from "@/tools/duplicate-finder/Tool";
import ColumnSplitterTool from "@/tools/column-splitter/Tool";
import PdfTableToExcelTool from "@/tools/pdf-table-to-excel/Tool";
import ExcelToPowerpointTool from "@/tools/excel-to-powerpoint/Tool";
import TeamActivityDashboardTool from "@/tools/team-activity-dashboard/Tool";
import { SheetsTemplatePanel } from "@/components/sheets-template-panel";
import { categories, getToolsByCategory, tools, type ToolMetadata } from "@/tools/registry";

const toolComponents: Record<string, ComponentType> = {
  "list-matcher": ListMatcherTool,
  "excel-formatter": ExcelFormatterTool,
  "data-cleaner": DataCleanerTool,
  "sheet-merger": SheetMergerTool,
  "duplicate-finder": DuplicateFinderTool,
  "column-splitter": ColumnSplitterTool,
  "pdf-table-to-excel": PdfTableToExcelTool,
  "excel-to-powerpoint": ExcelToPowerpointTool,
  "team-activity-dashboard": TeamActivityDashboardTool,
};

export function ToolPage({ tool }: { tool: ToolMetadata }) {
  const isSheetMerger = tool.slug === "sheet-merger";
  const isDuplicateFinder = tool.slug === "duplicate-finder";
  const isColumnSplitter = tool.slug === "column-splitter";
  const isPdfTableToExcel = tool.slug === "pdf-table-to-excel";
  const isExcelToPowerpoint = tool.slug === "excel-to-powerpoint";
  const isTeamActivity = tool.slug === "team-activity-dashboard";
  const isSheetsTemplate = tool.delivery === "sheets-template";
  const ToolComponent = toolComponents[tool.slug];
  const category = categories.find((item) => item.slug === tool.category);
  const relatedTools = getToolsByCategory(tool.category).filter((item) => item.slug !== tool.slug);
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: tool.faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <article className="mx-auto max-w-5xl">
      <Link className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-blue-700" href="/"><ArrowLeft size={14} /> All tools</Link>
      <div className="mt-6 flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
        <Link className="hover:text-blue-700" href={`/category/${tool.category}`}>{category?.label ?? "Tools"}</Link>
        <span className="text-slate-300">/</span><span>{tool.title}</span>
      </div>
      <div className="mt-3 max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{tool.title}</h1>
        <p className="mt-2 text-base leading-7 text-slate-600">{tool.oneLineResult}</p>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{tool.description}</p>
      </div>

      <section aria-label={`${tool.title} tool`} className="panel mt-7 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
          <div className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><FileSpreadsheet size={16} /></span><span className="text-sm font-bold text-slate-800">Use the tool</span></div>
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700"><LockKeyhole size={13} /> {isSheetsTemplate ? "Runs in your Google account" : "Private & local"}</span>
        </div>
        <div className="p-5 sm:p-7">{isSheetsTemplate ? <SheetsTemplatePanel tool={tool} /> : <ToolComponent />}</div>
      </section>

      {!isSheetsTemplate && (
        <>
      <section className="mt-10">
        <div className="mb-4"><p className="eyebrow">See what to expect</p><h2 className="mt-1 text-xl font-bold text-slate-900">A clear preview, before you save</h2></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><span className="h-2 w-2 rounded-full bg-slate-400" /> Before · your original{isSheetMerger ? " files" : " file"}</div>
            <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 text-[10px]">
              <div className="grid grid-cols-3 bg-slate-50 font-semibold text-slate-600">{(isSheetMerger ? ["File A rows", "File B rows", "Originals"] : isDuplicateFinder ? ["Repeated rows", "Original sheet", "Never modified"] : isColumnSplitter ? ["Source column", "Other data", "Original file"] : isPdfTableToExcel ? ["PDF text", "Page positions", "Original file"] : isExcelToPowerpoint ? ["Rows", "Columns", "Original file"] : isTeamActivity ? ["Person", "Date", "Activity"] : ["Column 1", "Column 2", "Column 3"]).map((item) => <span className="border-b border-slate-200 px-2 py-2" key={item}>{item}</span>)}</div>
              <div className="grid grid-cols-3 text-slate-500">{(isSheetMerger ? ["Both inputs", "Stay local", "Never changed"] : isDuplicateFinder ? ["Reviewable", "Stays on device", "Untouched"] : isColumnSplitter ? ["Name, email or text", "Other columns", "Not changed"] : isPdfTableToExcel ? ["Selectable text", "Grouped as rows", "Never changed"] : isExcelToPowerpoint ? ["One per item", "You pick", "Never changed"] : isTeamActivity ? ["asha rao", "31/01/2026", "call"] : ["Original data", " stays as-is", "on your device"]).map((item, index) => <span className="truncate px-2 py-2" key={index}>{item}</span>)}</div>
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700"><CheckCircle2 size={14} /> After · {isSheetMerger ? "a merged workbook" : isDuplicateFinder ? "a cleaned workbook" : isColumnSplitter ? "a split workbook" : isPdfTableToExcel ? "a reviewable Excel workbook" : isExcelToPowerpoint ? "an editable PowerPoint deck" : isTeamActivity ? "a dashboard and Excel report" : "a new formatted workbook"}</div>
            <div className="mt-4 overflow-hidden rounded-lg border border-emerald-100 bg-white text-[10px]">
              <div className="grid grid-cols-3 bg-blue-600 font-semibold text-white">{(isSheetMerger ? ["Matched rows", "Unmatched rows", "New workbook"] : isDuplicateFinder ? ["First copy", "Repeated rows", "Group report"] : isColumnSplitter ? ["Source column", "Two new columns", "Ready to save"] : isPdfTableToExcel ? ["Page", "Detected columns", "Ready to save"] : isExcelToPowerpoint ? ["Title slide", "One slide per row", "Or table slides"] : isTeamActivity ? ["Leaderboard", "Over time", "Outcomes"] : ["Your headers", "Kept in order", "Styled"]).map((item) => <span className="px-2 py-2" key={item}>{item}</span>)}</div>
              <div className="grid grid-cols-3 text-slate-600">{(isSheetMerger ? ["Exact or fuzzy", "By join type", "Ready to save"] : isDuplicateFinder ? ["Kept", "Removed", "Listed"] : isColumnSplitter ? ["Kept or replaced", "First split", "Second split"] : isPdfTableToExcel ? ["Pages in order", "Previewed", "New workbook"] : isExcelToPowerpoint ? ["Your title", "Heading + details", "Header repeated"] : isTeamActivity ? ["Names merged", "Day/week/month", "5-sheet report"] : ["Rows preserved", "Columns fit", "Ready to save"]).map((item, index) => <span className="truncate px-2 py-2" key={index}>{item}</span>)}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">Three simple steps</h2>
        <ol className="mt-5 grid gap-5 sm:grid-cols-3">
          {[
            [isSheetMerger ? "Choose both files" : "Choose your file", isSheetMerger ? "Select two .csv or .xlsx files from your device. They stay in your browser." : isPdfTableToExcel ? "Select a text-based .pdf, .csv, or .xlsx file. It stays in your browser." : "Select a .csv or .xlsx file from your device. It stays in your browser."],
            [isSheetMerger ? "Check the merged preview" : isDuplicateFinder ? "Check the duplicate groups" : isColumnSplitter ? "Check the split preview" : isExcelToPowerpoint ? "Pick a layout and check the slides" : isTeamActivity ? "Match your columns" : "Check the preview", isSheetMerger ? "Review the join type, match counts, unmatched rows, and sample data before saving." : isDuplicateFinder ? "Review the rows kept, removed row numbers, and duplicate examples before saving." : isColumnSplitter ? "Review your selected column, split settings, and transformed rows before saving." : isPdfTableToExcel ? "Review extracted rows and choose combined or per-page worksheets for PDFs." : isExcelToPowerpoint ? "Choose one slide per row or table slides, pick the columns and theme, then preview the first slides." : isTeamActivity ? "Pick the person, date and optional activity, outcome and value columns, a grouping and a date range." : "Review the row count, headers, column types, and sample data before saving."],
            [isSheetMerger ? "Download your merged workbook" : isDuplicateFinder ? "Download the cleaned workbook" : isColumnSplitter ? "Download your split workbook" : isExcelToPowerpoint ? "Download your deck" : isTeamActivity ? "See the dashboard, download the report" : "Download your workbook", isSheetMerger ? "Save a separate .xlsx file with the merged rows. Your originals are untouched." : isDuplicateFinder ? "Save the cleaned rows and duplicate-group report as a new .xlsx file." : isColumnSplitter ? "Save a separate .xlsx file with the new columns. Your original is untouched." : isPdfTableToExcel ? "Save a separate .xlsx workbook. Your original file is untouched." : isExcelToPowerpoint ? "Save an editable .pptx file and open it in PowerPoint, Keynote or Google Slides. Your original is untouched." : isTeamActivity ? "Review the leaderboard, trend and outcomes, then save a formatted Excel report. Your original is untouched." : "Save a separate, formatted .xlsx file. Your original is untouched."],
          ].map(([title, description], index) => (
            <li className="flex gap-3" key={title}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">{index + 1}</span><div><h3 className="text-sm font-semibold text-slate-800">{title}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></div></li>
          ))}
        </ol>
        <figure aria-label={`${tool.title} guide GIF slot`} className="mt-6 flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-6 text-center">
          <span className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 shadow-sm">Guide GIF slot</span>
          <figcaption className="mt-2 text-xs text-slate-500">A short visual walkthrough can be added here.</figcaption>
        </figure>
        <p className="mt-6 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500"><LockKeyhole size={14} className="text-emerald-600" /> Privacy first: your data is processed on your device and never uploaded.</p>
      </section>
        </>
      )}

      <section className="mt-10">
        <p className="eyebrow">Good to know</p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">Frequently asked questions</h2>
        <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5">
          {tool.faq.map((item) => (
            <details className="group py-4" key={item.question}>
              <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-md text-sm font-semibold text-slate-800">
                {item.question}<span className="text-lg font-normal text-slate-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-3xl pr-8 text-sm leading-6 text-slate-600">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-8 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
        <span>Version {tool.version} · Last updated December 7, 2026</span>
        <span>{isSheetsTemplate ? "Runs in your own Google account. GridUnfurl never sees your data." : "Works in your browser, without an account."}</span>
      </section>

      <section className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/60 p-5 sm:flex sm:items-center sm:justify-between sm:gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Need it customised?</h2>
          <p className="mt-1 text-sm text-slate-600">Tell us what would make this tool work better for you.</p>
        </div>
        <Link className="mt-3 inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 sm:mt-0" href={`/request?tool=${encodeURIComponent(tool.slug)}`}>
          Request an automation <ArrowRight size={15} />
        </Link>
      </section>

      {relatedTools.length > 0 && (
        <section className="mt-10 border-t border-slate-200 pt-8">
          <div className="mb-4 flex items-center justify-between"><div><p className="eyebrow">Keep exploring</p><h2 className="mt-1 text-xl font-bold text-slate-900">Related tools</h2></div><Link className="flex items-center gap-1 text-xs font-semibold text-blue-700" href={`/category/${tool.category}`}>Browse all <ArrowRight size={14} /></Link></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{relatedTools.map((item) => <ToolCard key={item.slug} tool={item} />)}</div>
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
    </article>
  );
}

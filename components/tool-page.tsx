import Link from "next/link";
import type { ComponentType } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, BookOpen, Download, Eye, LockKeyhole, ShieldCheck, Timer, Upload } from "lucide-react";
import { ToolRow } from "@/components/tool-row";
import { ToolDemo, hasToolDemo } from "@/components/tool-demo";
import { getGuideForTool } from "@/guides/content";
import { buttonProps } from "@/components/ui/button";
import { ToolIcon } from "@/components/tool-icon";
import ExcelFormatterTool from "@/tools/excel-formatter/Tool";
import DataCleanerTool from "@/tools/data-cleaner/Tool";
import ListMatcherTool from "@/tools/list-matcher/Tool";
import SheetMergerTool from "@/tools/sheet-merger/Tool";
import DuplicateFinderTool from "@/tools/duplicate-finder/Tool";
import ColumnSplitterTool from "@/tools/column-splitter/Tool";
import PdfTableToExcelTool from "@/tools/pdf-table-to-excel/Tool";
import ExcelToPowerpointTool from "@/tools/excel-to-powerpoint/Tool";
import InstantDashboardTool from "@/tools/instant-dashboard/Tool";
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
  "instant-dashboard": InstantDashboardTool,
};

export function ToolPage({ tool }: { tool: ToolMetadata }) {
  const isSheetMerger = tool.slug === "sheet-merger";
  const isDuplicateFinder = tool.slug === "duplicate-finder";
  const isColumnSplitter = tool.slug === "column-splitter";
  const isPdfTableToExcel = tool.slug === "pdf-table-to-excel";
  const isExcelToPowerpoint = tool.slug === "excel-to-powerpoint";
  const isInstantDashboard = tool.slug === "instant-dashboard";
  const isSheetsTemplate = tool.delivery === "sheets-template";
  const ToolComponent = toolComponents[tool.slug];
  const category = categories.find((item) => item.slug === tool.category);
  const guide = getGuideForTool(tool.slug);
  const relatedTools = getToolsByCategory(tool.category).filter((item) => item.slug !== tool.slug).slice(0, 3);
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
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
        <Link className="focus-ring inline-flex items-center gap-1 rounded hover:text-blue-700" href="/"><ArrowLeft size={13} /> All tools</Link>
        <span className="text-slate-300">/</span>
        <Link className="focus-ring rounded hover:text-blue-700" href={`/category/${tool.category}`}>{category?.label ?? "Tools"}</Link>
      </nav>
      <header className="mt-5 flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-500 text-white shadow-lg shadow-blue-600/25 sm:h-16 sm:w-16">
          <ToolIcon size={28} slug={tool.slug} />
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{tool.title}</h1>
          <p className="mt-1.5 max-w-2xl text-base leading-7 text-slate-600">{tool.oneLineResult}</p>
        </div>
      </header>
      <ul aria-label="Highlights" className="mt-5 flex flex-wrap gap-2">
        {[
          [<ShieldCheck key="s" size={14} />, isSheetsTemplate ? "Runs in your Google account" : "Files stay on your device"],
          [<BadgeCheck key="b" size={14} />, "Free, no sign-up"],
          [<Timer key="t" size={14} />, isSheetsTemplate ? "Set up in 5 minutes" : "Ready in seconds"],
        ].map(([icon, label]) => (
          <li className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm" key={String(label)}>
            <span className="text-emerald-600">{icon as React.ReactNode}</span>{label as string}
          </li>
        ))}
        {guide && (
          <li>
            <Link className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:border-blue-300 hover:bg-blue-100" href={`/guides/${guide.slug}`}>
              <BookOpen size={14} /> Read the step-by-step guide
            </Link>
          </li>
        )}
      </ul>

      {hasToolDemo(tool.slug) && <div className="mt-7"><ToolDemo slug={tool.slug} /></div>}

      <section aria-label={`${tool.title} tool`} className="panel mt-7 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
          <div className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><ToolIcon size={16} slug={tool.slug} /></span><span className="text-sm font-bold text-slate-800">Use the tool</span></div>
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700"><LockKeyhole size={13} /> {isSheetsTemplate ? "Runs in your Google account" : "Private & local"}</span>
        </div>
        <div className="p-5 sm:p-7">{isSheetsTemplate ? <SheetsTemplatePanel tool={tool} /> : <ToolComponent />}</div>
      </section>

      {!isSheetsTemplate && (
        <>
      <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">Three steps</h2>
        <ol className="relative mt-7 grid gap-6 sm:grid-cols-3">
          <span aria-hidden="true" className="absolute left-[16%] right-[16%] top-6 hidden border-t-2 border-dashed border-blue-100 sm:block" />
          {[
            [isSheetMerger ? "Choose both files" : "Choose your file", isSheetMerger ? "Select two .csv or .xlsx files from your device. They stay in your browser." : isPdfTableToExcel ? "Select a text-based .pdf, .csv, or .xlsx file. It stays in your browser." : "Select a .csv or .xlsx file from your device. It stays in your browser."],
            [isSheetMerger ? "Check the merged preview" : isDuplicateFinder ? "Check the duplicate groups" : isColumnSplitter ? "Check the split preview" : isExcelToPowerpoint ? "Pick a layout and check the slides" : isInstantDashboard ? "Check what we found" : "Check the preview", isSheetMerger ? "Review the join type, match counts, unmatched rows, and sample data before saving." : isDuplicateFinder ? "Review the rows kept, removed row numbers, and duplicate examples before saving." : isColumnSplitter ? "Review your selected column, split settings, and transformed rows before saving." : isPdfTableToExcel ? "Review extracted rows and choose combined or per-page worksheets for PDFs." : isExcelToPowerpoint ? "Choose one slide per row or table slides, pick the columns and theme, then preview the first slides." : isInstantDashboard ? "We pick the charts and key numbers. Change the kind of data, filter, or edit any chart." : "Review the row count, headers, column types, and sample data before saving."],
            [isSheetMerger ? "Download your merged workbook" : isDuplicateFinder ? "Download the cleaned workbook" : isColumnSplitter ? "Download your split workbook" : isExcelToPowerpoint ? "Download your deck" : isInstantDashboard ? "Download the Excel report" : "Download your workbook", isSheetMerger ? "Save a separate .xlsx file with the merged rows. Your originals are untouched." : isDuplicateFinder ? "Save the cleaned rows and duplicate-group report as a new .xlsx file." : isColumnSplitter ? "Save a separate .xlsx file with the new columns. Your original is untouched." : isPdfTableToExcel ? "Save a separate .xlsx workbook. Your original file is untouched." : isExcelToPowerpoint ? "Save an editable .pptx file and open it in PowerPoint, Keynote or Google Slides. Your original is untouched." : isInstantDashboard ? "Save every chart's numbers and the key figures as a formatted Excel report. Your original is untouched." : "Save a separate, formatted .xlsx file. Your original is untouched."],
          ].map(([title, description], index) => (
            <li className="relative text-center" key={title}>
              <span className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/25">
                {[<Upload key="u" size={20} />, <Eye key="e" size={20} />, <Download key="d" size={20} />][index]}
              </span>
              <h3 className="mt-3 text-sm font-bold text-slate-900">{title}</h3>
              <p className="mx-auto mt-1 max-w-[240px] text-xs leading-5 text-slate-500">{description}</p>
            </li>
          ))}
        </ol>
        {tool.guideGif && (
          <figure className="mt-6 overflow-hidden rounded-xl border border-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt={`${tool.title} walkthrough`} className="w-full" loading="lazy" src={tool.guideGif} />
          </figure>
        )}
      </section>
        </>
      )}

      <section className="mt-10">
        <p className="eyebrow">Good to know</p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">Frequently asked questions</h2>
        <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5">
          {[{ question: "What does this tool do?", answer: tool.description }, ...tool.faq].map((item) => (
            <details className="group py-4" key={item.question}>
              <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-md text-sm font-semibold text-slate-800">
                {item.question}<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-base font-normal text-slate-500 transition duration-300 group-open:rotate-45 group-open:bg-blue-600 group-open:text-white">+</span>
              </summary>
              <p className="mt-3 max-w-3xl pr-8 text-sm leading-6 text-slate-600">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-8 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
        <span>Version {tool.version}</span>
        <span>{isSheetsTemplate ? "Runs in your own Google account. GridUnfurl never sees your data." : "Works in your browser, without an account."}</span>
      </section>

      <section className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/60 p-5 sm:flex sm:items-center sm:justify-between sm:gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Need it customised?</h2>
          <p className="mt-1 text-sm text-slate-600">Tell us what would make this tool work better for you.</p>
        </div>
        <Link {...buttonProps("secondary", "mt-3 shrink-0 sm:mt-0")} href={`/request?tool=${encodeURIComponent(tool.slug)}`}>
          Request an automation <ArrowRight size={15} />
        </Link>
      </section>

      {relatedTools.length > 0 && (
        <section className="mt-10 border-t border-slate-200 pt-8">
          <div className="mb-4 flex items-center justify-between"><div><p className="eyebrow">Keep exploring</p><h2 className="mt-1 text-xl font-bold text-slate-900">Related tools</h2></div><Link className="flex items-center gap-1 text-xs font-semibold text-blue-700" href={`/category/${tool.category}`}>Browse all <ArrowRight size={14} /></Link></div>
          <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">{relatedTools.map((item, index) => <ToolRow index={index} key={item.slug} tool={item} />)}</div>
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
    </article>
  );
}

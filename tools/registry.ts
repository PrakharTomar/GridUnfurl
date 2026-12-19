import { excelFormatterMeta } from "./excel-formatter/meta";
import { dataCleanerMeta } from "./data-cleaner/meta";
import { listMatcherMeta } from "./list-matcher/meta";
import { sheetMergerMeta } from "./sheet-merger/meta";
import { duplicateFinderMeta } from "./duplicate-finder/meta";
import { columnSplitterMeta } from "./column-splitter/meta";
import { pdfTableToExcelMeta } from "./pdf-table-to-excel/meta";
import { excelToPowerpointMeta } from "./excel-to-powerpoint/meta";
import { htmlMailMergeMeta } from "./html-mail-merge/meta";
import { gmailToSheetMeta } from "./gmail-to-sheet/meta";
import { sheetToSlidesMeta } from "./sheet-to-slides/meta";
import { instantDashboardMeta } from "./instant-dashboard/meta";

export const categories = [
  { slug: "excel-sheets", label: "Excel & Sheets", description: "Make everyday spreadsheet work a little easier." },
  { slug: "powerpoint-documents", label: "PowerPoint & Documents", description: "Useful automations for presentations and documents." },
  { slug: "email", label: "Email", description: "Small helpers for common email workflows." },
  { slug: "data-files", label: "Data & Files", description: "Convert and preview common data files." },
] as const;

export type ToolMetadata = {
  slug: string;
  title: string;
  oneLineResult: string;
  description: string;
  category: string;
  version: string;
  keywords: readonly string[];
  faq: readonly { question: string; answer: string }[];
  /** "browser" (default): runs on the page. "sheets-template": the user copies a Google Sheet with a bound Apps Script. */
  delivery?: "browser" | "sheets-template";
  /** Optional walkthrough GIF in /public, shown in the guide section. */
  guideGif?: string;
  /** For sheets-template tools: repo folder holding the Apps Script source. */
  sourcePath?: string;
};

export const tools: readonly ToolMetadata[] = [
  listMatcherMeta,
  excelFormatterMeta,
  dataCleanerMeta,
  sheetMergerMeta,
  duplicateFinderMeta,
  columnSplitterMeta,
  pdfTableToExcelMeta,
  excelToPowerpointMeta,
  htmlMailMergeMeta,
  gmailToSheetMeta,
  sheetToSlidesMeta,
  instantDashboardMeta,
];

export const populatedCategories = categories.filter((category) => tools.some((tool) => tool.category === category.slug));

export function getCategory(slug: string) {
  return categories.find((category) => category.slug === slug);
}

export function getToolsByCategory(slug: string) {
  return tools.filter((tool) => tool.category === slug);
}

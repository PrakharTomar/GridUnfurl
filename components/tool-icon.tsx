import {
  ChartPie,
  CopyMinus,
  Eraser,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Inbox,
  LayoutTemplate,
  Mails,
  Merge,
  Paintbrush,
  Presentation,
  Split,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  "list-matcher": GitCompareArrows,
  "excel-formatter": Paintbrush,
  "data-cleaner": Eraser,
  "sheet-merger": Merge,
  "duplicate-finder": CopyMinus,
  "column-splitter": Split,
  "pdf-table-to-excel": FileText,
  "excel-to-powerpoint": Presentation,
  "html-mail-merge": Mails,
  "gmail-to-sheet": Inbox,
  "sheet-to-slides": LayoutTemplate,
  "instant-dashboard": ChartPie,
};

export function ToolIcon({ slug, size = 19, className }: { slug: string; size?: number; className?: string }) {
  const Icon = icons[slug] ?? FileSpreadsheet;
  return <Icon aria-hidden="true" className={className} size={size} />;
}

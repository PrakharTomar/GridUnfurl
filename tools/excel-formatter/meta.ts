export const excelFormatterMeta = {
  slug: "excel-formatter",
  title: "Excel Formatter",
  oneLineResult: "Turn a raw export into a clean, readable Excel sheet in one click.",
  description:
    "Format a CSV or Excel export with readable headers, useful column widths, clear dates, and numbers that stay usable. Your original file stays on your device.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "format raw CSV to clean Excel sheet",
    "Indian number format in Excel lakhs crores",
    "auto fit column width Excel CSV export",
    "freeze header row when exporting CSV to Excel",
    "fix date format when opening CSV in Excel",
    "format CSV file online free",
    "Indian comma format 12,34,567 Excel",
    "clean up messy CSV export online",
    "convert CSV to formatted XLSX online",
    "stop Excel from changing date format in CSV",
  ],
  faq: [
    {
      question: "Why export as .xlsx instead of saving back to .csv?",
      answer:
        "CSV files only store plain text and values. They cannot keep header styling, column widths, freeze panes, or number and date formats. An .xlsx file preserves that formatting.",
    },
    {
      question: "How does the Indian number format (12,34,567) work?",
      answer:
        "It groups the last three digits and then groups pairs to the left, while keeping the underlying values numeric so totals and formulas still work.",
    },
    {
      question: "Why do dates get scrambled when opening raw CSV exports in Excel?",
      answer:
        "Excel can apply local date rules and may flip day and month or change the display. This tool converts recognized dates into real Excel dates and applies an explicit format.",
    },
    {
      question: "How are column widths and freeze panes applied?",
      answer:
        "Widths are measured from the headers and first 1,000 data rows, then capped to keep wide sheets usable. Freeze panes can keep the header row and optionally the first column visible while scrolling.",
    },
    {
      question: "Are my Excel or CSV files uploaded to a server?",
      answer:
        "No. The file is processed locally in your browser and never uploaded. The original file is not changed.",
    },
  ],
} as const;

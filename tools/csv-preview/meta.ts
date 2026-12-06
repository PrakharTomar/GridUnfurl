export const csvPreviewMeta = {
  slug: "csv-preview",
  title: "CSV to Excel preview",
  oneLineResult: "Preview your CSV and download a polished Excel workbook.",
  description:
    "Open a CSV right in your browser, check its rows, then save a styled Excel workbook. Your file stays on your device.",
  category: "data-files",
  version: "1.0.0",
  keywords: ["csv", "excel", "xlsx", "spreadsheet", "preview", "convert"],
  faq: [
    {
      question: "Is my CSV uploaded anywhere?",
      answer:
        "No. The file is read and converted locally in your browser. It is never sent to a server.",
    },
    {
      question: "Does this change my original CSV?",
      answer:
        "No. The tool creates a separate Excel download and leaves your original file untouched.",
    },
    {
      question: "How many rows can I preview?",
      answer:
        "The summary counts all parsed rows, while the preview shows up to the first 10 rows so you can quickly check your data.",
    },
  ],
} as const;

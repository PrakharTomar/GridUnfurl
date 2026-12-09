export const pdfTableToExcelMeta = {
  slug: "pdf-table-to-excel",
  title: "PDF Table to Excel",
  oneLineResult: "Extract text-based PDF tables into a reviewable Excel workbook.",
  description:
    "Turn selectable-text PDF tables, CSV files, or Excel workbooks into a separate .xlsx file. Files stay on your device.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "convert PDF table to Excel",
    "PDF to XLSX",
    "extract table from PDF",
    "convert PDF to spreadsheet",
    "PDF table converter",
    "local PDF to Excel",
  ],
  faq: [
    {
      question: "Can I convert a scanned PDF?",
      answer:
        "This tool reads selectable text only. It does not use OCR, so scanned or image-only PDFs cannot be converted.",
    },
    {
      question: "How are PDF columns detected?",
      answer:
        "Text is grouped by line and gaps between text positions are used to estimate columns. Check the preview before downloading.",
    },
    {
      question: "Can I keep each PDF page on a separate worksheet?",
      answer:
        "Yes. Choose separate worksheets to create one sheet per PDF page, or combine all extracted rows into one sheet with a Page column.",
    },
    {
      question: "Can I use a CSV or Excel file instead?",
      answer:
        "Yes. CSV and .xlsx inputs are supported and are placed in a Data worksheet in a new workbook.",
    },
    {
      question: "Are my files uploaded?",
      answer:
        "No. Files are read and processed locally in your browser. The original file is never changed.",
    },
  ],
} as const;

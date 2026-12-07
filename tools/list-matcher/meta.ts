export const listMatcherMeta = {
  slug: "list-matcher",
  title: "List Matcher",
  oneLineResult: "Match two spreadsheets on names, phones and emails, and see why each match was made.",
  description:
    "Compare two CSV or Excel lists in your browser. Review close matches, accept or reject suggestions, and download a six-sheet workbook. Your files stay on your device.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "compare two Excel spreadsheets and find matching rows",
    "match two contact lists by name phone and email",
    "find duplicates across two CSV files",
    "compare Excel lists online free",
    "match registration list with outreach list",
    "find people missing from another spreadsheet",
    "fuzzy match names in Excel without uploading",
    "compare two CSV files by email and phone",
    "review possible matches between spreadsheets",
    "find duplicate contacts in two lists",
  ],
  faq: [
    {
      question: "Can I match two CSV files or Excel workbooks?",
      answer:
        "Yes. Add two .csv or .xlsx files, choose a sheet and header row for each, then map their name, phone, and email columns. The output is a new six-sheet .xlsx workbook.",
    },
    {
      question: "How are possible matches handled?",
      answer:
        "The tool shows the best candidate, a plain-language explanation, and any close alternatives. You can accept or reject each suggestion, and your decision is remembered in this browser using a SHA-256 hash of the canonical row keys.",
    },
    {
      question: "What happens to duplicate rows?",
      answer:
        "Multiple rows in your list can match one reference row and stay in Matched with cross-reference notes. Duplicate reference rows are reported separately and excluded from Only in B.",
    },
    {
      question: "Are my files uploaded or changed?",
      answer:
        "No. Files are read and compared locally in a Web Worker in your browser. The original files are never modified or uploaded.",
    },
    {
      question: "Can I move my review decisions to another device?",
      answer:
        "Yes. Export your decisions as a JSON file and import it in another browser. The file contains hashed row keys and decisions, not the original names or contact details.",
    },
  ],
} as const;

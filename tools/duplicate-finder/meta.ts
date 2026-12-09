export const duplicateFinderMeta = {
  slug: "duplicate-finder",
  title: "Duplicate Finder & Remover",
  oneLineResult: "Find repeated spreadsheet rows, keep the first, and review what was removed.",
  description:
    "Find exact or fuzzy duplicate rows in a CSV or Excel file, preview the cleaned data and duplicate groups, then download a new workbook processed on your device.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "find duplicate rows in Excel",
    "remove duplicate rows from CSV",
    "find fuzzy duplicates in a spreadsheet",
    "clean duplicate records in Excel online",
    "compare spreadsheet rows for duplicates",
    "find duplicate rows without uploading",
    "remove repeated CSV rows",
    "Excel duplicate group report",
    "fuzzy duplicate finder online",
    "keep first duplicate row in Excel",
  ],
  faq: [
    {
      question: "What is the difference between exact and fuzzy mode?",
      answer:
        "Exact mode treats rows as duplicates when each cell matches after trimming, collapsing extra spaces, and ignoring case. Fuzzy mode also finds rows with small text differences.",
    },
    {
      question: "Which copy is kept?",
      answer:
        "The first occurrence stays in the Cleaned sheet. Later duplicates are listed in the Duplicate groups sheet with their original row numbers.",
    },
    {
      question: "How is fuzzy sensitivity calculated?",
      answer:
        "Fuzzy mode uses Levenshtein similarity across the normalized row. Strict requires 90%, medium 82%, and loose 72% similarity.",
    },
    {
      question: "Why is fuzzy mode limited to smaller files?",
      answer:
        "Fuzzy mode compares row pairs, so it is limited to 500 rows and 256 characters per normalized row to keep processing responsive. Exact mode supports up to 50,000 rows.",
    },
    {
      question: "Are my file or rows uploaded?",
      answer:
        "No. The file is processed locally in your browser. The tool creates a separate workbook and never changes your original.",
    },
  ],
} as const;

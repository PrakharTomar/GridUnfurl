export const sheetMergerMeta = {
  slug: "sheet-merger",
  title: "Sheet Merger",
  oneLineResult: "Join two spreadsheets on a shared key and review the merged rows before saving.",
  description:
    "Combine two CSV or Excel files with inner, left, right, or full outer joins. Choose the key columns, review exact or fuzzy matches, and download a new workbook without uploading your files.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "merge two Excel files by key column",
    "join CSV files on matching columns",
    "combine spreadsheets with inner or outer join",
    "merge Excel sheets without uploading",
    "fuzzy match spreadsheet keys",
    "join two CSV files online",
    "combine data from two spreadsheets",
    "Excel left join online",
    "full outer join CSV spreadsheet",
    "match rows across Excel files",
  ],
  faq: [
    {
      question: "Which join types are available?",
      answer:
        "Inner keeps matching rows, left keeps every row from file A, right keeps every row from file B, and full outer keeps unmatched rows from both files.",
    },
    {
      question: "How are duplicate key values handled?",
      answer:
        "Every row with a matching key is kept. If both files contain repeated keys, the output includes each matching combination.",
    },
    {
      question: "Does matching care about capitalization or extra spaces?",
      answer:
        "No. Exact matching trims keys, collapses repeated spaces, and ignores letter case. Blank keys are never matched.",
    },
    {
      question: "Can it match small spelling mistakes?",
      answer:
        "Optional fuzzy matching compares similar keys at your chosen sensitivity. To keep processing responsive, fuzzy mode supports up to 500 rows in each file; exact joins support up to 50,000 rows per file.",
    },
    {
      question: "Are my files uploaded or changed?",
      answer:
        "No. Both files are processed on your device, and the tool creates a separate Excel workbook. Your originals are never changed.",
    },
  ],
} as const;

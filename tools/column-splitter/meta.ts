export const columnSplitterMeta = {
  slug: "column-splitter",
  title: "Column Splitter",
  oneLineResult: "Split names, email addresses, or a custom-separated column into two useful columns.",
  description:
    "Choose a column, preview the split, and download a new Excel workbook. Your CSV or Excel file stays on your device.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "split a column in Excel",
    "split full names into first and last",
    "split email address into user and domain",
    "split CSV column by separator",
    "split text column online",
    "Excel column splitter",
    "split spreadsheet column without uploading",
  ],
  faq: [
    {
      question: "Can I split a column using my own separator?",
      answer:
        "Yes. Choose Custom separator and enter the exact text that marks the split. The first separator is used, and the remaining text stays together in the second column.",
    },
    {
      question: "How are full names split?",
      answer:
        "The first word becomes First name. All remaining words stay together in Last name, so multi-part names are not discarded.",
    },
    {
      question: "What happens if an email address has more than one @ sign?",
      answer:
        "The first @ sign separates User and Domain. Any additional @ signs remain in Domain.",
    },
    {
      question: "Will the original column be removed?",
      answer:
        "You can choose to keep it and insert the two new columns beside it, or replace it in place. The uploaded file itself is never changed.",
    },
    {
      question: "Are my files uploaded?",
      answer:
        "No. Files are read and processed locally in your browser, and the result is downloaded as a separate workbook.",
    },
  ],
} as const;

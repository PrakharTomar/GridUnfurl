export const dataCleanerMeta = {
  slug: "data-cleaner",
  title: "Data Cleaner",
  oneLineResult: "Fix messy names, phones and emails in one pass, with every change listed.",
  description:
    "Clean contact spreadsheets with India-aware phone formatting, corrected email typos, readable names, and a reviewable change log. Your file stays on this device.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "clean messy names phone numbers and emails in Excel",
    "format Indian phone numbers with +91 in Excel",
    "clean contact list CSV online free",
    "split full name into first and last name Excel",
    "format international phone numbers in spreadsheet",
    "fix email typos and clean email list in Excel",
    "remove extra spaces and capitalize names in Excel",
    "clean phone numbers in CSV without losing leading zeros",
    "extract phone numbers and emails from text in Excel",
    "free online tool to clean contact spreadsheet",
  ],
  faq: [
    {
      question: "How are names cleaned and standardized?",
      answer:
        "Extra spaces, accidental symbols, and inconsistent casing are trimmed and normalized, and full names can be split cleanly into first and last name columns so you can preview changes before exporting.",
    },
    {
      question: "How does phone number formatting handle Indian and international numbers?",
      answer:
        "It strips stray punctuation and spaces, preserves leading zeros or country codes (such as +91 for India or international dialing codes), and flags malformed or incomplete numbers so they don't get mangled as plain numbers.",
    },
    {
      question: "What kind of email cleanup does the tool perform?",
      answer:
        "It trims whitespace, standardizes casing, removes obvious formatting noise, and highlights invalid or malformed addresses rather than silently dropping rows.",
    },
    {
      question: "Can I review changes before saving my file?",
      answer:
        "Yes—you get a preview of the cleaned columns and rows first so you can spot edge cases before downloading your updated file.",
    },
    {
      question: "Are my contact lists or spreadsheets uploaded to a server?",
      answer:
        "No—everything runs locally in your browser, so names, phone numbers, and emails never leave your device.",
    },
  ],
} as const;

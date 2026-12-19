export const excelToPowerpointMeta = {
  slug: "excel-to-powerpoint",
  title: "Excel to PowerPoint",
  oneLineResult: "Turn spreadsheet rows into a ready-to-edit PowerPoint deck in one click.",
  description:
    "Make one slide per row (speakers, products, candidates) or split a table across slides. Pick a theme, preview the slides, and download a .pptx. Your file stays on your device.",
  category: "powerpoint-documents",
  version: "1.0.0",
  keywords: [
    "excel to powerpoint",
    "convert excel to ppt",
    "create slides from spreadsheet",
    "one slide per row excel",
    "csv to powerpoint",
    "excel table to powerpoint slides",
    "generate presentation from excel online",
  ],
  faq: [
    {
      question: "Can I make one slide for each row?",
      answer:
        "Yes. Choose One slide per row, pick the column for each slide's heading, an optional second line, and up to 8 detail columns. Empty cells are left off the slide.",
    },
    {
      question: "What if my table is too long for one slide?",
      answer:
        "Choose Table slides. The table is split across as many slides as needed, with the header row repeated on each one and a page label such as 2 of 5.",
    },
    {
      question: "Can I edit the slides afterwards?",
      answer:
        "Yes. The download is a normal .pptx file with real text boxes and tables, so you can change text, colours and layout in PowerPoint, Keynote or Google Slides.",
    },
    {
      question: "Is there a limit?",
      answer:
        "A deck can have up to 300 slides, and files can have up to 50,000 rows. For larger sheets, filter first or show more rows per table slide.",
    },
    {
      question: "Are my files uploaded?",
      answer:
        "No. Your spreadsheet is read and the slides are built in your browser. Nothing is sent to a server.",
    },
  ],
} as const;

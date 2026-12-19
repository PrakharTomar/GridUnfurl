export const sheetToSlidesMeta = {
  slug: "sheet-to-slides",
  title: "Sheet to Google Slides Generator",
  oneLineResult: "Fill a Google Slides template from each row of a sheet: certificates, ID cards, speaker slides.",
  description:
    "Design one slide in Google Slides with {{Name}}-style placeholders, list your people or items in a sheet, and generate a slide per row in one deck, or a separate file and PDF per row. Your design, fonts and images are kept. Runs in your own Google account.",
  category: "powerpoint-documents",
  version: "1.0.0",
  delivery: "sheets-template",
  sourcePath: "apps-script/sheet-to-slides",
  keywords: [
    "google slides from google sheets",
    "generate certificates from google sheets",
    "bulk certificates google slides free",
    "mail merge google slides",
    "create slides from spreadsheet data",
    "google slides template placeholders",
    "make id cards from sheet",
  ],
  faq: [
    {
      question: "How do placeholders work in the template?",
      answer:
        "Type a column name from your sheet inside double curly brackets, for example {{Name}} or {{Organisation}}, anywhere in a text box or table on your slide. Each generated slide gets that row's value with the same font, size and colour.",
    },
    {
      question: "One deck or one file per row?",
      answer:
        "Choose One deck, a slide per row for things like a speaker or product deck. Choose One file per row for certificates or letters, and turn on PDFs to get a PDF for each person as well.",
    },
    {
      question: "Will my template be changed?",
      answer:
        "No. The script always works on copies saved in an output folder in your Drive. Your template stays exactly as it is.",
    },
    {
      question: "What if I add more rows later?",
      answer:
        "Run Generate slides again. Rows already marked Done are skipped, so only new rows are generated. Use Start over to regenerate everything.",
    },
    {
      question: "Why does Google ask for Drive access and say the app isn't verified?",
      answer:
        "The script needs Drive to copy your template and save the new files and PDFs. The script in your copy is your own private copy that Google hasn't reviewed, so choose Advanced, then Go to the project. It works only in your account and sends nothing to GridUnfurl.",
    },
  ],
} as const;

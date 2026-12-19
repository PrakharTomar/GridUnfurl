export const gmailToSheetMeta = {
  slug: "gmail-to-sheet",
  title: "Gmail to Sheet Extractor",
  oneLineResult: "Copy the emails you choose from Gmail into a Google Sheet, and turn them into a contact list.",
  description:
    "Pick emails by sender, subject, label, dates or attachments. Each one becomes a row with date, sender, recipients, subject, the start of the text, attachment names and a link. Build a list of everyone who wrote to you in one click. Read-only, and it runs in your own Google account.",
  category: "email",
  version: "1.0.0",
  delivery: "sheets-template",
  sourcePath: "apps-script/gmail-to-sheet",
  keywords: [
    "export gmail to google sheets",
    "gmail to spreadsheet free",
    "extract emails from gmail to excel",
    "export gmail contacts who emailed me",
    "save gmail emails to sheet",
    "extract email addresses from gmail",
    "gmail export by label",
  ],
  faq: [
    {
      question: "Can it change or delete my emails?",
      answer:
        "No. It only reads emails that match your search and copies details into your sheet. It never sends, labels, moves or deletes anything, and you can check this in the public source code.",
    },
    {
      question: "How do I choose which emails to copy?",
      answer:
        "Fill in any of the fields in the Settings tab: From, To, Subject contains, Words, Label, After date, Before date and Has attachment. Leave a field empty to ignore it. Preview search shows how many conversations match before you copy anything.",
    },
    {
      question: "What if I have thousands of emails?",
      answer:
        "Each run copies up to 2,000 emails and stops safely at Google's time limit. Run it again and it continues; emails already in the sheet are skipped, so nothing is duplicated.",
    },
    {
      question: "How is the contact list made?",
      answer:
        "Build contact list groups the copied emails by sender and shows each person's name, email, how many emails they sent, and their first and last email date, with the most active senders first.",
    },
    {
      question: "Why does Google say the app isn't verified?",
      answer:
        "When you make a copy, the script becomes your own private copy, which Google hasn't reviewed. Choose Advanced, then Go to the project, to allow it. It only works in your copy of the sheet and your Gmail, and GridUnfurl never sees your data.",
    },
  ],
} as const;

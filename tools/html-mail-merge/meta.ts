export const htmlMailMergeMeta = {
  slug: "html-mail-merge",
  title: "HTML Mail Merge for Gmail",
  oneLineResult: "Send a personalised copy of one Gmail draft to everyone in a Google Sheet.",
  description:
    "Write your email once in Gmail with {{First name}}-style placeholders, list people in a sheet, preview, send yourself a test, then send. Formatting, images and attachments come from your draft. Runs in your own Google account.",
  category: "email",
  version: "1.2.0",
  delivery: "sheets-template",
  sourcePath: "apps-script/html-mail-merge",
  keywords: [
    "gmail mail merge free",
    "mail merge google sheets gmail",
    "send personalised emails from google sheets",
    "bulk email from gmail with name",
    "html mail merge gmail",
    "mail merge with attachments gmail",
    "mail merge without add-on",
  ],
  faq: [
    {
      question: "What are the {{ }} placeholders?",
      answer:
        "They mark where each person's details go. Type a column header from your sheet inside double curly brackets, for example {{First name}} or {{Company}}, in the draft's subject or body. When you send, each email gets that person's value from the matching column.",
    },
    {
      question: "Are there ready-made email templates?",
      answer:
        "Yes. Six templates (event invitation, meeting follow-up, payment reminder, thank-you, introduction and update) can be copied in one click and pasted into a Gmail draft. Blue {{ }} parts fill in per person; replace the yellow [bracketed] parts once in Gmail.",
    },
    {
      question: "Why does Google say the app isn't verified?",
      answer:
        "When you make a copy, the script becomes your own private copy, which Google hasn't reviewed. Choose Advanced, then Go to the project, to allow it. It only works in your copy of the sheet and your Gmail, and GridUnfurl never sees your data. You can read every line of the code first.",
    },
    {
      question: "How many emails can I send?",
      answer:
        "Gmail sets the limit: about 100 recipients a day on a free account and more on Google Workspace. Preview shows your remaining quota, and if you hit the limit, just run Send emails again the next day. Rows already marked Sent are never sent twice.",
    },
    {
      question: "Can I use formatting, images and attachments?",
      answer:
        "Yes. Design the email as a normal Gmail draft with bold text, links, inline images and attachments. Every copy keeps them.",
    },
    {
      question: "Can I add Cc or Bcc for some people?",
      answer:
        "Yes. Add a Cc or Bcc column to the Recipients sheet; several addresses can go in one cell, separated by commas or semicolons.",
    },
    {
      question: "What happens if a placeholder is misspelled?",
      answer:
        "Nothing is sent. Preview and Send stop with a message naming the placeholder that has no matching column, so you never send an email with {{Frist name}} in it.",
    },
  ],
} as const;

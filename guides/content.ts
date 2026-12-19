/**
 * Plain-language how-to guides, one per tool, written for what people search.
 * Each guide explains the job, shows the manual way, then the one-click way.
 */

export type Guide = {
  slug: string;
  toolSlug: string;
  /** H1 and <title>: phrased the way people search. */
  title: string;
  /** Meta description, under ~155 characters. */
  description: string;
  intro: string;
  useFor: string[];
  steps: { title: string; body: string }[];
  /** How people usually do it by hand, and why it hurts. */
  manual: { title: string; body: string };
  tips: string[];
  faq: { question: string; answer: string }[];
  readMinutes: number;
};

export const guides: Guide[] = [
  {
    slug: "match-two-excel-lists",
    toolSlug: "list-matcher",
    title: "How to match two Excel lists by name, phone or email",
    description: "Compare two spreadsheets and find the people on both, even when names are spelled differently. Free, no upload, no formulas.",
    intro:
      "You have two lists, maybe registrations and attendees, or a CRM export and an event sheet, and you need to know who appears on both. The names are never typed the same way twice, so a simple lookup misses half the matches.",
    useFor: ["Checking who registered and who actually attended", "Finding which leads are already customers", "Reconciling two vendor or member lists"],
    steps: [
      { title: "Open the List Matcher", body: "It runs in your browser. Nothing is uploaded, so it's safe for customer or staff lists." },
      { title: "Add both files", body: "Drop in your list and the reference list. CSV and Excel files both work, and the sheets don't need the same column order." },
      { title: "Check the columns", body: "The tool guesses which columns hold names, phone numbers and emails. Fix any guess that's wrong." },
      { title: "Review the close calls", body: "Exact matches are done for you. For near matches like \"Meera I.\" and \"Meera Iyer\", accept or reject each suggestion. You can see why each was suggested." },
      { title: "Download the result", body: "You get one workbook with matched rows, rows found only in one list, and the decisions you made." },
    ],
    manual: {
      title: "The manual way: VLOOKUP or XLOOKUP",
      body: "In Excel you would add a column with =XLOOKUP(A2, Reference!A:A, Reference!A:A, \"Not found\"). It works only when both cells match character for character. Extra spaces, capital letters, \"+91\" in one phone number and not the other, or a shortened name all show up as \"Not found\". You end up cleaning both sheets by hand first, then checking misses one by one.",
    },
    tips: [
      "Phone numbers and emails are the strongest match keys. Map them if you have them, even if names are also present.",
      "If the lists are messy, run them through the Data Cleaner first for even better matches.",
      "Your review decisions are kept in the download, so you can show someone else why two rows were treated as the same person.",
    ],
    faq: [
      { question: "Can I match an Excel file against a CSV?", answer: "Yes. Each side can be .xlsx or .csv, and the two files don't need matching layouts." },
      { question: "Does it handle different spellings?", answer: "Yes. It suggests likely matches for different spellings, initials and formats, and you confirm each one." },
      { question: "Is my data uploaded?", answer: "No. Both files are read and compared inside your browser." },
    ],
    readMinutes: 3,
  },
  {
    slug: "clean-messy-contact-data-excel",
    toolSlug: "data-cleaner",
    title: "How to clean messy names, phone numbers and emails in Excel",
    description: "Fix extra spaces, ALL CAPS names, mixed phone formats and email typos in one pass, with every change listed. Free and private.",
    intro:
      "Contact lists collected from forms, events and old spreadsheets come with names in all capitals, numbers with and without country codes, and emails like name@gmial.com. Cleaning them cell by cell takes hours.",
    useFor: ["Preparing a list for a mail merge or WhatsApp broadcast", "Tidying form responses before sharing them", "Getting a list ready to match against another one"],
    steps: [
      { title: "Open the Data Cleaner", body: "Your file is read in the browser and never leaves your computer." },
      { title: "Choose your file", body: "Drop in a CSV or Excel file of contacts." },
      { title: "Pick what to clean", body: "Choose the name, phone and email columns. Phone numbers are formatted the Indian way by default, and international numbers keep their own country code." },
      { title: "Review the changes", body: "Every change is listed as before and after, so you can check nothing important was altered." },
      { title: "Download", body: "You get a new workbook with the clean data and a sheet of every change made. Your original stays as it was." },
    ],
    manual: {
      title: "The manual way: TRIM, PROPER and lots of find-and-replace",
      body: "Excel has =TRIM() for spaces and =PROPER() for capitals, but PROPER turns \"McDonald\" into \"Mcdonald\" and does nothing for phone formats. Phone numbers need SUBSTITUTE chains to strip dashes, spaces and leading zeros, and email typos have to be spotted by eye. Every formula also needs copying down and pasting as values afterwards.",
    },
    tips: [
      "Keep the change log sheet. It's proof of what was edited if anyone asks.",
      "Clean both lists before running a match. Matching works far better on clean data.",
      "Spot-check a few international numbers in the preview before downloading.",
    ],
    faq: [
      { question: "Does it understand Indian phone numbers?", answer: "Yes. It recognises 10-digit mobiles, numbers starting with 0 or +91, and formats them consistently. Numbers from other countries keep their country code." },
      { question: "Will it change my original file?", answer: "No. It creates a new file. Your original is not touched." },
      { question: "Can I see what was changed?", answer: "Yes. Every change is listed before you download, and again in the downloaded file." },
    ],
    readMinutes: 3,
  },
  {
    slug: "remove-duplicate-rows-excel",
    toolSlug: "duplicate-finder",
    title: "How to find and remove duplicate rows in Excel or CSV",
    description: "Find exact and near-duplicate rows, see them grouped, keep the first copy and download a clean file. Free, no upload.",
    intro:
      "Duplicates creep in when lists are merged, forms are submitted twice or data is copied between sheets. Excel's built-in button removes exact copies, but \"Asha Rao\" and \"asha rao \" slip through.",
    useFor: ["Cleaning a mailing list before sending", "De-duplicating merged registration sheets", "Counting unique customers or leads correctly"],
    steps: [
      { title: "Open the Duplicate Finder", body: "Runs in your browser, so the file stays with you." },
      { title: "Choose your file", body: "Drop in a CSV or Excel file." },
      { title: "Pick the columns that define a duplicate", body: "For example email only, or name and phone together." },
      { title: "Choose exact or fuzzy", body: "Exact catches identical values after ignoring capitals and spaces. Fuzzy also catches small spelling differences, and you can set how strict it is." },
      { title: "Review and download", body: "Check the duplicate groups, then download a workbook with the clean rows and a sheet of what was removed." },
    ],
    manual: {
      title: "The manual way: Remove Duplicates or COUNTIF",
      body: "Data → Remove Duplicates deletes exact copies with no record of what went. Adding =COUNTIF(A:A, A2)>1 shows repeats but treats \"ASHA@MAIL.COM\" and \"asha@mail.com \" as different, and does nothing for spelling slips.",
    },
    tips: [
      "Use email as the duplicate key when you have it. It's the most reliable single column.",
      "Start with exact mode. Try fuzzy only if you still see repeats.",
      "The removed-rows sheet lets you restore anything that was wrongly removed.",
    ],
    faq: [
      { question: "Which copy is kept?", answer: "The first one in your file is kept. Later copies are listed as removed." },
      { question: "What's fuzzy mode?", answer: "It treats very similar values, like a missing letter, as the same. You control how similar they have to be." },
      { question: "Are my rows uploaded?", answer: "No. Everything happens in your browser." },
    ],
    readMinutes: 3,
  },
  {
    slug: "split-full-name-first-last-excel",
    toolSlug: "column-splitter",
    title: "How to split full names into first and last name in Excel",
    description: "Split a full-name, email or comma-separated column into separate columns in seconds, with a preview first. Free and private.",
    intro:
      "Mail merges, CRMs and certificates often want \"First name\" on its own, but your sheet has one \"Full name\" column. Splitting it by hand is slow, and Text to Columns breaks on middle names.",
    useFor: ["Getting a first-name column for personalised emails", "Splitting emails into username and domain", "Breaking up \"City, State\" or similar columns"],
    steps: [
      { title: "Open the Column Splitter", body: "It runs in your browser." },
      { title: "Choose your file", body: "Drop in a CSV or Excel file." },
      { title: "Pick the column and the type of split", body: "Full name, email address, or your own separator such as a comma or a dash." },
      { title: "Check the preview", body: "See the new columns before anything is saved." },
      { title: "Download", body: "You get a new workbook with the added columns. The original column is kept." },
    ],
    manual: {
      title: "The manual way: Text to Columns or LEFT/FIND",
      body: "Text to Columns splits on every space, so \"Mohan Lal Sharma\" lands in three columns and the rest of the row shifts. A formula like =LEFT(A2, FIND(\" \", A2)-1) gets the first name but fails on single names and leading spaces.",
    },
    tips: [
      "For mail merges, splitting out just the first name is usually enough.",
      "Clean the names first if some are in ALL CAPS.",
      "Splitting emails by domain is a quick way to group contacts by company.",
    ],
    faq: [
      { question: "What happens with middle names?", answer: "The first word becomes the first name and the rest stays together as the last name, so nothing is lost." },
      { question: "Can I use my own separator?", answer: "Yes. Choose a custom split and type the character to split on." },
      { question: "Is the original column removed?", answer: "No. The new columns are added and the original stays." },
    ],
    readMinutes: 2,
  },
  {
    slug: "merge-two-excel-sheets-common-column",
    toolSlug: "sheet-merger",
    title: "How to merge two Excel sheets on a common column",
    description: "Join two spreadsheets on a shared ID, email or name, like VLOOKUP but for every column at once. Preview, then download. Free.",
    intro:
      "Orders are in one file and customer details in another, and you need them side by side. The usual answer is a stack of VLOOKUPs, one per column you want to bring across.",
    useFor: ["Adding customer details to an orders list", "Combining attendance with registration details", "Bringing two exports from different systems together"],
    steps: [
      { title: "Open the Sheet Merger", body: "Your files stay in your browser." },
      { title: "Add both files", body: "Choose the two CSV or Excel files to combine." },
      { title: "Pick the shared column", body: "Choose the column that links them, such as customer ID or email, in each file." },
      { title: "Choose what to keep", body: "Only rows found in both, all rows from the first file, all from the second, or everything." },
      { title: "Review and download", body: "Check the merged preview and rows that didn't match, then download one workbook." },
    ],
    manual: {
      title: "The manual way: one VLOOKUP per column",
      body: "To bring five columns across you write five VLOOKUPs, count column numbers, and lock ranges with $ signs. A single extra space in an ID returns #N/A, and rows that exist only in the second file are silently left out.",
    },
    tips: [
      "IDs and emails make better links than names.",
      "\"Keep all rows from the first file\" behaves like a VLOOKUP. Start there if unsure.",
      "Check the unmatched rows sheet. It usually points to typos in the IDs.",
    ],
    faq: [
      { question: "Is this the same as VLOOKUP?", answer: "It gives the same result as VLOOKUP for every column at once, plus a list of rows that didn't match." },
      { question: "Does capitalisation or spacing matter?", answer: "No. Capitals and extra spaces are ignored when matching." },
      { question: "Can it match small spelling mistakes?", answer: "Yes, if you turn on fuzzy matching. You review those matches before downloading." },
    ],
    readMinutes: 3,
  },
  {
    slug: "format-csv-export-excel",
    toolSlug: "excel-formatter",
    title: "How to turn a raw CSV export into a clean Excel sheet",
    description: "Readable headers, sensible column widths, real dates and Indian or international number formats, in one click. Free, no upload.",
    intro:
      "Exports from portals and software open in Excel as a wall of squeezed columns, dates that turn into numbers, and long IDs shown as 1.23E+11. Making it presentable takes longer than the actual work.",
    useFor: ["Sharing a system export with your manager", "Making a report readable before printing", "Fixing dates and long numbers that Excel scrambles"],
    steps: [
      { title: "Open the Excel Formatter", body: "Runs in your browser." },
      { title: "Choose your file", body: "Drop in the CSV or Excel export." },
      { title: "Pick your number style", body: "Indian (12,34,567) or international (1,234,567), and how dates should look." },
      { title: "Check the preview", body: "See headers, widths and formats before saving." },
      { title: "Download", body: "You get a formatted .xlsx with a frozen header row. The numbers are still real numbers you can add up." },
    ],
    manual: {
      title: "The manual way: lots of clicking",
      body: "Widen every column, bold and freeze the header, select number columns and set a custom format, re-type dates Excel misread, and turn long IDs into text so they stop showing as 1.23E+11. You have to do it again next time the report is exported.",
    },
    tips: [
      "Save as .xlsx rather than back to .csv. CSV can't keep any formatting.",
      "Use the Indian format for reports going to Indian teams. Lakh and crore grouping is much easier to read.",
      "If a date column looks wrong in the preview, check whether your source uses day-first or month-first dates.",
    ],
    faq: [
      { question: "Why do my dates get scrambled in Excel?", answer: "Excel guesses date formats when opening a CSV and often swaps day and month. The formatter reads them properly and saves real dates." },
      { question: "Will my numbers still work in formulas?", answer: "Yes. Only the display changes. The values stay numbers." },
      { question: "Is my file uploaded?", answer: "No. It's processed in your browser." },
    ],
    readMinutes: 2,
  },
  {
    slug: "convert-pdf-table-to-excel-free",
    toolSlug: "pdf-table-to-excel",
    title: "How to convert a PDF table to Excel for free",
    description: "Pull tables out of a text-based PDF into an editable Excel file, page by page if you like. Free, private, no upload.",
    intro:
      "Statements, price lists and reports often arrive as PDFs, and copying the table out pastes everything into one column. Most free converters ask you to upload the file to their server first.",
    useFor: ["Getting a price list or rate card into Excel", "Pulling a report table out for analysis", "Converting statements you need to total or filter"],
    steps: [
      { title: "Open PDF Table to Excel", body: "The PDF is read in your browser and never uploaded." },
      { title: "Choose your PDF", body: "It needs to be a PDF where you can select the text. Scanned images won't work." },
      { title: "Choose how to lay it out", body: "All pages in one sheet, or each page on its own sheet." },
      { title: "Check the preview", body: "Look at the detected columns before saving." },
      { title: "Download", body: "You get an .xlsx you can sort, filter and total." },
    ],
    manual: {
      title: "The manual way: copy, paste, Text to Columns",
      body: "Copying a PDF table usually pastes each row as a single line. Text to Columns then splits on spaces, which breaks any item name that contains a space, so columns drift out of line and have to be fixed by hand.",
    },
    tips: [
      "Try selecting some text in the PDF first. If you can't, it's a scan and needs OCR instead.",
      "Use a sheet per page when each page holds a different table.",
      "For sensitive documents like bank statements, a tool that doesn't upload matters.",
    ],
    faq: [
      { question: "Can I convert a scanned PDF?", answer: "Not yet. It works on PDFs with selectable text, which most PDFs made by software are." },
      { question: "Is my PDF uploaded?", answer: "No. It's read entirely in your browser." },
      { question: "Can each page go on a separate sheet?", answer: "Yes. Choose that option before converting." },
    ],
    readMinutes: 2,
  },
  {
    slug: "make-dashboard-from-excel",
    toolSlug: "instant-dashboard",
    title: "How to make a dashboard from Excel data in seconds",
    description: "Drop in sales, HR, inventory or any table and get the right KPIs and charts, with filters and an Excel report. Free, no sign-up.",
    intro:
      "You need a quick view of the numbers for a meeting, but building pivot tables and charts in Excel takes an afternoon and still looks rough. Most dashboard tools want an account and your data on their servers.",
    useFor: ["A quick sales or expense summary before a review", "Looking at HR, leads or ticket data at a glance", "Spotting trends in any spreadsheet you've been sent"],
    steps: [
      { title: "Open the Instant Dashboard", body: "Your file is read in your browser." },
      { title: "Choose your file", body: "Any CSV or Excel table works: sales, staff, stock, expenses, leads, survey answers and more." },
      { title: "Let it read the data", body: "It works out what kind of data it is and which columns are amounts, dates and categories, then picks KPIs and charts to match." },
      { title: "Adjust and filter", body: "Change any chart, fix a column it read wrongly, and filter by date or group." },
      { title: "Download the report", body: "Save an Excel workbook with the summary tables behind every chart." },
    ],
    manual: {
      title: "The manual way: pivot tables and charts",
      body: "Insert a pivot table, drag fields, group dates by month, insert a chart, format it, and repeat for every view you want. Change the data and several pivots need refreshing, and the layout rarely survives being sent to someone else.",
    },
    tips: [
      "Clear column headers like \"Order date\" and \"Amount\" help the tool pick the right charts.",
      "If a number column is read as text, change its type and the charts update.",
      "The downloaded report is plain Excel, so anyone can open it without an account.",
    ],
    faq: [
      { question: "What data does it work with?", answer: "Most tables: sales, HR, inventory, expenses, leads, tickets, survey results and more. It adapts the charts to the data." },
      { question: "Can I change the charts?", answer: "Yes. You can change chart type, measure and grouping, and filter the whole dashboard." },
      { question: "Is my data uploaded?", answer: "No. It's analysed in your browser." },
    ],
    readMinutes: 3,
  },
  {
    slug: "excel-rows-to-powerpoint-slides",
    toolSlug: "excel-to-powerpoint",
    title: "How to turn Excel rows into PowerPoint slides",
    description: "Make one slide per row (speakers, products, candidates) or split a long table across slides. Pick a theme, download a .pptx. Free.",
    intro:
      "Speaker profiles, product lists or candidate shortlists live in a spreadsheet, but the meeting needs slides. Copying each row into a slide by hand is slow and easy to get wrong.",
    useFor: ["One slide per speaker for an event", "Product or project summary slides", "Putting a long table on slides without cramming it"],
    steps: [
      { title: "Open Excel to PowerPoint", body: "Runs in your browser." },
      { title: "Choose your file", body: "Drop in a CSV or Excel file." },
      { title: "Pick a layout", body: "One slide per row, or a table split across as many slides as it needs." },
      { title: "Choose columns and a theme", body: "Pick which columns appear and how the slides look, then preview the first few." },
      { title: "Download", body: "Save a .pptx you can edit in PowerPoint, Keynote or Google Slides." },
    ],
    manual: {
      title: "The manual way: copy and paste, slide by slide",
      body: "Duplicate a slide, copy each cell, paste, fix the formatting, repeat for every row. A pasted Excel table either overflows the slide or shrinks to unreadable text.",
    },
    tips: [
      "Keep the title column short. It becomes the slide heading.",
      "Use the table layout for long lists and one slide per row for profiles.",
      "For certificates or a design of your own, use Sheet to Google Slides instead.",
    ],
    faq: [
      { question: "Can I edit the slides afterwards?", answer: "Yes. It's a normal .pptx file." },
      { question: "Is there a limit?", answer: "Up to 300 slides per file." },
      { question: "Is my file uploaded?", answer: "No. The slides are built in your browser." },
    ],
    readMinutes: 2,
  },
  {
    slug: "bulk-certificates-google-sheets-slides",
    toolSlug: "sheet-to-slides",
    title: "How to make certificates in bulk with Google Sheets and Slides",
    description: "Design one certificate in Google Slides, list names in a sheet, and get a slide or a PDF for every person. Free, runs in your Google account.",
    intro:
      "A workshop ends and 150 people need a certificate with their own name on it. Editing the name on a slide 150 times, then exporting each one, takes a whole day.",
    useFor: ["Participation and completion certificates", "ID cards and name badges", "Personalised invitations or one-pagers"],
    steps: [
      { title: "Make a copy of the template", body: "The Sheet to Google Slides page has a button that copies a ready-made sheet into your own Google Drive." },
      { title: "Design your slide", body: "In Google Slides, write {{Name}} or any column header in double curly brackets where each person's details should go." },
      { title: "List people in the sheet", body: "One row per person, with column headers matching your placeholders." },
      { title: "Choose the output", body: "One deck with a slide per row, or a separate file and PDF for each person." },
      { title: "Generate", body: "Run it from the sheet's menu. Your design, fonts and images are kept." },
    ],
    manual: {
      title: "The manual way: edit, export, repeat",
      body: "Duplicate the slide, type the next name, check the spacing, download as PDF, rename the file. Repeat for every person. One typo means finding and redoing that file.",
    },
    tips: [
      "Make the name text box wide enough for the longest name in your list.",
      "Generate for two or three rows first to check the layout.",
      "Choose one PDF per person when each person gets their certificate by email.",
    ],
    faq: [
      { question: "Will my template slide be changed?", answer: "No. Copies are made and filled in. Your original design stays as it is." },
      { question: "Why does Google say the app isn't verified?", answer: "The script runs in your own copy of the sheet. Google shows this notice for personal scripts. It only works with your own files." },
      { question: "Can I add more people later?", answer: "Yes. Add rows and generate again." },
    ],
    readMinutes: 3,
  },
  {
    slug: "gmail-mail-merge-google-sheets",
    toolSlug: "html-mail-merge",
    title: "How to send a mail merge from Gmail with Google Sheets",
    description: "Send a personal copy of one Gmail draft to everyone in a sheet, with {{First name}} placeholders, formatting and attachments. Free.",
    intro:
      "You need to send the same email to 80 people, each starting with their own name. BCC looks impersonal and lands in spam, and copying each email by hand takes all afternoon.",
    useFor: ["Event invitations and reminders", "Personal follow-ups to leads or applicants", "Sharing results or documents with a list of people"],
    steps: [
      { title: "Make a copy of the template", body: "The HTML Mail Merge page has a button that copies a ready-made sheet into your own Google Drive." },
      { title: "Write your email in Gmail", body: "Save it as a draft. Type {{First name}} or any column header in double curly brackets wherever a personal detail should go. Formatting, images and attachments all carry over." },
      { title: "List your recipients", body: "One row per person, with an Email column and a column for each placeholder." },
      { title: "Preview and send a test", body: "Check how many emails will go out, preview the first one, and send a test to yourself." },
      { title: "Send", body: "Each row is marked as sent with the time, so you can see who got it." },
    ],
    manual: {
      title: "The manual way: copy, paste, change the name",
      body: "Open the draft, change the name, send, open it again, change the name again. Or put everyone in BCC, which loses the personal greeting and often triggers spam filters.",
    },
    tips: [
      "Always send yourself a test first. It catches misspelled placeholders.",
      "Placeholder names must match the column headers. Capitals and spaces inside the brackets don't matter.",
      "Google limits how many emails you can send a day. Large lists can be sent over a couple of days.",
    ],
    faq: [
      { question: "What are the {{ }} placeholders?", answer: "They're column headers in double curly brackets. Each one is replaced with that person's value from the sheet." },
      { question: "Can I include images and attachments?", answer: "Yes. Whatever is in your Gmail draft is sent to everyone." },
      { question: "Does it send from my own Gmail?", answer: "Yes. Emails go from your own account and appear in your Sent folder." },
    ],
    readMinutes: 3,
  },
  {
    slug: "export-gmail-emails-to-google-sheets",
    toolSlug: "gmail-to-sheet",
    title: "How to export Gmail emails to Google Sheets",
    description: "Copy the emails you choose, by sender, subject, label or date, into a Google Sheet with one row per email. Read-only and free.",
    intro:
      "Invoices, applications or enquiries are sitting in your inbox and you need them as a list: who sent what, and when. Copying each one into a sheet by hand is tedious and easy to miss.",
    useFor: ["Listing invoices or receipts from a supplier", "Tracking job applications or enquiries", "Building a contact list of everyone who wrote to you"],
    steps: [
      { title: "Make a copy of the template", body: "The Gmail to Sheet page has a button that copies a ready-made sheet into your own Google Drive." },
      { title: "Say which emails you want", body: "Fill in the search fields: sender, subject words, label, date range or has-attachment." },
      { title: "Copy the emails", body: "Run it from the sheet's menu. Each email becomes a row with date, sender, recipients, subject, the start of the message, attachment names and a link back to it." },
      { title: "Build a contact list (optional)", body: "Make a list of everyone who wrote to you, one row per person." },
    ],
    manual: {
      title: "The manual way: open, copy, paste",
      body: "Search Gmail, open each email, copy the sender, date and subject into a sheet, go back and open the next. With a few hundred emails that's hours of work, and it's easy to skip one.",
    },
    tips: [
      "Use a date range to keep runs quick when you have thousands of emails.",
      "Labels are the easiest way to pick a set of emails. Label them in Gmail, then copy by label.",
      "The link column takes you straight back to the original email.",
    ],
    faq: [
      { question: "Can it change or delete my emails?", answer: "No. It only reads emails. Nothing in your inbox is changed." },
      { question: "Where does my data go?", answer: "Only into your own Google Sheet, in your own account." },
      { question: "Why does Google say the app isn't verified?", answer: "The script runs in your own copy of the sheet. Google shows this notice for personal scripts." },
    ],
    readMinutes: 2,
  },
];

export function getGuide(slug: string): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}

export function getGuideForTool(toolSlug: string): Guide | undefined {
  return guides.find((guide) => guide.toolSlug === toolSlug);
}

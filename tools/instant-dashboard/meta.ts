export const instantDashboardMeta = {
  slug: "instant-dashboard",
  title: "Instant Dashboard",
  oneLineResult: "Drop in any spreadsheet and get the right charts and key numbers in seconds.",
  description:
    "Sales, HR, inventory, expenses, leads, tickets, survey results or any other table: we read every column, work out what kind of data it is, and build the charts that fit. Change any chart, filter by date or group, and download an Excel report. Your file stays on your device.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "instant dashboard from excel",
    "create dashboard from spreadsheet online free",
    "automatic charts from csv",
    "excel data to dashboard without power bi",
    "sales dashboard from excel",
    "hr dashboard from employee list",
    "visualize csv online private",
  ],
  faq: [
    {
      question: "What kind of data can I use?",
      answer:
        "Any table with a header row: sales or orders, leads, marketing campaigns, team activity, support tickets, employees, attendance, inventory, expenses, invoices, projects, survey results, event registrations, student results, website analytics, company lists and more. If it's something else, the dashboard still picks charts from the columns themselves.",
    },
    {
      question: "How does it decide which charts to show?",
      answer:
        "It reads each column as a date, a number, a category, a name or an ID, then guesses the kind of data from the column names. Money and quantities are totalled, ratings and prices are averaged, dates become trends, categories become comparisons and shares, and two numbers that move together become a relationship chart. Each chart says why it was chosen.",
    },
    {
      question: "What if a column is read the wrong way?",
      answer:
        "Open Columns and change it, for example from Number to Category. You can also change the kind of data, and edit, remove or add any chart. Everything updates instantly.",
    },
    {
      question: "Can I filter the dashboard?",
      answer:
        "Yes. Pick a date range, or show only one value of a column, such as one region or department. Every number and chart updates, and the Excel report uses the same filters.",
    },
    {
      question: "Are my files uploaded?",
      answer: "No. The file is read and every number is calculated in your browser. Nothing is sent to a server.",
    },
  ],
} as const;

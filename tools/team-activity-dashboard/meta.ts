export const teamActivityDashboardMeta = {
  slug: "team-activity-dashboard",
  title: "Team Activity Dashboard",
  oneLineResult: "Turn a log of calls, emails or meetings into a team dashboard and an Excel report.",
  description:
    "Choose which columns hold the person, date, activity and outcome. See totals, a leaderboard, activity over time and outcomes, then download a formatted Excel report. Names written differently are merged. Your file stays on your device.",
  category: "excel-sheets",
  version: "1.0.0",
  keywords: [
    "team activity dashboard excel",
    "sales call tracker dashboard",
    "calls per person report excel",
    "employee activity report from spreadsheet",
    "outreach tracker dashboard free",
    "daily activity report by team member",
    "summarise activity log excel",
  ],
  faq: [
    {
      question: "What does my file need?",
      answer:
        "One row per activity with at least a person's name and a date. An activity type (Call, Email, Meeting), an outcome (Interested, Won) and a value or amount are optional and add more breakdowns.",
    },
    {
      question: "What if names are written differently?",
      answer:
        "Names are matched ignoring capital letters and extra spaces, so asha rao, Asha Rao and ASHA  RAO count as one person. Rows without a name or with a date we can't read are listed in the summary, not silently dropped.",
    },
    {
      question: "Which date formats work?",
      answer:
        "Excel dates, 2026-01-31, 31/01/2026, 31-Jan-2026, and the same with a time. If your dates are month-first, such as 01/31/2026, turn on Dates are month-first.",
    },
    {
      question: "What is in the Excel report?",
      answer:
        "A Summary sheet, a By person sheet with totals per activity type and outcome, a By day, week or month sheet with one column per person, an outcome breakdown, and the cleaned activity log.",
    },
    {
      question: "Are my files uploaded?",
      answer: "No. The file is read and the dashboard is built in your browser. Nothing is sent to a server.",
    },
  ],
} as const;

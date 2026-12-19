# Spec: Team Activity Dashboard

- Slug: `team-activity-dashboard` · Category: Excel & Sheets · Browser tool · Version 1.0.0
- Result: "Turn a log of calls, emails or meetings into a team dashboard and an Excel report."

## Input
`.csv` / `.xlsx` activity log, up to 50,000 rows, one row per activity. Map columns: Person and Date (required); Activity type, Outcome and Value (optional). Columns are guessed from headers.

## Options
Group by day, week (Monday start) or month; optional From and To dates; month-first dates toggle.

## Rules
- Names are merged ignoring case and extra spaces, and shown in title case. Blank types become "Other"; blank outcomes become "No outcome".
- Dates: Excel dates, ISO, DD/MM/YYYY, DD-Mon-YYYY, each with an optional time.
- Rows with no name, an unreadable date, or a date outside the range are counted and reported, never silently dropped.
- Values parse "₹ 1,23,456" and plain numbers.

## Output
- On the page: KPIs (activities, people, per person per active day, total value or active days), a leaderboard with stacked bars by type (top 15), activity over time, and outcomes with shares.
- Excel report: Summary, By person (types, outcomes, value, active days, first and last activity), By day/week/month (one column per person), By outcome, and the cleaned Activity log.

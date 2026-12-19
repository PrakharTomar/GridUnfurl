# Spec: Instant Dashboard

- Slug: `instant-dashboard` · Category: Excel & Sheets · Browser tool · Version 1.0.0 (replaces Team Activity Dashboard)
- Result: "Drop in any spreadsheet and get the right charts and key numbers in seconds."

## How it works
1. **Read:** `.csv` / `.xlsx`, up to 50,000 rows; header row auto-detected. Every cell is parsed once: text, number (₹ $ € £, commas, brackets, %), and date (ISO, DD/MM, DD-Mon, with time, "March 2026"). Spelling variants are merged (north / North / NORTH → the most common form, ties prefer "North").
2. **Profile columns:** Date, Number, Category, Name (unique labels), ID (ignored: codes, phones, rank) or Long text (ignored). Money and percent formats are detected from symbols and headers. Users can override any column in **Columns**.
3. **Detect the kind of data** (16 types plus "Something else"): sales and orders; leads and CRM; marketing campaigns; team activity; support tickets; employees and HR; attendance; inventory; expenses; invoices; projects and tasks; survey and feedback; event registrations; students and results; website analytics; company or customer lists. The type sets what one row is called and which numbers and groups come first. "Snapshot" types (lists such as HR or companies) don't treat dates as the story.
4. **Recommend up to 8 charts, each with a one-line reason:** trend over time (auto grain), comparisons by the best groups, a share donut (6 or fewer groups), top 10 names by the main number, the spread of the main number, a relationship between the most correlated pair of numbers (|r| ≥ 0.3), and a two-group table only when most combinations exist.
5. **KPIs:** row count, up to 3 main numbers (totals; averages for ratings, prices, salaries and percents), unique customers or people for the type, and days covered for event-style data.

## Interaction
Switch the data type; set a date range (with a choice of date column) and "Show only" one value; edit any chart (type, group, value, total/average/min/max, time grain); remove charts; add charts; month-first dates. Animated charts, count-up KPIs, reduced-motion respected.

## Output
Excel report: Summary (KPIs), one sheet per chart's numbers, and a Columns guide (how each column was read). Uses the current filters.

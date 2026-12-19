# Spec: Sheet to Google Slides Generator

- Slug: `sheet-to-slides` · Category: PowerPoint & Documents · Delivery: Google Sheets template · Version 1.0.0
- Result: "Fill a Google Slides template from each row of a sheet: certificates, ID cards, speaker slides."

## Menu
1. **Set up sheets:** Data (sample rows), Settings (template link, output, PDFs, file name, folder), How to use.
2. **Create a sample template:** makes a certificate slide with {{Name}}, {{Designation}}, {{Organisation}}, {{Event}} and links it in Settings.
3. **Check template:** lists the placeholders and names any with no matching column; counts the rows ready.
4. **Generate slides:**
   - One deck, a slide per row: copies the template, appends a copy of its slides for each row, then removes the original slides. Resumes across runs.
   - One file per row: copies the template per row with a pattern file name (e.g. "Certificate - {{Name}}"), and optionally saves a PDF.
   - Writes Slides status (Done or Failed), Slides link and, when PDFs are on, PDF link. Done rows are skipped.
5. **Start over:** clears the status marks.

## Rules
Placeholders match columns ignoring case and spacing; generation stops before starting if any is missing. The template itself is never edited (a test enforces this). Time-safe at about 4.5 minutes per run. Template link from `NEXT_PUBLIC_TEMPLATE_SHEET_TO_SLIDES`.

# Spec: Excel to PowerPoint

- Slug: `excel-to-powerpoint` · Category: PowerPoint & Documents · Version 1.0.0
- Result: "Turn spreadsheet rows into a ready-to-edit PowerPoint deck in one click."
- Browser tool (PptxGenJS in a Web Worker). Reuses the Formatter's file reading.

## Input
`.csv` / `.xlsx`, up to 50,000 rows; header row auto-detected (title rows above it are skipped).

## Layouts
- **One slide per row:** heading column, optional second line, up to 8 detail columns shown as label/value (two columns when more than 4). Empty values are left off. Rows with an empty heading become "Row N" (warned).
- **Table slides:** up to 8 columns, 5–20 rows per slide (default 12), header repeated, "2 of 9" page labels.
- Optional title slide (deck title defaults to the sheet name, plus a subtitle).
- Themes: Clean blue · Dark · Minimal. 16:9, Arial, real text boxes and tables (editable).

## Limits and errors
- Max 300 slides; the UI shows the slide count live and blocks with a plain message above the limit.
- Values over 280 characters are shortened with "…" (warned).

## Output
`<file>-slides.pptx`, preview of the first 6 slides before download. Original file never changed.

## Fixtures
`speakers.csv` (quoted commas, blank heading, long bio), `products.xlsx` (merged title, header row 3, leading-zero SKUs, blank row), `monthly-report.csv` (semicolons, 130 rows).

# Spec: One-click Excel Formatter

- Slug: `excel-formatter` · URL `/tools/excel-formatter` · Category: Excel & Sheets · Version 1.0.0
- One-line result: "Turn a raw export into a clean, readable Excel sheet in one click."
- Runs as: browser tool. Follow every rule in AGENTS.md (worker, no network, preview, original untouched).
- If `specs/excel-formatter-research.md` exists, take keywords and FAQ from it; otherwise write 5 plain FAQ entries.

## Input
- One `.xlsx` or `.csv` file, up to 50,000 rows. Above that: refuse with "This file has N rows. The free limit is 50,000."
- CSV: auto-detect delimiter (comma, semicolon, tab) and encoding (UTF-8 with or without BOM; fall back to Windows-1252).
- XLSX with several sheets: a dropdown to pick one sheet (default: first non-empty).
- Header row: auto-detect as the first row where most cells are non-empty text; user can change the row number.

## Column types (detected, user can override per column in a small table)
Text · Number · Currency (₹ or $) · Percent · Date · ID/Phone (keep as text)
- A column is ID/Phone if values have leading zeros, start with `+`, or have more than 15 digits. These must never become numbers.
- Numbers stored as text ("1,23,456", "1,234,567", " 42 ") convert to real numbers only when the column type is Number or Currency.
- Dates: parse common forms (DD/MM/YYYY, DD-MMM-YYYY, YYYY-MM-DD, Excel serials). Ambiguous 03/04/2026 is read as DD/MM by default; a toggle switches to MM/DD.

## Options (defaults in bold)
- Header style: **Clean blue** (blue fill, white bold, wrap) · Grey · Minimal (bold + bottom border)
- Borders: **thin on all cells** · header only · none
- Column widths: **auto** (from longest value in the first 1,000 rows, min 8, max 60 characters; wrap text when capped)
- Freeze: **header row** · header row + first column · none
- Filter buttons on header: **on**
- Number grouping: **Indian (12,34,567)** · International (1,234,567)
  - Indian format code: `[>=10000000]##\,##\,##\,##0;[>=100000]##\,##\,##0;##,##0` (negatives fall back to `#,##0`)
- Decimals: **2** for Currency, 0 for whole-number columns, keep up to 2 otherwise
- Date display: **DD-MMM-YYYY** · YYYY-MM-DD · DD/MM/YYYY (written as real Excel dates, not text)
- Banded rows: off

## Output
- New file `<original name>-formatted.xlsx`, containing the selected sheet only. Keep formulas and their values.
- Notice above the download button when the input was a multi-sheet xlsx: "Only the selected sheet is included. Charts, pivot tables and macros are not kept."
- Merged cells in the input: unmerge, keep the value in the top-left cell, and say so in the summary.

## Preview and summary
- Styled HTML preview of the first 50 rows.
- Summary line: "12,430 rows · 9 columns: 3 number, 2 date, 4 text".

## Edge cases (each needs a test)
Empty file · header only, no data · duplicate header names (append " (2)") · blank header cells ("Column C") · a column mixing numbers and text (stays Text unless overridden) · very long text · formulas in xlsx · a title block above the header (rows 1–2 merged) · phone numbers with leading zeros · 18-digit IDs.

## Fixtures (`fixtures/excel-formatter/`, all synthetic)
1. `sales-semicolon.csv`: semicolon delimiter, Indian numbers stored as text, mixed date formats, ₹ amounts.
2. `staff-list.xlsx`: merged title in rows 1–2, header in row 3, phone column with leading zeros, an 18-digit ID column.
3. `wide-report.csv`: 40 columns, long text cells, blank header cells.
- The 50,000-row test generates its data in the test; don't commit a huge file.

## Acceptance tests (read the output back with ExcelJS)
- Header fill, bold and wrap applied; freeze pane at A2 (or B2); filter covers the header range.
- Column widths are between 8 and 60.
- Phone and ID columns stay text with leading zeros intact.
- Indian-grouped numbers use the format code above; dates are real date cells with the chosen format.
- Header auto-detected as row 3 in `staff-list.xlsx`.
- The input buffer is byte-identical before and after.
- 50,000 rows × 10 columns finishes in Node in under 10 seconds.

## Housekeeping in the same PR
- Remove the `csv-preview` placeholder tool and its fixture. The homepage hero card shows this tool until the List Matcher ships.
- The search shortcut shows "Ctrl K" on Windows and Linux, and "⌘K" on Mac.

## Out of scope
Conditional formatting, charts, formatting several sheets at once, custom colours or themes.

# Spec: Column Splitter

- Slug: `column-splitter` · URL `/tools/column-splitter` · Category: Excel & Sheets · Version 1.0.0
- One-line result: "Split names, email addresses, or a custom-separated column into two useful columns."
- Runs in the browser; input files stay on the device.
- Derived from the Column Splitter implementation in `Extras/GridUnfurl-Spreadsheet-Tools-Code-Pack.md`.

## Input
- One `.csv` or `.xlsx` file; choose the first non-empty worksheet in an Excel workbook.
- Auto-detect the header row and column names using the existing Excel Formatter helpers.
- Support up to 50,000 non-empty data rows. Show a clear limit message above that.
- Ignore fully blank rows while preserving rows that contain data in any column.
- Let the user select the source column from a dropdown, guessed from the selected split type and headers.

## Split options
- **Full name → First name / Last name:** trim surrounding whitespace, put the first whitespace-delimited token in First name, and keep the remaining tokens together in Last name. A one-word name has an empty Last name.
- **Email → User / Domain:** split at the first `@`, trimming surrounding whitespace from both parts. If there is no `@`, preserve the text in User and leave Domain empty; preserve any additional `@` characters in Domain.
- **Custom separator:** split on the first occurrence of a non-empty literal separator, preserving the remaining text in the second part. If the separator is missing, keep the full value in the first part. Reject an empty separator.
- Empty cells produce two empty cells. Convert the selected source value to display text; retain other source cell values.
- **Insert new columns** immediately after the source column and retain the original. **Replace original column** in place with the two results.
- Default output headers: First name / Last name, User / Domain, or `<source header> 1` / `<source header> 2`. Make output headers unique without changing other headers.

## Output and UI
- Show the first 50 transformed data rows before download, along with selected source column, split type, and rows processed.
- Download a separate `<original name>-column-split.xlsx` workbook with one `Split` worksheet. Do not modify the uploaded file.
- Include a "Try with sample data" action with realistic names, email addresses, and custom-separated values.
- Run reading, splitting, and workbook creation in a Web Worker with visible progress.
- Show plain-language errors; never expose stack traces.
- No network requests after page load. Use the shared tool page's guide and GIF slot.

## Fixtures and tests
- Add at least three messy synthetic CSV fixtures in `fixtures/column-splitter/`.
- Cover multi-word and one-word names, blank values, missing and repeated email separators, custom multi-character separators, missing separators, replacement/insertion placement, duplicate output headers, and the 50,000-row limit.
- Verify workbook headers and preview data for both output modes.
- Include a one-line version entry in `CHANGELOG.md`.

## Out of scope
- Splitting into more than two output columns, custom column mapping beyond selecting one source column, and modifying the original workbook or its formatting.

# Spec: PDF Table → Excel

- Slug: `pdf-table-to-excel` · URL `/tools/pdf-table-to-excel` · Category: Excel & Sheets · Version 1.0.0
- One-line result: "Extract text-based PDF tables into a reviewable Excel workbook."
- Runs fully in the browser. Do not load PDF.js, its worker, or any other asset from a CDN.
- The user confirmed this tool should accept `.pdf`, `.csv`, and `.xlsx` input to satisfy the publishing checklist.

## Input
- Accept one `.pdf`, `.csv`, or `.xlsx` file; output a new `.xlsx` workbook.
- PDF files must contain selectable text. Scanned/image-only PDFs are not OCR'd; explain that plainly.
- CSV uses the existing UTF-8/Windows-1252 decoding and PapaParse delimiter detection.
- For XLSX input, read the first non-empty worksheet.
- Limit spreadsheet inputs to 50,000 non-empty data rows and PDF extraction to 50,000 non-empty rows; show plain-language limit messages.

## PDF extraction
- Extract text positions with a locally bundled `pdfjs-dist` dependency inside a Web Worker.
- Group text by page and line, then sort each line left-to-right and pages in their original order.
- Infer cell boundaries from text-item positions and horizontal gaps; pad uneven rows so every row has the same number of columns.
- Use generated headers `Column 1`, `Column 2`, etc.; no OCR, remote service, or external network request.
- Export mode: one combined sheet with a `Page` column, or one worksheet per PDF page.
- If no page yields a table-like result, report that the PDF may be scanned or have no clear column spacing.

## Output and UI
- Show extraction progress and preview up to the first 50 rows of the first output sheet before download.
- Provide "Try with sample data" using a synthetic, locally generated text-based PDF.
- Download a separate `<original name>-tables.xlsx` workbook with styled headers and sensible column widths. Never modify the input.
- For CSV/XLSX inputs, place the detected table in a `Data` worksheet.
- Use plain-language errors; do not show stack traces.
- Every resource, including PDF.js and its worker, must be bundled locally. No network calls after page load.
- Reuse the shared tool page, including its guide section and GIF slot.

## Fixtures and tests
- Add at least three synthetic PDF fixtures in `fixtures/pdf-table-to-excel/`; also test CSV and XLSX input paths.
- Cover multiple pages, uneven row widths, spaced columns, blank pages, unsupported scanned/no-text PDFs, invalid PDFs, spreadsheet row limits, and PDF page/row ordering.
- Verify output sheet names, headers, page labels, row contents, and workbook styling by reading the XLSX back with ExcelJS.
- Include one version entry in `CHANGELOG.md`.

## Out of scope
- OCR, password removal, image extraction, manual column-boundary adjustment, and preserving PDF layout or workbook formatting.

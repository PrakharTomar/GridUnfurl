# Spec: Sheet Merger

- Slug: `sheet-merger` · URL `/tools/sheet-merger` · Category: Excel & Sheets · Version 1.0.0
- One-line result: "Join two spreadsheets on a shared key and review the merged rows before saving."
- Runs in the browser. Follow every rule in `AGENTS.md`.
- Derived from the Sheet Merger entry in `Extras/GridUnfurl-Spreadsheet-Tools-Code-Pack.md`; adapt its behavior to this website's React, Web Worker, and ExcelJS conventions.

## Input

- Two `.csv` or `.xlsx` files, each with up to 50,000 data rows.
- Use the first worksheet containing data from each workbook.
- Detect the header row with the Excel Formatter's existing helper; let the user change the key column for each file.
- Guess a key column from headers containing `key`, `id`, `code`, `email`, or `name`; otherwise use the first column.
- Ignore blank key values when matching.

## Join behavior

- Offer Inner, Left, Right, and Full outer join modes.
- Normalize exact keys by trimming, collapsing whitespace, and comparing case-insensitively.
- Keep all rows for duplicate exact keys, including all combinations when both files repeat a key.
- Append non-key columns from file B with a `B:` prefix. Add `Match type` and `Match score` columns.
- In outer joins, include unmatched rows from the relevant side and label their match type.
- Optional fuzzy matching uses the source pack's strict (0.90), medium (0.82), and loose (0.72) similarity thresholds. Fuzzy matching chooses the best available B row for an A row; exact matches are preferred.
- Fuzzy mode is limited to 500 data rows per input file and 256 characters per key to avoid quadratic work on large files or oversized key values. Exact matching must support the full 50,000-row limit.
- Reject results above 50,000 output rows with a plain-language explanation instead of risking excessive memory use.

## Output

- Preview up to 50 rows before download.
- Export a new styled `.xlsx` workbook; never modify either original file.
- Show counts for both inputs, exact/fuzzy matches, unmatched rows, and output rows.
- Show progress while parsing and joining in a Web Worker.
- Include a realistic synthetic sample-data action, guide section, and GIF slot.

## Fixtures and tests

- Store three synthetic CSV fixture pairs under `fixtures/sheet-merger/`.
- Test all join types, case/whitespace-normalized keys, duplicate keys, blank keys, fuzzy thresholds/limits, row limits, and workbook output.

## Out of scope

- Joins across more than two files.
- Preserving workbook charts, macros, formulas, or formatting from input files.
- Fuzzy matching at the 50,000-row limit.

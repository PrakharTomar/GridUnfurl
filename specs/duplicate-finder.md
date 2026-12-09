# Spec: Duplicate Finder & Remover

- Slug: `duplicate-finder` · URL `/tools/duplicate-finder` · Category: Excel & Sheets · Version 1.0.0
- One-line result: "Find repeated spreadsheet rows, keep the first, and review what was removed."
- Derived from the Duplicate Finder entry in `Extras/GridUnfurl-Spreadsheet-Tools-Code-Pack.md`; adapt it to this website's React, Web Worker, and ExcelJS conventions.

## Input

- One `.csv` or `.xlsx` file with up to 50,000 non-empty data rows.
- Use the first worksheet containing data from an Excel workbook.
- Detect the header row with the Excel Formatter's existing helper.
- Skip wholly blank data rows but preserve physical source row numbers for the duplicate report.

## Duplicate detection

- Offer Exact and Fuzzy modes. Exact is the default.
- Exact mode compares every cell after trimming, collapsing whitespace, and ignoring case. Use a collision-safe row representation rather than joining cells with a delimiter.
- Fuzzy mode compares normalized whole-row text using Levenshtein similarity. Sensitivity thresholds are strict (0.90), medium (0.82), and loose (0.72); medium is the default.
- Group fuzzy duplicates against the first unassigned row in each group; this keeps the first occurrence and makes grouping deterministic.
- Fuzzy mode is limited to 500 rows and 256 characters per normalized row to bound pairwise work. Exact mode supports the full 50,000-row limit.
- Blank rows are ignored. Duplicate rows after the first in each group are removed from the cleaned output.

## Output

- Preview up to 50 cleaned rows and duplicate groups before download.
- Export a new styled `.xlsx` workbook with `Cleaned` and `Duplicate groups` sheets.
- The duplicate report includes group number, group size, kept source row, removed source row numbers, and an example row.
- Show counts for input rows, duplicate groups, removed rows, and cleaned rows.
- Show progress while parsing and processing in a Web Worker. Never modify the original.

## Fixtures and tests

- Store three synthetic messy CSV fixtures under `fixtures/duplicate-finder/`.
- Test normalized exact matches, fuzzy thresholds and row limits, blank-row handling, physical row numbers, collision-safe row identity, 50,000-row exact processing, and workbook output.

## Out of scope

- Finding duplicates across multiple files.
- Fuzzy matching files above the small-file limit.
- Transitive fuzzy clustering; rows are grouped against each group's first row.

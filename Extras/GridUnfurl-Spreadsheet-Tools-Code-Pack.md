# GridUnfurl Spreadsheet Tools Code Pack

## Summary

This pack adds a full `/tools/` section to GridUnfurl with 12 new browser-only spreadsheet utilities plus a gallery page.

Everything runs locally in the visitor’s browser:
- No accounts.
- No uploads.
- Files stay on the user’s device.
- CSV, TSV, XLSX, JSON and text-table PDFs are handled in-browser.

Use the generator script below if this chat cannot provide a ZIP. It writes every file to the correct location.

---

## Folder structure created

```text
/tools/
  index.html
  _shared/
    styles.css
    tools-data.js
    toolkit.js
    tool-page.js
  sheet-merger/
    index.html
  duplicate-finder/
    index.html
  text-cleaner/
    index.html
  phone-formatter/
    index.html
  date-normalizer/
    index.html
  csv-converter/
    index.html
  json-to-excel/
    index.html
  multi-csv-combiner/
    index.html
  pdf-table-to-excel/
    index.html
  combine-columns/
    index.html
  header-fixer/
    index.html
  blank-trimmer/
    index.html
```

---

## How to install

1. Go to your website project root.
2. Create a file named:

```text
create-gridunfurl-tools.mjs
```

3. Paste the full script below into that file.
4. Run:

```bash
node create-gridunfurl-tools.mjs
```

5. Upload or deploy the new `/tools/` folder with your website.

Your URLs will be:

| Tool | URL |
|---|---|
| Gallery | `/tools/` |
| Sheet Merger | `/tools/sheet-merger/` |
| Duplicate Finder & Remover | `/tools/duplicate-finder/` |
| Text Cleaner | `/tools/text-cleaner/` |
| Phone Number Formatter | `/tools/phone-formatter/` |
| Date Normalizer | `/tools/date-normalizer/` |
| CSV ⇄ Excel Converter | `/tools/csv-converter/` |
| JSON → Excel | `/tools/json-to-excel/` |
| Multi-file Combiner | `/tools/multi-csv-combiner/` |
| PDF Table → Excel | `/tools/pdf-table-to-excel/` |
| Column Combiner | `/tools/combine-columns/` |
| Header Fixer | `/tools/header-fixer/` |
| Blank Row & Column Trimmer | `/tools/blank-trimmer/` |

---

## One-file generator script

Save this as `create-gridunfurl-tools.mjs` in your project root.

```javascript
import fs from "fs";
import path from "path";

const files = {};

function add(filePath, content) {
  files[filePath] = content.trimStart();
}

add("tools/_shared/styles.css", String.raw`
:root {
  --bg: #fff7f7;
  --panel: #ffffff;
  --ink: #251112;
  --muted: #6f4b4d;
  --line: #ffd9d9;
  --soft: #ffecec;
  --primary: #BF000F;
  --primary-dark: #8f000b;
  --primary-soft: #FFCACA;
  --secondary: #FFA3A3;
  --good: #137a3a;
  --warn: #9a5b00;
  --bad: #b00020;
  --radius: 22px;
  --shadow: 0 18px 50px rgba(191, 0, 15, .11);
}

* {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  margin: 0;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background:
    radial-gradient(circle at 18% 0%, rgba(255, 202, 202, .9), transparent 32rem),
    linear-gradient(180deg, #fff7f7 0%, #ffffff 44%, #fff7f7 100%);
  color: var(--ink);
}

a {
  color: inherit;
  text-decoration: none;
}

button,
input,
select,
textarea {
  font: inherit;
}

.gf-topbar {
  padding: 10px 18px;
  text-align: center;
  background: var(--primary);
  color: white;
  font-size: 14px;
}

.gf-nav {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 16px clamp(16px, 5vw, 70px);
  background: rgba(255, 247, 247, .84);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid rgba(255, 202, 202, .75);
}

.gf-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 850;
  letter-spacing: -.03em;
}

.gf-logo {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--primary);
  box-shadow: inset 0 0 0 7px var(--primary-soft);
}

.gf-navlinks {
  display: flex;
  align-items: center;
  gap: 18px;
  color: var(--muted);
  font-size: 14px;
}

.gf-navlinks a:hover {
  color: var(--primary);
}

.gf-shell {
  width: min(1120px, calc(100% - 32px));
  margin: 0 auto;
}

.gf-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(320px, .9fr);
  gap: 36px;
  align-items: center;
  padding: 64px 0 34px;
}

.gf-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: rgba(255, 255, 255, .74);
  color: var(--primary);
  font-size: 13px;
  font-weight: 750;
}

.gf-hero h1 {
  margin: 18px 0 14px;
  max-width: 780px;
  font-size: clamp(42px, 8vw, 78px);
  line-height: .92;
  letter-spacing: -.07em;
}

.gf-hero p {
  max-width: 650px;
  color: var(--muted);
  font-size: 18px;
  line-height: 1.65;
}

.gf-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 24px;
}

.gf-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 12px 18px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: var(--primary);
  color: white;
  font-weight: 800;
  cursor: pointer;
  transition: transform .16s ease, box-shadow .16s ease, background .16s ease;
}

.gf-btn:hover {
  transform: translateY(-1px);
  background: var(--primary-dark);
  box-shadow: 0 14px 28px rgba(191, 0, 15, .2);
}

.gf-btn.secondary {
  background: white;
  color: var(--primary);
  border-color: var(--line);
  box-shadow: none;
}

.gf-btn.secondary:hover {
  background: var(--soft);
}

.gf-proof {
  margin-top: 16px;
  color: var(--muted);
  font-size: 14px;
}

.gf-visual {
  position: relative;
  min-height: 360px;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: 34px;
  background: rgba(255, 255, 255, .78);
  box-shadow: var(--shadow);
  overflow: hidden;
}

.gf-sheet {
  border: 1px solid #ffd0d0;
  border-radius: 18px;
  overflow: hidden;
  background: white;
  transform: rotate(-1deg);
  box-shadow: 0 18px 42px rgba(61, 15, 17, .08);
}

.gf-sheet table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.gf-sheet th {
  background: var(--primary-soft);
  color: #5a0007;
  text-align: left;
  padding: 12px;
}

.gf-sheet td {
  padding: 11px 12px;
  border-top: 1px solid #ffe4e4;
  color: #4b2b2d;
}

.gf-pill-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
}

.gf-mini-pill {
  padding: 8px 10px;
  border-radius: 999px;
  background: var(--soft);
  color: var(--primary);
  font-size: 12px;
  font-weight: 750;
}

.gf-section {
  padding: 42px 0;
}

.gf-section-head {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: end;
  margin-bottom: 20px;
}

.gf-section h2 {
  margin: 0;
  font-size: clamp(28px, 4vw, 44px);
  letter-spacing: -.05em;
}

.gf-section-head p {
  max-width: 520px;
  margin: 0;
  color: var(--muted);
  line-height: 1.55;
}

.gf-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.gf-card {
  display: flex;
  flex-direction: column;
  min-height: 220px;
  padding: 20px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: rgba(255, 255, 255, .82);
  box-shadow: 0 12px 32px rgba(191, 0, 15, .07);
  transition: transform .16s ease, border-color .16s ease;
}

.gf-card:hover {
  transform: translateY(-3px);
  border-color: var(--secondary);
}

.gf-card-icon {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: var(--primary-soft);
  color: var(--primary);
  margin-bottom: 14px;
}

.gf-card h3 {
  margin: 0 0 8px;
  letter-spacing: -.03em;
  font-size: 20px;
}

.gf-card p {
  margin: 0;
  color: var(--muted);
  line-height: 1.5;
  font-size: 14px;
}

.gf-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;
  padding-top: 18px;
}

.gf-tag {
  display: inline-flex;
  padding: 6px 9px;
  border-radius: 999px;
  background: #fff0f0;
  color: var(--primary);
  font-size: 12px;
  font-weight: 750;
}

.gf-tool-layout {
  display: grid;
  grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr);
  gap: 18px;
  align-items: start;
  padding-bottom: 54px;
}

.gf-panel {
  border: 1px solid var(--line);
  border-radius: 26px;
  background: rgba(255, 255, 255, .9);
  box-shadow: var(--shadow);
  overflow: hidden;
}

.gf-panel-head {
  padding: 18px 20px;
  border-bottom: 1px solid var(--line);
  background: linear-gradient(180deg, #fff, #fff4f4);
}

.gf-panel-head h2 {
  margin: 0 0 5px;
  font-size: 20px;
  letter-spacing: -.03em;
}

.gf-panel-head p {
  margin: 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.45;
}

.gf-panel-body {
  padding: 20px;
}

.gf-drop {
  display: grid;
  place-items: center;
  min-height: 150px;
  padding: 20px;
  border: 2px dashed #f3b7b7;
  border-radius: 20px;
  background: #fff9f9;
  text-align: center;
  color: var(--muted);
  cursor: pointer;
}

.gf-drop strong {
  display: block;
  color: var(--ink);
  margin-bottom: 4px;
}

.gf-drop.drag {
  background: #ffeaea;
  border-color: var(--primary);
}

.gf-file-list {
  display: grid;
  gap: 8px;
  margin: 12px 0 0;
}

.gf-file-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 12px;
  background: #fff3f3;
  color: var(--muted);
  font-size: 13px;
}

.gf-form-grid {
  display: grid;
  gap: 14px;
  margin-top: 16px;
}

.gf-field {
  display: grid;
  gap: 7px;
}

.gf-field label {
  color: var(--ink);
  font-size: 13px;
  font-weight: 800;
}

.gf-field small {
  color: var(--muted);
  line-height: 1.45;
}

.gf-input,
.gf-select,
.gf-textarea {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: white;
  color: var(--ink);
  padding: 11px 12px;
  outline: none;
}

.gf-input:focus,
.gf-select:focus,
.gf-textarea:focus {
  border-color: var(--secondary);
  box-shadow: 0 0 0 4px rgba(255, 163, 163, .22);
}

.gf-textarea {
  min-height: 180px;
  resize: vertical;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
}

.gf-checks {
  display: grid;
  gap: 10px;
}

.gf-check {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fffafa;
  color: var(--muted);
  font-size: 14px;
}

.gf-check input {
  margin-top: 3px;
  accent-color: var(--primary);
}

.gf-status {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #fff2f2;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.45;
}

.gf-status.good {
  background: #effaf2;
  color: var(--good);
}

.gf-status.warn {
  background: #fff7e8;
  color: var(--warn);
}

.gf-status.bad {
  background: #fff0f2;
  color: var(--bad);
}

.gf-preview-wrap {
  max-height: 500px;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: white;
}

.gf-preview {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.gf-preview th,
.gf-preview td {
  padding: 9px 10px;
  border-bottom: 1px solid #ffe5e5;
  border-right: 1px solid #fff0f0;
  white-space: nowrap;
  text-align: left;
}

.gf-preview th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--primary-soft);
  color: #540006;
}

.gf-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 9px;
  margin-bottom: 14px;
}

.gf-stat {
  padding: 12px;
  border-radius: 16px;
  background: #fff4f4;
  border: 1px solid var(--line);
}

.gf-stat strong {
  display: block;
  font-size: 22px;
  letter-spacing: -.04em;
}

.gf-stat span {
  color: var(--muted);
  font-size: 12px;
}

.gf-footer {
  margin-top: 50px;
  padding: 34px clamp(16px, 5vw, 70px);
  border-top: 1px solid var(--line);
  background: rgba(255, 255, 255, .72);
  color: var(--muted);
}

.gf-footer-inner {
  width: min(1120px, 100%);
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
}

.gf-note-list {
  margin: 18px 0 0;
  padding-left: 18px;
  color: var(--muted);
  line-height: 1.65;
}

.gf-hidden {
  display: none !important;
}

@media (max-width: 900px) {
  .gf-hero,
  .gf-tool-layout {
    grid-template-columns: 1fr;
  }

  .gf-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .gf-navlinks {
    display: none;
  }

  .gf-hero {
    padding-top: 42px;
  }

  .gf-visual {
    min-height: 280px;
  }
}

@media (max-width: 620px) {
  .gf-grid {
    grid-template-columns: 1fr;
  }

  .gf-section-head,
  .gf-footer-inner {
    display: block;
  }

  .gf-summary {
    grid-template-columns: 1fr;
  }

  .gf-hero h1 {
    font-size: 46px;
  }
}
`);

add("tools/_shared/tools-data.js", String.raw`
window.GRID_TOOLS = [
  {
    slug: "sheet-merger",
    name: "Sheet Merger",
    type: "Two-file",
    icon: "merge",
    short: "Join two spreadsheets on a key column with inner, left, right or full-outer joins.",
    long: "Match two files on a shared key. Use exact or fuzzy matching, choose the join type, and append B: columns from the second file.",
    input: "two",
    outputName: "sheet-merger-result.xlsx"
  },
  {
    slug: "duplicate-finder",
    name: "Duplicate Finder & Remover",
    type: "Single-file",
    icon: "duplicate",
    short: "Find exact or fuzzy duplicate rows and download a cleaned sheet.",
    long: "Detect duplicate rows with exact matching or Levenshtein fuzzy matching. Includes a duplicate-group summary sheet and a cleaned sheet.",
    input: "single",
    outputName: "duplicates-cleaned.xlsx"
  },
  {
    slug: "text-cleaner",
    name: "Text Cleaner",
    type: "Single-file",
    icon: "clean",
    short: "Trim spaces, clean names, emails, phones, quotes, emojis and blank rows.",
    long: "Clean messy text in one pass and see how many changes were made before downloading the result.",
    input: "single",
    outputName: "text-cleaned.xlsx"
  },
  {
    slug: "phone-formatter",
    name: "Phone Number Formatter",
    type: "Single-file",
    icon: "phone",
    short: "Format phone numbers as E.164, spaced or digits-only.",
    long: "Auto-detect the phone column, add a default country code for local numbers, and standardize phone values.",
    input: "single",
    outputName: "phones-formatted.xlsx"
  },
  {
    slug: "date-normalizer",
    name: "Date Normalizer",
    type: "Single-file",
    icon: "date",
    short: "Normalize mixed US, EU, ISO and month-name dates.",
    long: "Auto-detect date columns, parse common date formats, handle ambiguous dates, and export in your chosen format.",
    input: "single",
    outputName: "dates-normalized.xlsx"
  },
  {
    slug: "csv-converter",
    name: "CSV ⇄ Excel Converter",
    type: "Single-file",
    icon: "convert",
    short: "Convert CSV, XLSX, TSV and JSON files in and out.",
    long: "Auto-detect delimiters, convert spreadsheet files, and export JSON as objects or arrays.",
    input: "single",
    outputName: "converted-file"
  },
  {
    slug: "json-to-excel",
    name: "JSON → Excel",
    type: "Paste/drop",
    icon: "json",
    short: "Paste or drop JSON and flatten nested objects into Excel columns.",
    long: "Turn JSON into a clean spreadsheet. Nested fields become address.city-style columns.",
    input: "json",
    outputName: "json-to-excel.xlsx"
  },
  {
    slug: "multi-csv-combiner",
    name: "Multi-file Combiner",
    type: "Multi-file",
    icon: "files",
    short: "Drop many CSV or Excel files and combine them into one sheet.",
    long: "Match headers across files, stack rows, and optionally add a Source File column.",
    input: "multi",
    outputName: "combined-files.xlsx"
  },
  {
    slug: "pdf-table-to-excel",
    name: "PDF Table → Excel",
    type: "PDF",
    icon: "pdf",
    short: "Extract text tables from PDFs into Excel using offline pdf.js.",
    long: "Reads text-based PDFs in your browser. Uses gap-based cell detection and can export one sheet per page or a combined sheet.",
    input: "pdf",
    outputName: "pdf-tables.xlsx"
  },
  {
    slug: "combine-columns",
    name: "Column Combiner",
    type: "Single-file",
    icon: "combine",
    short: "Merge two columns with any separator.",
    long: "Combine two columns, choose the separator, and either replace the first column or append a new combined column.",
    input: "single",
    outputName: "columns-combined.xlsx"
  },
  {
    slug: "header-fixer",
    name: "Header Fixer",
    type: "Single-file",
    icon: "headers",
    short: "Trim, clean, snake_case and de-duplicate messy headers.",
    long: "Remove line breaks, fill empty headers, normalize names, and prevent duplicate column labels.",
    input: "single",
    outputName: "headers-fixed.xlsx"
  },
  {
    slug: "blank-trimmer",
    name: "Blank Row & Column Trimmer",
    type: "Single-file",
    icon: "trim",
    short: "Delete ghost rows and columns from spreadsheets.",
    long: "Remove fully blank rows and columns, with optional whitespace trimming across the file.",
    input: "single",
    outputName: "blank-trimmed.xlsx"
  }
];
`);

add("tools/_shared/toolkit.js", String.raw`
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[ch]));

  function normalizeHeader(h, i) {
    const base = String(h ?? "").replace(/\s+/g, " ").trim();
    return base || "Column " + (i + 1);
  }

  function uniqueHeaders(headers) {
    const seen = {};
    return headers.map((h, i) => {
      let base = normalizeHeader(h, i);
      let out = base;
      let n = 2;
      while (seen[out.toLowerCase()]) {
        out = base + "_" + n++;
      }
      seen[out.toLowerCase()] = true;
      return out;
    });
  }

  function rowsToObjects(matrix) {
    const rows = (matrix || []).filter(r => r && r.some(v => String(v ?? "").trim() !== ""));
    if (!rows.length) return { headers: [], data: [] };
    const headers = uniqueHeaders(rows[0]);
    const data = rows.slice(1).map(row => {
      const obj = {};
      headers.forEach((h, i) => obj[h] = row[i] ?? "");
      return obj;
    });
    return { headers, data };
  }

  function objectsToRows(data, headers) {
    headers = headers || allHeaders(data);
    return [headers, ...data.map(row => headers.map(h => row[h] ?? ""))];
  }

  function allHeaders(data) {
    const out = [];
    const seen = new Set();
    data.forEach(row => Object.keys(row || {}).forEach(k => {
      if (!seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    }));
    return out;
  }

  function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  function detectDelimiter(text) {
    const sample = text.split(/\r?\n/).slice(0, 10).join("\n");
    const delims = [",", "\t", ";", "|"];
    let best = ",";
    let bestScore = -1;
    delims.forEach(d => {
      const counts = sample.split(/\r?\n/).map(line => line.split(d).length);
      const score = counts.reduce((a, b) => a + b, 0) - Math.max(...counts) + Math.min(...counts);
      if (score > bestScore) {
        best = d;
        bestScore = score;
      }
    });
    return best;
  }

  async function readAnyTableFile(file) {
    const ext = file.name.split(".").pop().toLowerCase();
    if (["xlsx", "xls", "ods"].includes(ext)) {
      const buf = await readFileAsArrayBuffer(file);
      const wb = XLSX.read(buf, { type: "array", cellDates: false });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
      const parsed = rowsToObjects(rows);
      parsed.fileName = file.name;
      return parsed;
    }

    if (ext === "json") {
      const text = await readFileAsText(file);
      const data = flattenJsonToRows(JSON.parse(text));
      return { headers: allHeaders(data), data, fileName: file.name };
    }

    const text = await readFileAsText(file);
    const delimiter = ext === "tsv" ? "\t" : detectDelimiter(text);
    const parsed = Papa.parse(text, { delimiter, skipEmptyLines: false });
    const out = rowsToObjects(parsed.data);
    out.fileName = file.name;
    return out;
  }

  function makeWorkbook(sheets) {
    const wb = XLSX.utils.book_new();
    sheets.forEach(sheet => {
      const headers = sheet.headers || allHeaders(sheet.data || []);
      const ws = XLSX.utils.aoa_to_sheet(objectsToRows(sheet.data || [], headers));
      XLSX.utils.book_append_sheet(wb, ws, safeSheetName(sheet.name || "Sheet"));
    });
    return wb;
  }

  function safeSheetName(name) {
    return String(name || "Sheet").replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet";
  }

  function downloadWorkbook(sheets, filename) {
    const wb = makeWorkbook(sheets);
    XLSX.writeFile(wb, filename || "gridunfurl-result.xlsx");
  }

  function downloadText(text, filename, mime) {
    const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function previewTable(container, data, headers, maxRows = 60) {
    headers = headers || allHeaders(data);
    if (!data || !data.length) {
      container.innerHTML = '<div class="gf-status warn">No rows to preview yet.</div>';
      return;
    }

    const rows = data.slice(0, maxRows);
    container.innerHTML = `
      <div class="gf-preview-wrap">
        <table class="gf-preview">
          <thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
          <tbody>
            ${rows.map(row => `<tr>${headers.map(h => `<td>${esc(row[h])}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      </div>
      <div class="gf-status">Showing ${Math.min(maxRows, data.length)} of ${data.length} rows. Download to save the full result.</div>
    `;
  }

  function setStatus(el, msg, type) {
    el.className = "gf-status" + (type ? " " + type : "");
    el.innerHTML = msg;
  }

  function normKey(v) {
    return String(v ?? "").toLowerCase().trim().replace(/\s+/g, " ");
  }

  function levenshtein(a, b) {
    a = normKey(a);
    b = normKey(b);
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      }
      prev = cur;
    }
    return prev[n];
  }

  function similarity(a, b) {
    a = normKey(a);
    b = normKey(b);
    if (!a && !b) return 1;
    const max = Math.max(a.length, b.length) || 1;
    return 1 - levenshtein(a, b) / max;
  }

  function threshold(level) {
    return level === "loose" ? .72 : level === "strict" ? .9 : .82;
  }

  function stripEmoji(str) {
    return String(str ?? "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "");
  }

  function smartQuotes(str) {
    return String(str ?? "")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/[–—]/g, "-");
  }

  function properCase(str) {
    return String(str ?? "").toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase());
  }

  function cleanPhoneDigits(v) {
    return String(v ?? "").replace(/[^\d+]/g, "");
  }

  const countries = {
    US: "1", CA: "1", GB: "44", AU: "61", IN: "91", NZ: "64",
    SG: "65", AE: "971", ZA: "27", DE: "49", FR: "33", BR: "55"
  };

  function formatPhone(value, country, style) {
    let raw = String(value ?? "").trim();
    if (!raw) return "";
    let digits = raw.replace(/\D/g, "");
    const code = countries[country] || "1";

    if (raw.startsWith("+")) {
      digits = raw.replace(/\D/g, "");
    } else if (digits.length === 10) {
      digits = code + digits;
    } else if (country === "IN" && digits.length === 10) {
      digits = "91" + digits;
    }

    if (style === "digits") return digits;
    if (style === "spaced") return "+" + digits.replace(/(\d{1,3})(\d{3})(\d{3})(\d+)/, "$1 $2 $3 $4").trim();
    return "+" + digits;
  }

  function likelyPhoneHeader(h) {
    return /phone|mobile|contact|tel|cell|whatsapp/i.test(h);
  }

  function likelyDateHeader(h) {
    return /date|dob|created|updated|joined|time/i.test(h);
  }

  function parseLooseDate(value, prefer) {
    if (value instanceof Date && !isNaN(value)) return value;
    const s = String(value ?? "").trim();
    if (!s) return null;

    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (m) return validDate(+m[1], +m[2], +m[3]);

    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
    if (m) {
      let a = +m[1], b = +m[2], y = +m[3];
      if (y < 100) y += y > 50 ? 1900 : 2000;
      let month, day;
      if (a > 12) { day = a; month = b; }
      else if (b > 12) { month = a; day = b; }
      else if (prefer === "EU") { day = a; month = b; }
      else { month = a; day = b; }
      return validDate(y, month, day);
    }

    const d = new Date(s);
    if (!isNaN(d)) return d;
    return null;
  }

  function validDate(y, m, d) {
    const date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d) return date;
    return null;
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function formatDate(date, style) {
    if (!date) return "";
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth() + 1;
    const d = date.getUTCDate();
    if (style === "US") return pad(m) + "/" + pad(d) + "/" + y;
    if (style === "EU") return pad(d) + "/" + pad(m) + "/" + y;
    if (style === "long") return date.toLocaleDateString("en", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" });
    return y + "-" + pad(m) + "-" + pad(d);
  }

  function flattenObject(obj, prefix = "", out = {}) {
    Object.entries(obj || {}).forEach(([k, v]) => {
      const key = prefix ? prefix + "." + k : k;
      if (Array.isArray(v)) {
        out[key] = v.map(x => typeof x === "object" ? JSON.stringify(x) : x).join(", ");
      } else if (v && typeof v === "object") {
        flattenObject(v, key, out);
      } else {
        out[key] = v ?? "";
      }
    });
    return out;
  }

  function flattenJsonToRows(json) {
    const arr = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [json];
    return arr.map(item => typeof item === "object" && item !== null ? flattenObject(item) : { value: item });
  }

  function snakeHeader(h, fallbackIndex) {
    let out = String(h ?? "")
      .replace(/[\r\n]+/g, " ")
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, "_")
      .replace(/^_+|_+$/g, "")
      .replace(/_+/g, "_")
      .toLowerCase();
    return out || "column_" + (fallbackIndex + 1);
  }

  function makeDropZone(drop, input, options = {}) {
    drop.addEventListener("click", () => input.click());
    ["dragenter", "dragover"].forEach(evt => drop.addEventListener(evt, e => {
      e.preventDefault();
      drop.classList.add("drag");
    }));
    ["dragleave", "drop"].forEach(evt => drop.addEventListener(evt, e => {
      e.preventDefault();
      drop.classList.remove("drag");
    }));
    drop.addEventListener("drop", e => {
      const files = Array.from(e.dataTransfer.files || []);
      if (files.length) {
        input.files = fileListFrom(files);
        input.dispatchEvent(new Event("change"));
      }
    });

    function fileListFrom(files) {
      const dt = new DataTransfer();
      files.forEach(f => dt.items.add(f));
      return dt.files;
    }
  }

  function renderFileList(el, files) {
    if (!files || !files.length) {
      el.innerHTML = "";
      return;
    }
    el.innerHTML = Array.from(files).map(f => `
      <div class="gf-file-row"><span>${esc(f.name)}</span><span>${Math.round(f.size / 1024)} KB</span></div>
    `).join("");
  }

  window.GridToolkit = {
    $, $$, esc, readAnyTableFile, readFileAsText, readFileAsArrayBuffer,
    allHeaders, objectsToRows, rowsToObjects, downloadWorkbook, downloadText,
    previewTable, setStatus, normKey, similarity, threshold, stripEmoji,
    smartQuotes, properCase, cleanPhoneDigits, countries, formatPhone,
    likelyPhoneHeader, likelyDateHeader, parseLooseDate, formatDate,
    flattenJsonToRows, snakeHeader, uniqueHeaders, makeDropZone, renderFileList,
    safeSheetName
  };
})();
`);

add("tools/_shared/tool-page.js", String.raw`
(function () {
  const T = window.GridToolkit;
  const tool = window.GRID_TOOLS.find(t => location.pathname.includes("/" + t.slug + "/")) || window.GRID_TOOLS[0];

  function iconSvg() {
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-13Z" stroke="currentColor" stroke-width="1.8"/><path d="M4 9h16M8 3v18M4 14h16" stroke="currentColor" stroke-width="1.8"/></svg>';
  }

  function pageShell(extraControls = "") {
    document.title = tool.name + " | GridUnfurl";
    document.body.innerHTML = `
      <div class="gf-topbar">Free tools, no sign-up · Private by design</div>
      <nav class="gf-nav">
        <a class="gf-brand" href="/"><span class="gf-logo"></span><span>GridUnfurl</span></a>
        <div class="gf-navlinks">
          <a href="/tools/">All tools</a>
          <a href="/tools/sheet-merger/">Sheet Merger</a>
          <a href="/tools/text-cleaner/">Text Cleaner</a>
          <a href="/tools/json-to-excel/">JSON → Excel</a>
        </div>
      </nav>

      <main class="gf-shell">
        <section class="gf-hero">
          <div>
            <span class="gf-kicker">${T.esc(tool.type)} · runs in your browser</span>
            <h1>${T.esc(tool.name)}</h1>
            <p>${T.esc(tool.long)}</p>
            <div class="gf-actions">
              <a class="gf-btn" href="#tool">Use this tool</a>
              <a class="gf-btn secondary" href="/tools/">View all tools</a>
            </div>
            <div class="gf-proof">Your browser reads files locally. Nothing is uploaded.</div>
          </div>
          <div class="gf-visual">
            <div class="gf-sheet">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Status</th></tr></thead>
                <tbody>
                  <tr><td>Priya Shah</td><td>priya@example.com</td><td>Cleaned</td></tr>
                  <tr><td>Sam Wilson</td><td>sam@example.com</td><td>Matched</td></tr>
                  <tr><td>Ana Gomez</td><td>ana@example.com</td><td>Ready</td></tr>
                </tbody>
              </table>
            </div>
            <div class="gf-pill-row">
              <span class="gf-mini-pill">No uploads</span>
              <span class="gf-mini-pill">Preview & save</span>
              <span class="gf-mini-pill">Free to use</span>
            </div>
          </div>
        </section>

        <section class="gf-tool-layout" id="tool">
          <div class="gf-panel">
            <div class="gf-panel-head">
              <h2>Add your file${tool.input === "two" ? "s" : tool.input === "multi" ? "s" : ""}</h2>
              <p>Choose your settings, preview the result, then download a new file.</p>
            </div>
            <div class="gf-panel-body">
              <div id="inputArea"></div>
              <div id="controls" class="gf-form-grid">${extraControls}</div>
              <div class="gf-actions">
                <button class="gf-btn" id="runBtn">Preview result</button>
                <button class="gf-btn secondary" id="downloadBtn" disabled>Download</button>
              </div>
              <div id="status" class="gf-status">Waiting for input.</div>
            </div>
          </div>
          <div class="gf-panel">
            <div class="gf-panel-head">
              <h2>Preview</h2>
              <p>Only a small preview is shown here. The download includes the full result.</p>
            </div>
            <div class="gf-panel-body">
              <div id="summary" class="gf-summary gf-hidden"></div>
              <div id="preview"><div class="gf-status warn">Run the tool to see a preview.</div></div>
            </div>
          </div>
        </section>

        <section class="gf-section">
          <div class="gf-section-head">
            <h2>How it works</h2>
            <p>Small tools for spreadsheet busywork. Pick a file, check the output, and save it.</p>
          </div>
          <ul class="gf-note-list">
            <li>Files are processed in your browser.</li>
            <li>Large files may take a few seconds depending on your device.</li>
            <li>PDF extraction works best on text-based PDFs, not scanned images.</li>
          </ul>
        </section>
      </main>

      <footer class="gf-footer">
        <div class="gf-footer-inner">
          <a class="gf-brand" href="/"><span class="gf-logo"></span><span>GridUnfurl</span></a>
          <div>Let your spreadsheets unfurl.</div>
        </div>
      </footer>
    `;
  }

  function fileInputHtml({ multiple = false, accept = ".csv,.tsv,.xlsx,.xls,.json" } = {}) {
    const multi = multiple ? "multiple" : "";
    return `
      <input id="fileInput" type="file" ${multi} accept="${accept}" class="gf-hidden">
      <div class="gf-drop" id="dropZone">
        <div><strong>Drop file${multiple ? "s" : ""} here or click to choose</strong><span>CSV, TSV, XLSX${accept.includes("json") ? ", JSON" : ""}${accept.includes("pdf") ? ", PDF" : ""}</span></div>
      </div>
      <div id="fileList" class="gf-file-list"></div>
    `;
  }

  async function getSingleFile() {
    const input = T.$("#fileInput");
    if (!input.files.length) throw new Error("Choose a file first.");
    return await T.readAnyTableFile(input.files[0]);
  }

  function loadSingleFileUi(accept) {
    T.$("#inputArea").innerHTML = fileInputHtml({ accept });
    const input = T.$("#fileInput");
    T.makeDropZone(T.$("#dropZone"), input);
    input.addEventListener("change", () => T.renderFileList(T.$("#fileList"), input.files));
  }

  function downloadResult(result, fallback) {
    if (!result) return;
    if (result.kind === "text") {
      T.downloadText(result.text, result.filename, result.mime);
    } else {
      T.downloadWorkbook(result.sheets, result.filename || fallback || tool.outputName);
    }
  }

  function showSummary(items) {
    const el = T.$("#summary");
    el.classList.remove("gf-hidden");
    el.innerHTML = items.map(item => `<div class="gf-stat"><strong>${T.esc(item.value)}</strong><span>${T.esc(item.label)}</span></div>`).join("");
  }

  function headersOptions(headers) {
    return headers.map(h => `<option value="${T.esc(h)}">${T.esc(h)}</option>`).join("");
  }

  function selected(sel) {
    return T.$(sel)?.value;
  }

  function checked(sel) {
    return !!T.$(sel)?.checked;
  }

  function initGeneric(config) {
    pageShell(config.controls || "");
    loadSingleFileUi(config.accept || ".csv,.tsv,.xlsx,.xls,.json");
    let parsed = null;
    let result = null;

    T.$("#fileInput").addEventListener("change", async () => {
      try {
        parsed = await getSingleFile();
        if (config.onFile) config.onFile(parsed);
        T.setStatus(T.$("#status"), `Loaded ${T.esc(parsed.fileName)} with ${parsed.data.length} rows.`, "good");
      } catch (e) {
        T.setStatus(T.$("#status"), e.message, "bad");
      }
    });

    T.$("#runBtn").addEventListener("click", async () => {
      try {
        if (!parsed) parsed = await getSingleFile();
        result = await config.run(parsed);
        const first = result.sheets?.[0];
        showSummary(result.summary || [
          { value: parsed.data.length, label: "input rows" },
          { value: first?.data?.length || 0, label: "output rows" },
          { value: first?.headers?.length || 0, label: "columns" }
        ]);
        T.previewTable(T.$("#preview"), first.data, first.headers);
        T.$("#downloadBtn").disabled = false;
        T.setStatus(T.$("#status"), result.message || "Preview ready.", "good");
      } catch (e) {
        console.error(e);
        T.setStatus(T.$("#status"), e.message || "Something went wrong.", "bad");
      }
    });

    T.$("#downloadBtn").addEventListener("click", () => downloadResult(result, tool.outputName));
  }

  function simpleColumnControls(extra = "") {
    return `
      <div class="gf-field"><label>Column</label><select class="gf-select" id="columnSelect"></select></div>
      ${extra}
    `;
  }

  const runners = {
    "sheet-merger": function () {
      pageShell(`
        <div class="gf-field"><label>Join type</label><select class="gf-select" id="joinType"><option value="inner">Inner join</option><option value="left">Left join</option><option value="right">Right join</option><option value="outer">Full outer join</option></select></div>
        <div class="gf-field"><label>Key column in file A</label><select class="gf-select" id="keyA"></select></div>
        <div class="gf-field"><label>Key column in file B</label><select class="gf-select" id="keyB"></select></div>
        <label class="gf-check"><input type="checkbox" id="fuzzy"> <span>Use fuzzy key matching for small typos</span></label>
        <div class="gf-field"><label>Fuzzy sensitivity</label><select class="gf-select" id="sensitivity"><option value="strict">Strict</option><option value="medium" selected>Medium</option><option value="loose">Loose</option></select></div>
      `);
      T.$("#inputArea").innerHTML = `
        <input id="fileA" type="file" accept=".csv,.tsv,.xlsx,.xls,.json" class="gf-hidden">
        <input id="fileB" type="file" accept=".csv,.tsv,.xlsx,.xls,.json" class="gf-hidden">
        <div class="gf-form-grid">
          <div class="gf-drop" id="dropA"><div><strong>Choose file A</strong><span>Main spreadsheet</span></div></div>
          <div class="gf-drop" id="dropB"><div><strong>Choose file B</strong><span>Spreadsheet to append from</span></div></div>
        </div>
        <div id="fileList" class="gf-file-list"></div>
      `;
      T.makeDropZone(T.$("#dropA"), T.$("#fileA"));
      T.makeDropZone(T.$("#dropB"), T.$("#fileB"));
      let a, b, result;

      async function refresh() {
        const parts = [];
        if (T.$("#fileA").files[0]) {
          a = await T.readAnyTableFile(T.$("#fileA").files[0]);
          T.$("#keyA").innerHTML = headersOptions(a.headers);
          parts.push(T.$("#fileA").files[0]);
        }
        if (T.$("#fileB").files[0]) {
          b = await T.readAnyTableFile(T.$("#fileB").files[0]);
          T.$("#keyB").innerHTML = headersOptions(b.headers);
          parts.push(T.$("#fileB").files[0]);
        }
        T.renderFileList(T.$("#fileList"), parts);
        if (a && b) T.setStatus(T.$("#status"), "Both files loaded. Choose the key columns and preview.", "good");
      }

      T.$("#fileA").addEventListener("change", refresh);
      T.$("#fileB").addEventListener("change", refresh);

      T.$("#runBtn").addEventListener("click", () => {
        if (!a || !b) throw new Error("Choose both files first.");
        const keyA = selected("#keyA");
        const keyB = selected("#keyB");
        const joinType = selected("#joinType");
        const useFuzzy = checked("#fuzzy");
        const th = T.threshold(selected("#sensitivity"));
        const usedB = new Set();
        const out = [];
        const bHeadersAppend = b.headers.filter(h => h !== keyB);
        const outHeaders = [...a.headers, ...bHeadersAppend.map(h => "B:" + h), "Match type", "Match score"];

        function findMatch(rowA) {
          const valA = rowA[keyA];
          let exactIndex = b.data.findIndex((rowB, idx) => !usedB.has(idx) && T.normKey(rowB[keyB]) === T.normKey(valA));
          if (exactIndex >= 0) return { row: b.data[exactIndex], idx: exactIndex, type: "exact", score: 1 };
          if (!useFuzzy) return null;
          let best = null;
          b.data.forEach((rowB, idx) => {
            if (usedB.has(idx)) return;
            const score = T.similarity(valA, rowB[keyB]);
            if (score >= th && (!best || score > best.score)) best = { row: rowB, idx, type: "fuzzy", score };
          });
          return best;
        }

        a.data.forEach(rowA => {
          const match = findMatch(rowA);
          if (match) {
            usedB.add(match.idx);
            const row = { ...rowA };
            bHeadersAppend.forEach(h => row["B:" + h] = match.row[h] ?? "");
            row["Match type"] = match.type;
            row["Match score"] = Math.round(match.score * 100) + "%";
            out.push(row);
          } else if (joinType === "left" || joinType === "outer") {
            const row = { ...rowA };
            bHeadersAppend.forEach(h => row["B:" + h] = "");
            row["Match type"] = "unmatched A";
            row["Match score"] = "";
            out.push(row);
          }
        });

        if (joinType === "right" || joinType === "outer") {
          b.data.forEach((rowB, idx) => {
            if (usedB.has(idx)) return;
            const row = {};
            a.headers.forEach(h => row[h] = "");
            row[keyA] = rowB[keyB] ?? "";
            bHeadersAppend.forEach(h => row["B:" + h] = rowB[h] ?? "");
            row["Match type"] = "unmatched B";
            row["Match score"] = "";
            out.push(row);
          });
        }

        result = {
          filename: "sheet-merger-result.xlsx",
          sheets: [{ name: "Merged", headers: outHeaders, data: out }],
          summary: [
            { value: a.data.length, label: "file A rows" },
            { value: b.data.length, label: "file B rows" },
            { value: out.length, label: "output rows" }
          ]
        };
        showSummary(result.summary);
        T.previewTable(T.$("#preview"), out, outHeaders);
        T.$("#downloadBtn").disabled = false;
        T.setStatus(T.$("#status"), "Merged preview ready.", "good");
      });
      T.$("#downloadBtn").addEventListener("click", () => downloadResult(result, "sheet-merger-result.xlsx"));
    },

    "duplicate-finder": function () {
      initGeneric({
        controls: `
          <div class="gf-field"><label>Mode</label><select class="gf-select" id="mode"><option value="exact">Exact duplicate rows</option><option value="fuzzy">Fuzzy duplicate rows</option></select></div>
          <div class="gf-field"><label>Sensitivity</label><select class="gf-select" id="sensitivity"><option value="strict">Strict</option><option value="medium" selected>Medium</option><option value="loose">Loose</option></select></div>
        `,
        run(parsed) {
          const mode = selected("#mode");
          const th = T.threshold(selected("#sensitivity"));
          const groups = [];
          const assigned = new Set();

          function rowText(row) {
            return parsed.headers.map(h => row[h]).join(" | ");
          }

          parsed.data.forEach((row, i) => {
            if (assigned.has(i)) return;
            const group = [i];
            for (let j = i + 1; j < parsed.data.length; j++) {
              if (assigned.has(j)) continue;
              const match = mode === "exact"
                ? T.normKey(rowText(row)) === T.normKey(rowText(parsed.data[j]))
                : T.similarity(rowText(row), rowText(parsed.data[j])) >= th;
              if (match) group.push(j);
            }
            if (group.length > 1) {
              group.forEach(idx => assigned.add(idx));
              groups.push(group);
            }
          });

          const duplicateIndexes = new Set(groups.flatMap(g => g.slice(1)));
          const cleaned = parsed.data.filter((_, i) => !duplicateIndexes.has(i));
          const summary = groups.map((g, idx) => ({
            "Group": idx + 1,
            "Rows in group": g.length,
            "Kept row number": g[0] + 2,
            "Removed row numbers": g.slice(1).map(x => x + 2).join(", "),
            "Example": rowText(parsed.data[g[0]]).slice(0, 300)
          }));

          return {
            filename: "duplicates-cleaned.xlsx",
            sheets: [
              { name: "Cleaned", headers: parsed.headers, data: cleaned },
              { name: "Duplicate groups", headers: T.allHeaders(summary), data: summary }
            ],
            summary: [
              { value: groups.length, label: "duplicate groups" },
              { value: duplicateIndexes.size, label: "rows removed" },
              { value: cleaned.length, label: "cleaned rows" }
            ],
            message: "Duplicate check complete."
          };
        }
      });
    },

    "text-cleaner": function () {
      initGeneric({
        controls: `
          <div class="gf-checks">
            <label class="gf-check"><input type="checkbox" id="trim" checked><span>Trim and collapse spaces</span></label>
            <label class="gf-check"><input type="checkbox" id="proper"><span>Proper-case likely name columns</span></label>
            <label class="gf-check"><input type="checkbox" id="emails" checked><span>Lowercase emails</span></label>
            <label class="gf-check"><input type="checkbox" id="phones"><span>Clean phone characters</span></label>
            <label class="gf-check"><input type="checkbox" id="emoji"><span>Strip emojis</span></label>
            <label class="gf-check"><input type="checkbox" id="quotes" checked><span>Fix smart quotes and long dashes</span></label>
            <label class="gf-check"><input type="checkbox" id="blank" checked><span>Drop blank rows</span></label>
          </div>
        `,
        run(parsed) {
          let changes = 0;
          const out = [];
          parsed.data.forEach(row => {
            const next = {};
            parsed.headers.forEach(h => {
              let v = row[h];
              const before = String(v ?? "");
              let s = before;
              if (checked("#quotes")) s = T.smartQuotes(s);
              if (checked("#emoji")) s = T.stripEmoji(s);
              if (checked("#trim")) s = s.replace(/\s+/g, " ").trim();
              if (checked("#emails") && /email/i.test(h)) s = s.toLowerCase();
              if (checked("#proper") && /name|first|last/i.test(h)) s = T.properCase(s);
              if (checked("#phones") && T.likelyPhoneHeader(h)) s = T.cleanPhoneDigits(s);
              if (s !== before) changes++;
              next[h] = s;
            });
            if (checked("#blank") && parsed.headers.every(h => String(next[h] ?? "").trim() === "")) return;
            out.push(next);
          });
          return {
            filename: "text-cleaned.xlsx",
            sheets: [{ name: "Cleaned", headers: parsed.headers, data: out }],
            summary: [
              { value: changes, label: "cell changes" },
              { value: parsed.data.length - out.length, label: "blank rows dropped" },
              { value: out.length, label: "output rows" }
            ],
            message: changes + " changes made."
          };
        }
      });
    },

    "phone-formatter": function () {
      initGeneric({
        controls: `
          <div class="gf-field"><label>Phone column</label><select class="gf-select" id="columnSelect"></select></div>
          <div class="gf-field"><label>Default country</label><select class="gf-select" id="country">${Object.keys(T.countries).map(c => `<option value="${c}">${c} (+${T.countries[c]})</option>`).join("")}</select></div>
          <div class="gf-field"><label>Output format</label><select class="gf-select" id="style"><option value="e164">E.164 (+14155552671)</option><option value="spaced">Spaced (+1 415 555 2671)</option><option value="digits">Digits only</option></select></div>
        `,
        onFile(parsed) {
          T.$("#columnSelect").innerHTML = headersOptions(parsed.headers);
          const likely = parsed.headers.find(T.likelyPhoneHeader);
          if (likely) T.$("#columnSelect").value = likely;
        },
        run(parsed) {
          const col = selected("#columnSelect");
          let changed = 0;
          const out = parsed.data.map(row => {
            const next = { ...row };
            const before = next[col];
            next[col] = T.formatPhone(before, selected("#country"), selected("#style"));
            if (String(before ?? "") !== String(next[col] ?? "")) changed++;
            return next;
          });
          return {
            filename: "phones-formatted.xlsx",
            sheets: [{ name: "Formatted phones", headers: parsed.headers, data: out }],
            summary: [
              { value: changed, label: "phones changed" },
              { value: selected("#country"), label: "country" },
              { value: selected("#style"), label: "format" }
            ]
          };
        }
      });
    },

    "date-normalizer": function () {
      initGeneric({
        controls: `
          <div class="gf-field"><label>Date column</label><select class="gf-select" id="columnSelect"></select></div>
          <div class="gf-field"><label>Ambiguous dates</label><select class="gf-select" id="prefer"><option value="US">Prefer US MM/DD/YYYY</option><option value="EU">Prefer EU DD/MM/YYYY</option></select></div>
          <div class="gf-field"><label>Output format</label><select class="gf-select" id="style"><option value="ISO">YYYY-MM-DD</option><option value="US">US MM/DD/YYYY</option><option value="EU">EU DD/MM/YYYY</option><option value="long">Long date</option></select></div>
        `,
        onFile(parsed) {
          T.$("#columnSelect").innerHTML = headersOptions(parsed.headers);
          const likely = parsed.headers.find(T.likelyDateHeader);
          if (likely) T.$("#columnSelect").value = likely;
        },
        run(parsed) {
          const col = selected("#columnSelect");
          let changed = 0;
          let failed = 0;
          const out = parsed.data.map(row => {
            const next = { ...row };
            const d = T.parseLooseDate(next[col], selected("#prefer"));
            if (d) {
              const formatted = T.formatDate(d, selected("#style"));
              if (formatted !== String(next[col] ?? "")) changed++;
              next[col] = formatted;
            } else if (String(next[col] ?? "").trim()) {
              failed++;
            }
            return next;
          });
          return {
            filename: "dates-normalized.xlsx",
            sheets: [{ name: "Normalized dates", headers: parsed.headers, data: out }],
            summary: [
              { value: changed, label: "dates changed" },
              { value: failed, label: "unparsed values" },
              { value: selected("#style"), label: "format" }
            ]
          };
        }
      });
    },

    "csv-converter": function () {
      initGeneric({
        accept: ".csv,.tsv,.xlsx,.xls,.json",
        controls: `
          <div class="gf-field"><label>Export as</label><select class="gf-select" id="format"><option value="xlsx">Excel .xlsx</option><option value="csv">CSV</option><option value="tsv">TSV</option><option value="json-objects">JSON objects</option><option value="json-arrays">JSON raw arrays</option></select></div>
        `,
        run(parsed) {
          const format = selected("#format");
          if (format === "xlsx") {
            return {
              filename: "converted-file.xlsx",
              sheets: [{ name: "Converted", headers: parsed.headers, data: parsed.data }],
              summary: [
                { value: parsed.data.length, label: "rows" },
                { value: parsed.headers.length, label: "columns" },
                { value: "XLSX", label: "output" }
              ]
            };
          }

          const rows = T.objectsToRows(parsed.data, parsed.headers);
          let text, filename, mime = "text/plain;charset=utf-8";
          if (format === "csv") {
            text = Papa.unparse(rows);
            filename = "converted-file.csv";
            mime = "text/csv;charset=utf-8";
          } else if (format === "tsv") {
            text = Papa.unparse(rows, { delimiter: "\t" });
            filename = "converted-file.tsv";
          } else if (format === "json-arrays") {
            text = JSON.stringify(rows, null, 2);
            filename = "converted-file.json";
            mime = "application/json;charset=utf-8";
          } else {
            text = JSON.stringify(parsed.data, null, 2);
            filename = "converted-file.json";
            mime = "application/json;charset=utf-8";
          }

          return {
            kind: "text",
            text,
            filename,
            mime,
            sheets: [{ name: "Preview", headers: parsed.headers, data: parsed.data }],
            summary: [
              { value: parsed.data.length, label: "rows" },
              { value: parsed.headers.length, label: "columns" },
              { value: format, label: "output" }
            ]
          };
        }
      });
    },

    "json-to-excel": function () {
      pageShell(`
        <div class="gf-field"><label>Paste JSON</label><textarea class="gf-textarea" id="jsonText" placeholder='[{"name":"Priya","address":{"city":"Delhi"}}]'></textarea></div>
      `);
      T.$("#inputArea").innerHTML = `
        <input id="fileInput" type="file" accept=".json" class="gf-hidden">
        <div class="gf-drop" id="dropZone"><div><strong>Drop a JSON file or click to choose</strong><span>You can also paste JSON below.</span></div></div>
        <div id="fileList" class="gf-file-list"></div>
      `;
      const input = T.$("#fileInput");
      T.makeDropZone(T.$("#dropZone"), input);
      input.addEventListener("change", async () => {
        T.renderFileList(T.$("#fileList"), input.files);
        if (input.files[0]) T.$("#jsonText").value = await T.readFileAsText(input.files[0]);
      });

      let result;
      T.$("#runBtn").addEventListener("click", () => {
        const text = T.$("#jsonText").value.trim();
        if (!text) throw new Error("Paste JSON or choose a JSON file first.");
        const rows = T.flattenJsonToRows(JSON.parse(text));
        const headers = T.allHeaders(rows);
        result = {
          filename: "json-to-excel.xlsx",
          sheets: [{ name: "JSON data", headers, data: rows }],
          summary: [
            { value: rows.length, label: "rows" },
            { value: headers.length, label: "columns" },
            { value: "flattened", label: "nested fields" }
          ]
        };
        showSummary(result.summary);
        T.previewTable(T.$("#preview"), rows, headers);
        T.$("#downloadBtn").disabled = false;
        T.setStatus(T.$("#status"), "JSON parsed and flattened.", "good");
      });
      T.$("#downloadBtn").addEventListener("click", () => downloadResult(result, "json-to-excel.xlsx"));
    },

    "multi-csv-combiner": function () {
      pageShell(`
        <label class="gf-check"><input type="checkbox" id="source" checked><span>Add a Source File column</span></label>
      `);
      T.$("#inputArea").innerHTML = fileInputHtml({ multiple: true, accept: ".csv,.tsv,.xlsx,.xls,.json" });
      const input = T.$("#fileInput");
      T.makeDropZone(T.$("#dropZone"), input);
      input.addEventListener("change", () => T.renderFileList(T.$("#fileList"), input.files));
      let result;

      T.$("#runBtn").addEventListener("click", async () => {
        const files = Array.from(input.files || []);
        if (!files.length) throw new Error("Choose at least two files.");
        const parsed = await Promise.all(files.map(T.readAnyTableFile));
        const headerSet = new Set();
        parsed.forEach(p => p.headers.forEach(h => headerSet.add(h)));
        const headers = Array.from(headerSet);
        if (checked("#source")) headers.unshift("Source File");

        const rows = [];
        parsed.forEach(p => {
          p.data.forEach(row => {
            const next = {};
            headers.forEach(h => next[h] = h === "Source File" ? p.fileName : row[h] ?? "");
            rows.push(next);
          });
        });

        result = {
          filename: "combined-files.xlsx",
          sheets: [{ name: "Combined", headers, data: rows }],
          summary: [
            { value: files.length, label: "files" },
            { value: rows.length, label: "combined rows" },
            { value: headers.length, label: "columns" }
          ]
        };
        showSummary(result.summary);
        T.previewTable(T.$("#preview"), rows, headers);
        T.$("#downloadBtn").disabled = false;
        T.setStatus(T.$("#status"), "Files combined.", "good");
      });
      T.$("#downloadBtn").addEventListener("click", () => downloadResult(result, "combined-files.xlsx"));
    },

    "pdf-table-to-excel": function () {
      pageShell(`
        <div class="gf-field"><label>Export mode</label><select class="gf-select" id="mode"><option value="combined">Combined sheet</option><option value="pages">One sheet per page</option></select></div>
      `);
      T.$("#inputArea").innerHTML = fileInputHtml({ accept: ".pdf" });
      const input = T.$("#fileInput");
      T.makeDropZone(T.$("#dropZone"), input);
      input.addEventListener("change", () => T.renderFileList(T.$("#fileList"), input.files));
      let result;

      T.$("#runBtn").addEventListener("click", async () => {
        if (!input.files[0]) throw new Error("Choose a PDF first.");
        if (!window.pdfjsLib) throw new Error("PDF reader did not load. Check your internet connection for the pdf.js library.");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
        const buffer = await T.readFileAsArrayBuffer(input.files[0]);
        const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
        const pageTables = [];

        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          const items = content.items.map(it => ({
            text: it.str,
            x: it.transform[4],
            y: Math.round(it.transform[5])
          })).filter(it => it.text.trim());

          const linesMap = new Map();
          items.forEach(it => {
            const key = Math.round(it.y / 4) * 4;
            if (!linesMap.has(key)) linesMap.set(key, []);
            linesMap.get(key).push(it);
          });

          const lines = Array.from(linesMap.entries())
            .sort((a, b) => b[0] - a[0])
            .map(([y, arr]) => arr.sort((a, b) => a.x - b.x));

          const rows = lines.map(line => {
            const cells = [];
            let current = "";
            let lastX = null;
            line.forEach(it => {
              if (lastX !== null && it.x - lastX > 38) {
                cells.push(current.trim());
                current = "";
              }
              current += (current ? " " : "") + it.text;
              lastX = it.x + it.text.length * 5;
            });
            cells.push(current.trim());
            return cells;
          }).filter(r => r.some(Boolean));

          const width = Math.max(0, ...rows.map(r => r.length));
          const headers = Array.from({ length: width }, (_, i) => "Column " + (i + 1));
          const data = rows.map(r => {
            const obj = {};
            headers.forEach((h, i) => obj[h] = r[i] || "");
            return obj;
          });

          pageTables.push({ name: "Page " + p, headers, data });
        }

        let sheets;
        if (selected("#mode") === "pages") {
          sheets = pageTables;
        } else {
          const headers = ["Page", ...Array.from({ length: Math.max(...pageTables.map(t => t.headers.length)) }, (_, i) => "Column " + (i + 1))];
          const data = [];
          pageTables.forEach((t, idx) => t.data.forEach(row => {
            const next = { Page: idx + 1 };
            headers.slice(1).forEach(h => next[h] = row[h] ?? "");
            data.push(next);
          }));
          sheets = [{ name: "PDF tables", headers, data }];
        }

        const preview = sheets[0];
        result = {
          filename: "pdf-tables.xlsx",
          sheets,
          summary: [
            { value: pdf.numPages, label: "pages read" },
            { value: sheets.reduce((sum, s) => sum + s.data.length, 0), label: "rows found" },
            { value: selected("#mode"), label: "mode" }
          ]
        };
        showSummary(result.summary);
        T.previewTable(T.$("#preview"), preview.data, preview.headers);
        T.$("#downloadBtn").disabled = false;
        T.setStatus(T.$("#status"), "PDF text extracted. Scanned image PDFs need OCR and may not work here.", "good");
      });
      T.$("#downloadBtn").addEventListener("click", () => downloadResult(result, "pdf-tables.xlsx"));
    },

    "combine-columns": function () {
      initGeneric({
        controls: `
          <div class="gf-field"><label>First column</label><select class="gf-select" id="colA"></select></div>
          <div class="gf-field"><label>Second column</label><select class="gf-select" id="colB"></select></div>
          <div class="gf-field"><label>Separator</label><input class="gf-input" id="sep" value=" "></div>
          <div class="gf-field"><label>Output column name</label><input class="gf-input" id="newName" value="Combined"></div>
          <div class="gf-field"><label>Mode</label><select class="gf-select" id="mode"><option value="append">Append new column</option><option value="replace">Replace first column</option></select></div>
        `,
        onFile(parsed) {
          T.$("#colA").innerHTML = headersOptions(parsed.headers);
          T.$("#colB").innerHTML = headersOptions(parsed.headers);
          if (parsed.headers[1]) T.$("#colB").value = parsed.headers[1];
        },
        run(parsed) {
          const a = selected("#colA");
          const b = selected("#colB");
          const sep = T.$("#sep").value;
          const name = T.$("#newName").value.trim() || "Combined";
          const mode = selected("#mode");
          const out = parsed.data.map(row => {
            const next = { ...row };
            next[name] = [row[a], row[b]].filter(v => String(v ?? "").trim()).join(sep);
            if (mode === "replace") {
              next[a] = next[name];
              delete next[name];
            }
            return next;
          });
          const headers = mode === "replace" ? parsed.headers : parsed.headers.concat(name);
          return {
            filename: "columns-combined.xlsx",
            sheets: [{ name: "Combined columns", headers, data: out }],
            summary: [
              { value: out.length, label: "rows processed" },
              { value: a, label: "first column" },
              { value: b, label: "second column" }
            ]
          };
        }
      });
    },

    "header-fixer": function () {
      initGeneric({
        controls: `
          <div class="gf-checks">
            <label class="gf-check"><input type="checkbox" id="snake" checked><span>Convert to snake_case</span></label>
            <label class="gf-check"><input type="checkbox" id="linebreaks" checked><span>Remove line breaks</span></label>
            <label class="gf-check"><input type="checkbox" id="dedupe" checked><span>De-duplicate header names</span></label>
            <label class="gf-check"><input type="checkbox" id="fill" checked><span>Fill empty headers</span></label>
          </div>
        `,
        run(parsed) {
          let headers = parsed.headers.map((h, i) => {
            let out = String(h ?? "");
            if (checked("#linebreaks")) out = out.replace(/[\r\n]+/g, " ");
            out = out.trim();
            if (!out && checked("#fill")) out = "Column " + (i + 1);
            if (checked("#snake")) out = T.snakeHeader(out, i);
            return out || "Column " + (i + 1);
          });
          if (checked("#dedupe")) headers = T.uniqueHeaders(headers);
          const out = parsed.data.map(row => {
            const next = {};
            parsed.headers.forEach((oldH, i) => next[headers[i]] = row[oldH] ?? "");
            return next;
          });
          return {
            filename: "headers-fixed.xlsx",
            sheets: [{ name: "Headers fixed", headers, data: out }],
            summary: [
              { value: parsed.headers.length, label: "headers checked" },
              { value: headers.filter((h, i) => h !== parsed.headers[i]).length, label: "headers changed" },
              { value: out.length, label: "rows" }
            ]
          };
        }
      });
    },

    "blank-trimmer": function () {
      initGeneric({
        controls: `
          <label class="gf-check"><input type="checkbox" id="trimSpace" checked><span>Trim whitespace inside cells too</span></label>
        `,
        run(parsed) {
          let data = parsed.data.map(row => {
            const next = {};
            parsed.headers.forEach(h => next[h] = checked("#trimSpace") ? String(row[h] ?? "").trim() : row[h]);
            return next;
          });

          const nonBlankHeaders = parsed.headers.filter(h => data.some(row => String(row[h] ?? "").trim() !== ""));
          data = data
            .filter(row => nonBlankHeaders.some(h => String(row[h] ?? "").trim() !== ""))
            .map(row => {
              const next = {};
              nonBlankHeaders.forEach(h => next[h] = row[h] ?? "");
              return next;
            });

          return {
            filename: "blank-trimmed.xlsx",
            sheets: [{ name: "Trimmed", headers: nonBlankHeaders, data }],
            summary: [
              { value: parsed.data.length - data.length, label: "blank rows removed" },
              { value: parsed.headers.length - nonBlankHeaders.length, label: "blank columns removed" },
              { value: data.length, label: "output rows" }
            ]
          };
        }
      });
    }
  };

  const runner = runners[tool.slug];
  if (runner) runner();
})();
`);

add("tools/index.html", String.raw`
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Spreadsheet Tools | GridUnfurl</title>
  <meta name="description" content="Free, private spreadsheet tools for matching, cleaning, formatting and converting files. No accounts. No uploads.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/tools/_shared/styles.css">
</head>
<body>
  <div class="gf-topbar">Free tools, no sign-up · Private by design</div>
  <nav class="gf-nav">
    <a class="gf-brand" href="/"><span class="gf-logo"></span><span>GridUnfurl</span></a>
    <div class="gf-navlinks">
      <a href="/">Home</a>
      <a href="/tools/">Tools</a>
      <a href="/privacy.html">Privacy</a>
      <a href="/request.html">Request an automation</a>
    </div>
  </nav>

  <main class="gf-shell">
    <section class="gf-hero">
      <div>
        <span class="gf-kicker">Small tools. Real time saved.</span>
        <h1>Let your spreadsheets unfurl.</h1>
        <p>Free, handy automations for spreadsheets and office files. No accounts, no uploads — just useful tools that work right here.</p>
        <div class="gf-actions">
          <a class="gf-btn" href="#tools">Browse tools</a>
          <a class="gf-btn secondary" href="/">Back home</a>
        </div>
        <div class="gf-proof">Your browser reads files locally. Nothing is uploaded.</div>
      </div>
      <div class="gf-visual">
        <div class="gf-sheet">
          <table>
            <thead><tr><th>Tool</th><th>Input</th><th>Result</th></tr></thead>
            <tbody>
              <tr><td>Sheet Merger</td><td>2 files</td><td>Matched</td></tr>
              <tr><td>Text Cleaner</td><td>1 file</td><td>Cleaned</td></tr>
              <tr><td>JSON → Excel</td><td>Paste/drop</td><td>Flattened</td></tr>
              <tr><td>PDF Table → Excel</td><td>PDF</td><td>Extracted</td></tr>
            </tbody>
          </table>
        </div>
        <div class="gf-pill-row">
          <span class="gf-mini-pill">No uploads</span>
          <span class="gf-mini-pill">No sign-up</span>
          <span class="gf-mini-pill">Preview & save</span>
        </div>
      </div>
    </section>

    <section class="gf-section" id="tools">
      <div class="gf-section-head">
        <h2>All tools</h2>
        <p>Pick a tool, add your file, preview the result, then download a new file.</p>
      </div>
      <div class="gf-grid" id="toolGrid"></div>
    </section>
  </main>

  <footer class="gf-footer">
    <div class="gf-footer-inner">
      <a class="gf-brand" href="/"><span class="gf-logo"></span><span>GridUnfurl</span></a>
      <div>Files stay on your device.</div>
    </div>
  </footer>

  <script src="/tools/_shared/tools-data.js"></script>
  <script>
    const icons = {
      merge: "M7 7h10M7 12h6m-6 5h10",
      duplicate: "M8 8h10v10H8z M6 6h10",
      split: "M12 4v16M6 8l6-4 6 4M6 16l6 4 6-4",
      clean: "M5 19l14-14M7 7l10 10",
      phone: "M8 4h8l1 4-3 1a12 12 0 0 0 1 2l3 2-2 4c-7-1-10-5-12-12z",
      date: "M5 6h14v13H5zM8 3v5M16 3v5M5 10h14",
      convert: "M7 7h10l-3-3M17 17H7l3 3",
      json: "M9 6L5 12l4 6M15 6l4 6-4 6",
      files: "M7 3h8l4 4v14H7zM15 3v5h4M4 7h3v14",
      pdf: "M6 3h9l3 3v15H6zM14 3v4h4",
      combine: "M5 7h7M5 17h7M12 7c5 0 2 10 7 10",
      headers: "M4 6h16M4 12h16M4 18h16",
      trim: "M6 6h12v12H6zM3 12h18M12 3v18"
    };
    function card(tool) {
      const path = icons[tool.icon] || icons.headers;
      return '<a class="gf-card" href="/tools/' + tool.slug + '/">' +
        '<span class="gf-card-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="' + path + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        '<h3>' + tool.name + '</h3>' +
        '<p>' + tool.short + '</p>' +
        '<div class="gf-card-meta"><span class="gf-tag">' + tool.type + '</span><span class="gf-tag">Private & local</span></div>' +
      '</a>';
    }
    document.getElementById("toolGrid").innerHTML = window.GRID_TOOLS.map(card).join("");
  </script>
</body>
</html>
`);

function toolPage(slug, title, description) {
  return String.raw`
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} | GridUnfurl</title>
  <meta name="description" content="${description}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/tools/_shared/styles.css">
</head>
<body>
  <script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/papaparse@5.4.1/papaparse.min.js"></script>
  ${slug === "pdf-table-to-excel" ? '<script src="https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js"></script>' : ""}
  <script src="/tools/_shared/tools-data.js"></script>
  <script src="/tools/_shared/toolkit.js"></script>
  <script src="/tools/_shared/tool-page.js"></script>
</body>
</html>
`;
}

const pageMeta = {
  "sheet-merger": ["Sheet Merger", "Join two spreadsheets on a key column with inner, left, right or full-outer joins."],
  "duplicate-finder": ["Duplicate Finder & Remover", "Find exact or fuzzy duplicate rows and download a cleaned spreadsheet."],
  "text-cleaner": ["Text Cleaner", "Trim spaces, clean emails, names, phones, smart quotes, emojis and blank rows."],
  "phone-formatter": ["Phone Number Formatter", "Format phone numbers as E.164, spaced or digits-only with country codes."],
  "date-normalizer": ["Date Normalizer", "Normalize mixed US, EU, ISO and month-name dates into one format."],
  "csv-converter": ["CSV ⇄ Excel Converter", "Convert CSV, XLSX, TSV and JSON files in your browser."],
  "json-to-excel": ["JSON → Excel", "Paste or drop JSON and flatten nested objects into Excel columns."],
  "multi-csv-combiner": ["Multi-file Combiner", "Combine many CSV or Excel files into one sheet."],
  "pdf-table-to-excel": ["PDF Table → Excel", "Extract text tables from PDFs into Excel using browser-based pdf.js."],
  "combine-columns": ["Column Combiner", "Merge two spreadsheet columns with any separator."],
  "header-fixer": ["Header Fixer", "Trim, clean, snake_case and de-duplicate spreadsheet headers."],
  "blank-trimmer": ["Blank Row & Column Trimmer", "Delete ghost rows and columns from spreadsheets."]
};

Object.entries(pageMeta).forEach(([slug, meta]) => {
  add(`tools/${slug}/index.html`, toolPage(slug, meta[0], meta[1]));
});

for (const [filePath, content] of Object.entries(files)) {
  const fullPath = path.join(process.cwd(), filePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
  console.log("Created", filePath);
}

console.log("\nDone. Created " + Object.keys(files).length + " files inside /tools/.");
console.log("Open /tools/ in your site to see the gallery.");
```

---

## Notes before you deploy

### 1. CDN libraries used

The tools use these browser libraries:

- SheetJS for Excel reading/writing.
- PapaParse for CSV/TSV parsing.
- pdf.js for text-based PDF reading.

They are loaded from `cdn.jsdelivr.net` inside the tool pages.

If you want everything fully self-hosted later, download those library files and replace the CDN script tags in the generated tool pages.

### 2. Privacy behaviour

The tools process files in the browser. The code does not upload files to your server.

The only network requests are for the JavaScript libraries from CDN unless you self-host them.

### 3. PDF limitation

The PDF tool works on text-based PDFs. Scanned image PDFs need OCR, which this code does not include.

### 4. Where to link from your homepage

Add a button or card on your homepage pointing to:

```text
/tools/
```

Good homepage CTA copy:

```caption
Explore all spreadsheet tools
```

or:

```caption
Try the full tool gallery
```

### 5. Suggested homepage section title

```caption
Small tools. Real time saved.
```

Suggested body copy:

```caption
Match, clean, format and convert spreadsheet files right in your browser. No accounts. No uploads. Files stay on your device.
```
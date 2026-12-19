/**
 * Every tool reads files through the shared helpers in excel-formatter/logic.
 * These tests feed each tool a table copied from a web page, with the usual mess:
 * a notes sheet first, a merged title row, headers with line breaks and footnotes,
 * [1][3] marks and non-breaking spaces in cells, merged category cells, and a
 * totals row at the bottom.
 */
import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { tableFromRows as splitterTable } from "../column-splitter/logic";
import { inspectSheet } from "../data-cleaner/logic";
import { tableFromRows as duplicateTable } from "../duplicate-finder/logic";
import { tableFromRows as deckTable } from "../excel-to-powerpoint/logic";
import { datasetFromRows } from "../instant-dashboard/logic";
import { createDataSheet } from "../pdf-table-to-excel/logic";
import { tableFromRows as mergeTable } from "../sheet-merger/logic";
import {
  cleanHeaderText,
  decodeCsv,
  displayCell,
  dropTrailingTotalRows,
  largestSheetIndex,
  parseCsv,
  pickWorksheet,
  sheetDataFromWorksheet,
  summarizeSheet,
  tidyText,
  type CellValue,
} from "./logic";

const xlsxBuffer = readFileSync(new URL("../../fixtures/messy/web-table.xlsx", import.meta.url));
const csvBuffer = readFileSync(new URL("../../fixtures/messy/web-table.csv", import.meta.url));

async function xlsxRows(): Promise<{ name: string; rows: CellValue[][]; mergedRanges: string[] }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(xlsxBuffer as unknown as ArrayBuffer);
  const sheet = pickWorksheet(workbook);
  if (!sheet) throw new Error("no sheet");
  return sheetDataFromWorksheet(sheet);
}

const csvRows = () => parseCsv(decodeCsv(csvBuffer.buffer.slice(csvBuffer.byteOffset, csvBuffer.byteOffset + csvBuffer.byteLength) as ArrayBuffer));

const XLSX_HEADERS = ["Region", "Country", "Population", "% of world", "Date", "Source (official or from the United Nations)"];
const CSV_HEADERS = ["Country", "Population", "% of world", "Date", "Source"];

function noFootnotes(rows: unknown[][]): void {
  for (const row of rows) for (const cell of row) expect(displayCell(cell as CellValue)).not.toMatch(/\[(\d+|[a-z])\]|\u00A0/);
}

describe("shared clean-up helpers", () => {
  it("strips footnote marks and invisible characters but keeps real codes", () => {
    expect(tidyText("UN projection[1][3]")).toBe("UN projection");
    expect(tidyText("[b]")).toBe("");
    expect(tidyText("Plan [A]")).toBe("Plan [A]");
    expect(tidyText("Rows [citation needed]")).toBe("Rows");
    expect(tidyText("United\u00A0States\u200B")).toBe("United States");
    expect(tidyText("Plain value")).toBe("Plain value");
  });

  it("puts headers on one line", () => {
    expect(cleanHeaderText("% of\nworld")).toBe("% of world");
    expect(cleanHeaderText("Source (official or from\r\nthe United Nations)[a]")).toBe("Source (official or from the United Nations)");
  });

  it("drops only trailing totals rows", () => {
    const rows = [["A", 1], ["Total in middle?", 2], ["B", 3], [], ["Grand Total", 6], ["Subtotal", 6]];
    const result = dropTrailingTotalRows(rows, (value) => String(value ?? ""));
    expect(result.rows.map((row) => row[0])).toEqual(["A", "Total in middle?", "B"]);
    expect(result.dropped).toBe(2);
  });

  it("picks the sheet with the most data, not the first one", async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(xlsxBuffer as unknown as ArrayBuffer);
    expect(pickWorksheet(workbook)?.name).toBe("Population");
    expect(largestSheetIndex(workbook.worksheets.map((sheet) => sheetDataFromWorksheet(sheet)))).toBe(1);
  });

  it("fills categories merged down a column, unless asked to keep the layout", async () => {
    const sheet = await xlsxRows();
    const china = sheet.rows.find((row) => row[1] === "China");
    expect(china?.[0]).toBe("Asia");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(xlsxBuffer as unknown as ArrayBuffer);
    const kept = sheetDataFromWorksheet(workbook.getWorksheet("Population") as ExcelJS.Worksheet, { keepMergedBlank: true });
    expect(kept.rows.find((row) => row[1] === "China")?.[0]).toBeNull();
  });
});

describe("every tool reads a messy web table", () => {
  it("Excel to PowerPoint", async () => {
    for (const [rows, headers] of [[(await xlsxRows()).rows, XLSX_HEADERS], [csvRows(), CSV_HEADERS]] as const) {
      const table = deckTable(rows as CellValue[][], "Population");
      expect(table.headers).toEqual(headers);
      expect(table.rows.map((row) => row[headers.indexOf("Country")])).not.toContain("Total");
      expect(table.rows.some((row) => /total/i.test(row[0] ?? ""))).toBe(false);
      noFootnotes(table.rows);
    }
  });

  it("Instant Dashboard", async () => {
    const xlsx = datasetFromRows((await xlsxRows()).rows, "Population");
    expect(xlsx.headers).toEqual(XLSX_HEADERS);
    expect(xlsx.rowCount).toBe(6);
    expect(xlsx.text[0]?.[1]).toBe("Asia");
    const csv = datasetFromRows(csvRows(), "web-table");
    expect(csv.headers).toEqual(CSV_HEADERS);
    expect(csv.rowCount).toBe(4);
    expect(csv.text[0]).toContain("United States");
  });

  it("Column Splitter, Duplicate Finder and Sheet Merger", async () => {
    const rows = (await xlsxRows()).rows;
    for (const table of [splitterTable(rows, "Population"), duplicateTable(rows, "Population"), mergeTable(rows)]) {
      expect(table.headers).toEqual(XLSX_HEADERS);
      noFootnotes(table.rows.map((row) => (Array.isArray(row) ? row : (row as { values: unknown[] }).values ?? [])));
    }
    expect(mergeTable(csvRows()).headers).toEqual(CSV_HEADERS);
  });

  it("Data Cleaner and Excel Formatter", async () => {
    const sheet = await xlsxRows();
    expect(inspectSheet(sheet).headers).toEqual(XLSX_HEADERS);
    expect(summarizeSheet(sheet).headers).toEqual(XLSX_HEADERS);
    expect(summarizeSheet({ name: "web-table", rows: csvRows(), mergedRanges: [] }).headers).toEqual(CSV_HEADERS);
  });

  it("PDF Table to Excel (CSV and Excel input)", async () => {
    expect(createDataSheet((await xlsxRows()).rows).headers).toEqual(XLSX_HEADERS);
    expect(createDataSheet(csvRows()).headers).toEqual(CSV_HEADERS);
  });
});

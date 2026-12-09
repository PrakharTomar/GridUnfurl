import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { decodeCsv, parseCsv, sheetDataFromWorksheet } from "../excel-formatter/logic";
import {
  findDuplicates,
  makeDuplicateWorkbook,
  similarityThreshold,
  tableFromRows,
  type DuplicateOptions,
  type DuplicateTable,
} from "./logic";

const fixtures = join(process.cwd(), "fixtures", "duplicate-finder");

function fixture(name: string): DuplicateTable {
  const bytes = readFileSync(join(fixtures, name));
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return tableFromRows(parseCsv(decodeCsv(arrayBuffer), { keepEmptyLines: true }), name);
}

function options(mode: DuplicateOptions["mode"], sensitivity: DuplicateOptions["sensitivity"] = "medium"): DuplicateOptions {
  return { mode, sensitivity };
}

describe("Duplicate Finder input", () => {
  it("detects headers after a title block and keeps physical source row numbers", () => {
    const table = fixture("exact-with-blank-rows.csv");
    const result = findDuplicates(table, options("exact"));

    expect(table.headerRow).toBe(3);
    expect(table.rows.map((row) => row.sourceRowNumber)).toEqual([4, 6, 7, 8]);
    expect(result.groups.map((group) => [group.keptRowNumber, group.removedRowNumbers])).toEqual([
      [4, [6]],
      [7, [8]],
    ]);
  });

  it("parses semicolon CSV and distinguishes rows with delimiter-like cell values", () => {
    const table = fixture("quoted-delimiters.csv");
    const result = findDuplicates(table, options("exact"));

    expect(table.headers).toEqual(["Record Code", "Value A", "Value B"]);
    expect(table.rows[0]?.values[1]).toBe("alpha; revised");
    expect(result.summary).toMatchObject({ duplicateGroups: 1, rowsRemoved: 1, cleanedRows: 3 });
  });

  it("rejects files above the 50,000 non-empty row limit", () => {
    const rows = [["Code"], ...Array.from({ length: 50_001 }, (_value, index) => [`item-${index}`])];

    expect(() => tableFromRows(rows, "large.csv")).toThrow("50,000");
  });

  it("reads XLSX worksheet rows and exports formula results as values", async () => {
    const source = new ExcelJS.Workbook();
    const sourceSheet = source.addWorksheet("Synthetic data");
    sourceSheet.addRow(["Code", "Calculated value"]);
    sourceSheet.addRow(["item-31", { formula: "1+2", result: 3 }]);
    const table = tableFromRows(sheetDataFromWorksheet(sourceSheet).rows, sourceSheet.name);
    const result = findDuplicates(table, options("exact"));
    const outputBytes = await makeDuplicateWorkbook(table, result);
    const outputWorkbook = new ExcelJS.Workbook();
    await outputWorkbook.xlsx.load(outputBytes);

    expect(table.rows).toHaveLength(1);
    expect(outputWorkbook.getWorksheet("Cleaned")?.getCell("B2").value).toBe(3);
  });
});

describe("Duplicate Finder modes", () => {
  it("keeps the first exact row and removes later normalized duplicates", () => {
    const table = fixture("exact-with-blank-rows.csv");
    const result = findDuplicates(table, options("exact"));

    expect(result.summary).toEqual({
      inputRows: 4,
      duplicateGroups: 2,
      rowsRemoved: 2,
      cleanedRows: 2,
    });
    expect(result.cleanedRows.map((row) => row[0])).toEqual(["item-01", "item-02"]);
    expect(result.groups[0]).toMatchObject({
      group: 1,
      rowsInGroup: 2,
      keptRowNumber: 4,
      removedRowNumbers: [6],
    });
  });

  it("detects fuzzy duplicates at the selected threshold", () => {
    const table = fixture("fuzzy-rows.csv");
    const strictResult = findDuplicates(table, options("fuzzy", "strict"));
    const looseResult = findDuplicates(table, options("fuzzy", "loose"));

    expect(strictResult.summary).toMatchObject({ duplicateGroups: 1, rowsRemoved: 1, cleanedRows: 3 });
    expect(strictResult.groups[0]).toMatchObject({
      keptRowNumber: 2,
      removedRowNumbers: [3],
    });
    expect(similarityThreshold("strict")).toBe(0.9);
    expect(similarityThreshold("medium")).toBe(0.82);
    expect(similarityThreshold("loose")).toBe(0.72);
    expect(looseResult.summary.rowsRemoved).toBeGreaterThanOrEqual(strictResult.summary.rowsRemoved);
  });

  it("limits fuzzy mode by row count and normalized row length", () => {
    const manyRows: DuplicateTable = {
      sheetName: "many",
      headerRow: 1,
      headers: ["Code"],
      rows: Array.from({ length: 501 }, (_value, index) => ({
        values: [`item-${index}`],
        sourceRowNumber: index + 2,
      })),
    };
    const longRow: DuplicateTable = {
      sheetName: "long",
      headerRow: 1,
      headers: ["Description"],
      rows: [{ values: ["x".repeat(300)], sourceRowNumber: 2 }],
    };

    expect(() => findDuplicates(manyRows, options("fuzzy"))).toThrow("limited to 500 rows");
    expect(() => findDuplicates(longRow, options("fuzzy"))).toThrow("256 characters or fewer");
  });

  it("handles 50,000 rows in exact mode with indexed matching", () => {
    const table: DuplicateTable = {
      sheetName: "large",
      headerRow: 1,
      headers: ["Code"],
      rows: Array.from({ length: 50_000 }, (_value, index) => ({
        values: [`item-${index}`],
        sourceRowNumber: index + 2,
      })),
    };
    const result = findDuplicates(table, options("exact"));

    expect(result.summary).toEqual({
      inputRows: 50_000,
      duplicateGroups: 0,
      rowsRemoved: 0,
      cleanedRows: 50_000,
    });
  });
});

describe("Duplicate Finder workbook", () => {
  it("exports styled Cleaned and Duplicate groups sheets with source row numbers", async () => {
    const table = fixture("exact-with-blank-rows.csv");
    const result = findDuplicates(table, options("exact"));
    const original = readFileSync(join(fixtures, "exact-with-blank-rows.csv"));
    const originalCopy = Buffer.from(original);
    const bytes = await makeDuplicateWorkbook(table, result);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);
    const cleaned = workbook.getWorksheet("Cleaned");
    const groups = workbook.getWorksheet("Duplicate groups");

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Cleaned", "Duplicate groups"]);
    expect(cleaned?.getCell("A1").font.color?.argb).toBe("FFFFFFFF");
    expect(cleaned?.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
    expect(cleaned?.getCell("A2").value).toBe("item-01");
    expect(groups?.getCell("C2").value).toBe(4);
    expect(groups?.getCell("D2").value).toBe("6");
    expect(original.equals(originalCopy)).toBe(true);
  });
});

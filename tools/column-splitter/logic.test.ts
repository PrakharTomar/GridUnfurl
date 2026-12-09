import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { decodeCsv, parseCsv, sheetDataFromWorksheet } from "../excel-formatter/logic";
import {
  guessColumn,
  makeColumnSplitWorkbook,
  splitColumn,
  tableFromRows,
  type ColumnSplitOptions,
  type ColumnSplitTable,
} from "./logic";

const fixtures = join(process.cwd(), "fixtures", "column-splitter");

function fixture(name: string): ColumnSplitTable {
  const bytes = readFileSync(join(fixtures, name));
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return tableFromRows(parseCsv(decodeCsv(arrayBuffer), { keepEmptyLines: true }), name);
}

function options(overrides: Partial<ColumnSplitOptions> = {}): ColumnSplitOptions {
  return {
    splitType: "name",
    mode: "insert",
    selectedColumn: 0,
    separator: "::",
    ...overrides,
  };
}

describe("Column Splitter input and guesses", () => {
  it("uses the detected headers and guesses name and email columns", () => {
    const table = fixture("names-with-blanks.csv");

    expect(table.headers).toEqual(["Contact Name", "Team"]);
    expect(table.rows).toHaveLength(4);
    expect(guessColumn(table.headers, "name")).toBe(0);
    expect(guessColumn(["Status", "Work email"], "email")).toBe(1);
  });

  it("rejects more than 50,000 non-empty data rows", () => {
    const rows = [["Record"], ...Array.from({ length: 50_001 }, (_value, index) => [`value-${index}`])];

    expect(() => tableFromRows(rows, "large.csv")).toThrow("50,000");
  });

  it("ignores fully blank rows and splits exactly 50,000 non-empty rows", () => {
    const table = tableFromRows([
      ["Full Name", "Note"],
      ["", ""],
      ...Array.from({ length: 50_000 }, (_value, index) => [`Record ${index}`, "kept"]),
    ], "large.csv");
    const result = splitColumn(table, options());

    expect(table.rows).toHaveLength(50_000);
    expect(result.rowCount).toBe(50_000);
    expect(result.rows[49_999]).toEqual(["Record 49999", "Record", "49999", "kept"]);
  });
});

describe("Column Splitter modes", () => {
  it("splits multi-word, one-word, and blank names without dropping the remaining name", () => {
    const result = splitColumn(fixture("names-with-blanks.csv"), options());

    expect(result.headers).toEqual(["Contact Name", "First name", "Last name", "Team"]);
    expect(result.previewRows.slice(0, 3)).toEqual([
      ["  Sample   Person Alpha  ", "Sample", "Person Alpha", "North"],
      ["Record Beta", "Record", "Beta", "South"],
      ["", "", "", "East"],
    ]);
    expect(result.previewRows[3]).toEqual(["Synthetic User Gamma", "Synthetic", "User Gamma", "West"]);
  });

  it("splits an email at the first @ and handles missing separators", () => {
    const result = splitColumn(fixture("emails-with-extra-at.csv"), options({
      splitType: "email",
      selectedColumn: 0,
    }));

    expect(result.headers.slice(0, 3)).toEqual(["Email address", "User", "Domain"]);
    expect(result.previewRows).toContainEqual([" first @second@example.test ", "first", "second@example.test", "held"]);
    expect(result.previewRows).toContainEqual(["plain-text", "plain-text", "", "review"]);
    expect(result.previewRows).toContainEqual(["beta+tag@sub.example.test", "beta+tag", "sub.example.test", "pending"]);
  });

  it("splits only at the first literal multi-character custom separator", () => {
    const result = splitColumn(fixture("custom-delimiters.csv"), options({
      splitType: "custom",
      selectedColumn: 0,
    }));

    expect(result.previewRows[0]).toEqual(["alpha::beta::gamma", "alpha", "beta::gamma", "one"]);
    expect(result.previewRows[1]).toEqual(["single-value", "single-value", "", "two"]);
    expect(result.previewRows[2]).toEqual([" left::right ", " left", "right ", "three"]);
  });

  it("preserves whitespace-only custom values when the row has other data", () => {
    const table = tableFromRows([["Path", "Label"], ["   ", "kept"]], "spaces.csv");
    const result = splitColumn(table, options({ splitType: "custom" }));

    expect(result.previewRows[0]).toEqual(["   ", "   ", "", "kept"]);
  });

  it("rejects an empty custom separator", () => {
    expect(() => splitColumn(fixture("custom-delimiters.csv"), options({
      splitType: "custom",
      separator: "",
    }))).toThrow("separator");
  });

  it("replaces the source column in place and makes colliding headers unique", () => {
    const table = tableFromRows([
      ["First name", "Full Name", "Last name", "Value"],
      ["Existing", "Sample Record Alpha", "Taken", "ok"],
    ], "headers.csv");
    const result = splitColumn(table, options({ selectedColumn: 1, mode: "replace" }));

    expect(result.headers).toEqual(["First name", "First name (2)", "Last name (2)", "Last name", "Value"]);
    expect(result.previewRows[0]).toEqual(["Existing", "Sample", "Record Alpha", "Taken", "ok"]);
  });

  it("keeps the original source column in replace-independent insert mode", () => {
    const table = tableFromRows([["Before", "Email", "After"], ["a", "x@example.test", "z"]], "insert.csv");
    const result = splitColumn(table, options({ splitType: "email", selectedColumn: 1 }));

    expect(result.headers).toEqual(["Before", "Email", "User", "Domain", "After"]);
    expect(result.previewRows[0]).toEqual(["a", "x@example.test", "x", "example.test", "z"]);
  });

  it("writes a styled workbook with the transformed rows", async () => {
    const result = splitColumn(fixture("names-with-blanks.csv"), options({ mode: "replace" }));
    const bytes = await makeColumnSplitWorkbook(result);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);
    const worksheet = workbook.getWorksheet("Split");

    expect(worksheet?.getRow(1).values).toEqual([, "First name", "Last name", "Team"]);
    expect(worksheet?.getRow(2).values).toEqual([, "Sample", "Person Alpha", "North"]);
    expect(worksheet?.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
  });

  it("reads XLSX worksheet values and keeps unrelated values intact", () => {
    const source = new ExcelJS.Workbook();
    const worksheet = source.addWorksheet("Example");
    worksheet.addRow(["Full Name", "Count"]);
    worksheet.addRow(["Sample Person Alpha", 42]);
    const table = tableFromRows(sheetDataFromWorksheet(worksheet).rows, worksheet.name);
    const result = splitColumn(table, options());

    expect(result.headers).toEqual(["Full Name", "First name", "Last name", "Count"]);
    expect(result.rows[0]).toEqual(["Sample Person Alpha", "Sample", "Person Alpha", 42]);
  });
});

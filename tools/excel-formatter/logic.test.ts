import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPTIONS,
  decodeCsv,
  findHeaderRow,
  guessColumnType,
  makeFormattedWorkbook,
  normalizeHeaders,
  parseCsv,
  parseDate,
  parseNumber,
  sheetDataFromWorksheet,
  summarizeSheet,
  type FormatterRequest,
  type SheetData,
} from "./logic";

const fixtures = join(process.cwd(), "fixtures", "excel-formatter");
const salesCsv = readFileSync(join(fixtures, "sales-semicolon.csv"), "utf8");
const wideCsv = readFileSync(join(fixtures, "wide-report.csv"), "utf8");
const staffBytes = readFileSync(join(fixtures, "staff-list.xlsx"));

function toArrayBuffer(bytes: Buffer): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function request(overrides: Partial<FormatterRequest> = {}): FormatterRequest {
  return {
    headerRow: 1,
    columnTypes: [],
    options: { ...DEFAULT_OPTIONS },
    ...overrides,
  };
}

async function loadOutput(bytes: ArrayBuffer): Promise<ExcelJS.Worksheet> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  return workbook.worksheets[0] as ExcelJS.Worksheet;
}

describe("Excel Formatter input parsing", () => {
  it("detects CSV delimiters and parses semicolon-separated values", () => {
    const rows = parseCsv(salesCsv);

    expect(rows[0]).toEqual(["Record ID", "Order Date", "Units", "Revenue", "Notes"]);
    expect(rows[1]?.[2]).toBe("1,23,456");
    expect(rows[1]?.[3]).toBe("₹ 8400.50");
    expect(parseCsv("one\ttwo\n1\t2")[0]).toEqual(["one", "two"]);
    expect(parseCsv("one,two\n1,2")[0]).toEqual(["one", "two"]);
  });

  it("accepts valid one- and two-column CSVs with trailing newlines while preserving parse errors", () => {
    expect(parseCsv("Name,Value\nSample,1\n", { keepEmptyLines: true })).toEqual([
      ["Name", "Value"],
      ["Sample", "1"],
    ]);
    expect(parseCsv("Record\nitem\n", { keepEmptyLines: true })).toEqual([
      ["Record"],
      ["item"],
    ]);
    expect(() => parseCsv('Name,Value\n"Asha,1\n')).toThrow("format");
  });

  it("decodes UTF-8 with a BOM and falls back to Windows-1252", () => {
    const utf8 = new TextEncoder().encode("\uFEFFname;amount\nsample;₹1");
    const windows1252 = new Uint8Array([0x6e, 0x61, 0x6d, 0x65, 0x2c, 0x63, 0x61, 0x66, 0xe9]);

    expect(decodeCsv(utf8.buffer)).toContain("₹1");
    expect(decodeCsv(windows1252.buffer)).toBe("name,café");
  });

  it("reports an empty CSV in plain language", () => {
    expect(() => parseCsv(" \r\n ")).toThrow("This file is empty.");
  });

  it("finds the header below a merged title block in the workbook fixture", async () => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(toArrayBuffer(staffBytes));
    const sheet = workbook.worksheets[0];
    expect(sheet).toBeDefined();
    const data = sheetDataFromWorksheet(sheet as ExcelJS.Worksheet);

    expect(findHeaderRow(data.rows)).toBe(3);
    expect(data.mergedRanges).toContain("A1:E2");
    expect(summarizeSheet(data).hasMergedCells).toBe(true);
  });

  it("normalizes duplicate headers and blank header cells", () => {
    expect(normalizeHeaders(["Region", "Region", "", "Region"])).toEqual([
      "Region",
      "Region (2)",
      "Column C",
      "Region (3)",
    ]);
  });

  it("keeps a mixed number-and-text column as Text unless overridden", () => {
    expect(guessColumnType(["12", "pending"]).type).toBe("Text");
    expect(parseNumber(" 42 ")).toBe(42);
    expect(parseNumber("1,23,456")).toBe(123456);
    expect(parseNumber("1,234,567")).toBe(1234567);
  });

  it("protects phone numbers, leading zero values, plus-prefixed values, and long IDs", () => {
    for (const values of [["001234"], ["+91 020 555 0180"], ["123456789012345678"]]) {
      expect(guessColumnType(values)).toEqual({ type: "ID/Phone", protected: true });
    }
  });

  it("parses supported date forms with day-first defaults and Excel serials", () => {
    expect(parseDate("03/04/2026")?.toISOString()).toBe("2026-04-03T00:00:00.000Z");
    expect(parseDate("03/04/2026", true)?.toISOString()).toBe("2026-03-04T00:00:00.000Z");
    expect(parseDate("14-Feb-2026")?.toISOString()).toBe("2026-02-14T00:00:00.000Z");
    expect(parseDate("2026-02-20")?.toISOString()).toBe("2026-02-20T00:00:00.000Z");
    expect(parseDate(46000)?.getTime()).toBe(Date.UTC(2025, 11, 9));
  });
});

describe("formatted workbook output", () => {
  it("writes header styling, freeze panes, filters, and bounded widths", async () => {
    const output = await makeFormattedWorkbook(
      { name: "Dataset", rows: parseCsv(salesCsv), mergedRanges: [] },
      request({ headerRow: 1, columnTypes: ["ID/Phone", "Date", "Number", "Currency", "Text"] }),
    );
    const sheet = await loadOutput(output);

    expect(sheet.getCell("A1").font.bold).toBe(true);
    expect(sheet.getCell("A1").font.color?.argb).toBe("FFFFFFFF");
    expect(sheet.getCell("A1").alignment.wrapText).toBe(true);
    expect(sheet.views[0]?.state).toBe("frozen");
    expect(sheet.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
    expect(sheet.autoFilter).toBe("A1:E5");
    for (let column = 1; column <= sheet.columnCount; column += 1) {
      expect(sheet.getColumn(column).width).toBeGreaterThanOrEqual(8);
      expect(sheet.getColumn(column).width).toBeLessThanOrEqual(60);
    }
    expect(sheet.getCell("C2").value).toBe(123456);
    expect(sheet.getCell("C2").numFmt).toBe("[>=10000000]##,##,##,##0;[>=100000]##,##,##0;##,##0");
    expect(sheet.getCell("D2").value).toBe(8400.5);
    expect(sheet.getCell("D2").numFmt).toContain("₹");
    expect(sheet.getCell("B2").value).toBeInstanceOf(Date);
  });

  it("keeps phone and long ID values as text, preserving their original characters", async () => {
    const original = Buffer.from(staffBytes);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(toArrayBuffer(staffBytes));
    const sourceSheet = workbook.worksheets[0] as ExcelJS.Worksheet;
    const data = sheetDataFromWorksheet(sourceSheet);
    const output = await makeFormattedWorkbook(data, request({ headerRow: 3 }));
    const formatted = await loadOutput(output);

    expect(formatted.getCell("A2").value).toBe("000042");
    expect(formatted.getCell("A2").numFmt).toBe("@");
    expect(formatted.getCell("C2").value).toBe("02005550180");
    expect(formatted.getCell("C2").numFmt).toBe("@");
    expect(formatted.getCell("A3").value).toBe("123456789012345678");
    expect(formatted.getCell("E2").value).toMatchObject({ formula: "D4*2", result: 2501 });
    expect(formatted.model.merges).toEqual([]);
    expect(staffBytes.equals(original)).toBe(true);
  });

  it("handles a header-only file without adding data rows", async () => {
    const output = await makeFormattedWorkbook(
      { name: "Empty rows", rows: [["Only header"]], mergedRanges: [] },
      request(),
    );
    const sheet = await loadOutput(output);

    expect(sheet.rowCount).toBe(1);
    expect(sheet.autoFilter).toBe("A1:A1");
  });

  it("reports an empty workbook and keeps mixed columns as text when formatting", async () => {
    const empty: SheetData = { name: "Empty", rows: [], mergedRanges: [] };
    await expect(makeFormattedWorkbook(empty, request())).rejects.toThrow("This file is empty.");
    const mixed = await makeFormattedWorkbook(
      { name: "Mixed", rows: [["Amount"], ["42"], ["pending"]], mergedRanges: [] },
      request({ columnTypes: ["Text"] }),
    );
    const sheet = await loadOutput(mixed);
    expect(sheet.getCell("A2").value).toBe("42");
    expect(sheet.getCell("A3").value).toBe("pending");
  });

  it("refuses a file above the 50,000 data-row limit with the row count", async () => {
    const rows: SheetData["rows"] = [["Value"]];
    for (let index = 0; index < 50_001; index += 1) rows.push([String(index)]);

    await expect(
      makeFormattedWorkbook({ name: "Over limit", rows, mergedRanges: [] }, request()),
    ).rejects.toThrow("This file has 50,001 rows. The free limit is 50,000.");
  });

  it("caps long text columns at 60 characters and wraps their cells", async () => {
    const rows = parseCsv(wideCsv);
    const data: SheetData = { name: "Wide report", rows, mergedRanges: [] };
    const output = await makeFormattedWorkbook(data, request());
    const sheet = await loadOutput(output);

    expect(sheet.columnCount).toBe(40);
    expect(sheet.getCell("C1").value).toBe("Column C");
    expect(sheet.getColumn(1).width).toBe(60);
    expect(sheet.getCell("A2").alignment.wrapText).toBe(true);
  });

  it("uses the international grouping option and creates real dates in the chosen format", async () => {
    const data: SheetData = {
      name: "Options",
      rows: [["Date", "Number"], ["03/04/2026", "1234567"]],
      mergedRanges: [],
    };
    const output = await makeFormattedWorkbook(
      data,
      request({
        columnTypes: ["Date", "Number"],
        options: { ...DEFAULT_OPTIONS, dateStyle: "YYYY-MM-DD", numberGrouping: "International" },
      }),
    );
    const sheet = await loadOutput(output);

    expect(sheet.getCell("A2").value).toBeInstanceOf(Date);
    expect(sheet.getCell("A2").numFmt).toBe("yyyy-mm-dd");
    expect(sheet.getCell("B2").value).toBe(1234567);
    expect(sheet.getCell("B2").numFmt).toBe("#,##0");
  });

  it("formats 50,000 rows by 10 columns in Node within 10 seconds", async () => {
    const rows: SheetData["rows"] = [["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"]];
    for (let row = 1; row <= 50_000; row += 1) {
      rows.push(Array.from({ length: 10 }, (_, column) => String(row + column)));
    }
    const start = performance.now();
    await makeFormattedWorkbook(
      { name: "Large data", rows, mergedRanges: [] },
      request({
        columnTypes: Array.from({ length: 10 }, () => "Text"),
        options: { ...DEFAULT_OPTIONS, borders: "None" },
      }),
    );

    expect(performance.now() - start).toBeLessThan(10_000);
  }, 30_000);
});

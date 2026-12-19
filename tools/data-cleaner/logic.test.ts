import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_CLEANER_OPTIONS,
  cleanSheet,
  createCleanWorkbook,
  guessColumnRole,
  inspectSheet,
  type CleanRequest,
  type CleanerOptions,
} from "./logic";
import {
  decodeCsv,
  findHeaderRow,
  parseCsv,
  sheetDataFromWorksheet,
  type SheetData,
} from "../excel-formatter/logic";

const fixtures = join(process.cwd(), "fixtures", "data-cleaner");
const contactsBuffer = readFileSync(join(fixtures, "contacts-india.csv"));
const globalBuffer = readFileSync(join(fixtures, "global-list.csv"));
const eventBuffer = readFileSync(join(fixtures, "event-registrations.xlsx"));

function request(sheet: SheetData, options: Partial<CleanerOptions> = {}): CleanRequest {
  const inspection = inspectSheet(sheet);
  return {
    headerRow: inspection.headerRow,
    columns: inspection.columns,
    options: { ...DEFAULT_CLEANER_OPTIONS, ...options },
  };
}

function csvSheet(buffer: Buffer, name: string, keepEmptyLines = true): SheetData {
  const bytes = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
  return { name, rows: parseCsv(decodeCsv(bytes), { keepEmptyLines }), mergedRanges: [] };
}

async function openWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  const bytes = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
  await workbook.xlsx.load(bytes);
  return workbook;
}

describe("Data Cleaner shared file reading", () => {
  it("uses the Excel Formatter's delimiter and header detection for semicolon CSV", () => {
    const sheet = csvSheet(globalBuffer, "global-list.csv");
    expect(sheet.rows[0]).toEqual(["Full Name", "Mobile", "E-mail", "Total"]);
    expect(findHeaderRow(sheet.rows)).toBe(1);
    expect(inspectSheet(sheet).columns.map((column) => column.role)).toEqual(["Name", "Phone", "Email", "Number"]);
  });

  it("can preserve blank CSV rows for the blank-row cleaning option", () => {
    const sheet = csvSheet(contactsBuffer, "contacts-india.csv");
    const defaultParse = csvSheet(contactsBuffer, "contacts-india.csv", false);
    expect(sheet.rows.some((row) => row.every((cell) => cell === ""))).toBe(true);
    expect(defaultParse.rows.some((row) => row.every((cell) => cell === ""))).toBe(false);
  });

  it("uses a strict greater-than-60-percent threshold for content guesses", () => {
    const validPhones = ["98765 11111", "98765 22222", "98765 33333", "98765 44444"];
    expect(guessColumnRole("Unknown", [...validPhones.slice(0, 3), "12345", "12345"])).toBe("Text");
    expect(guessColumnRole("Unknown", [...validPhones, "12345"])).toBe("Phone");
  });
});

describe("Data Cleaner fixture processing", () => {
  it("cleans the India contacts fixture and records the expected counts and changes", async () => {
    const source = csvSheet(contactsBuffer, "contacts-india.csv");
    const original = Buffer.from(contactsBuffer);
    const cleaned = cleanSheet(source, request(source, { removeBlankRows: true, splitNames: true }));

    expect(cleaned.summary).toMatchObject({
      phonesStandardised: 7,
      invalidPhones: 1,
      emailTyposFixed: 6,
      blankRowsRemoved: 1,
    });
    expect(cleaned.summary.summary).toBe(
      "7 phones standardised · 1 invalid phone flagged · 6 email typos fixed · 1 blank row removed",
    );
    expect(cleaned.cleanedRows).toHaveLength(9);
    expect(cleaned.cleanedRows[0]?.slice(0, 5)).toEqual([
      "Rahul Kumar",
      "+91 98765 43210",
      "rahul.k@gmail.com",
      123456,
      "needs review",
    ]);
    expect(cleaned.outputHeaders).toContain("Phone (other)");
    expect(cleaned.cleanedRows[3]?.[cleaned.outputHeaders.indexOf("Phone (other)")]).toBe("+91 91234 56789");
    expect(cleaned.cleanedRows[4]?.at(-1)).toContain("Invalid phone number");
    expect(cleaned.changes).toContainEqual(expect.objectContaining({
      column: "Email",
      before: " Rahul.K@GMIAL.com, ",
      after: "rahul.k@gmail.com",
      rule: "Email domain typo corrected",
    }));
    expect(cleaned.changes).toContainEqual(expect.objectContaining({
      column: "Phone (other)",
      after: "+91 91234 56789",
      rule: "Additional phone numbers moved to another column",
    }));

    const xlsx = await createCleanWorkbook(cleaned);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(xlsx);
    const output = workbook.getWorksheet("Cleaned");
    const changes = workbook.getWorksheet("Changes");
    expect(output?.getCell("A2").value).toBe("Rahul Kumar");
    expect(output?.getCell("B2").value).toBe("+91 98765 43210");
    expect(changes?.getRow(1).values).toEqual([, "Row", "Column", "Before", "After", "Rule"]);
    expect(changes?.getRow(2).values).toEqual([
      ,
      cleaned.changes[0]?.row,
      cleaned.changes[0]?.column,
      cleaned.changes[0]?.before,
      cleaned.changes[0]?.after,
      cleaned.changes[0]?.rule,
    ]);
    expect(contactsBuffer.equals(original)).toBe(true);
  });

  it("fills merged XLSX values and handles numeric phone cells", async () => {
    const original = Buffer.from(eventBuffer);
    const sourceWorkbook = await openWorkbook(eventBuffer);
    const sourceSheet = sourceWorkbook.worksheets[0];
    expect(sourceSheet).toBeDefined();
    const sheetData = sheetDataFromWorksheet(sourceSheet as ExcelJS.Worksheet, { keepMergedBlank: true });
    const cleaned = cleanSheet(sheetData, request(sheetData));
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await createCleanWorkbook(cleaned));
    const output = workbook.getWorksheet("Cleaned");

    expect(inspectSheet(sheetData).headerRow).toBe(2);
    expect(output?.getCell("B2").value).toBe("+91 98765 43210");
    expect(output?.getCell("E3").value).toBe("merged note");
    expect(cleaned.hasMergedCells).toBe(true);
    expect(cleaned.changes).toContainEqual(expect.objectContaining({
      before: "",
      after: "merged note",
      rule: "Merged value filled",
    }));
    expect(eventBuffer.equals(original)).toBe(true);
  });

  it("keeps Devanagari names unchanged and preserves valid international phones", () => {
    const source = csvSheet(globalBuffer, "global-list.csv");
    const cleaned = cleanSheet(source, {
      headerRow: 1,
      columns: inspectSheet(source, 1).columns,
      options: DEFAULT_CLEANER_OPTIONS,
    });
    expect(cleaned.cleanedRows[0]?.[0]).toBe("Sample Contact");
    expect(cleaned.cleanedRows[0]?.[1]).toBe("+44 20 7946 0958");
    expect(cleaned.cleanedRows[2]?.[0]).toBe("राहुल शर्मा");
    expect(cleaned.cleanedRows[2]?.[1]).toBe("+91 98765 43210");
    expect(cleaned.summary.invalidPhones).toBe(0);
  });

  it("removes exact duplicates only when selected and exposes split-name columns", () => {
    const source: SheetData = {
      name: "Synthetic",
      rows: [["Name", "Email"], ["Dr. priya nair", "person@example.org"], ["Dr. priya nair", "person@example.org"]],
      mergedRanges: [],
    };
    const cleaned = cleanSheet(source, request(source, { splitNames: true, removeExactDuplicates: true }));

    expect(cleaned.cleanedRows).toHaveLength(1);
    expect(cleaned.outputHeaders).toEqual([
      "Name",
      "Email",
      "Name - Title",
      "Name - First",
      "Name - Middle",
      "Name - Last",
      "Cleaner notes",
    ]);
    expect(cleaned.cleanedRows[0]).toEqual(["Dr. Priya Nair", "person@example.org", "Dr", "Priya", "", "Nair", ""]);
    expect(cleaned.summary.duplicateRowsRemoved).toBe(1);
  });

  it("records normalized blank and duplicate column headings", () => {
    const source: SheetData = {
      name: "Synthetic",
      rows: [["Name", "", "Name"], ["Sample Person", "value", "Second Person"]],
      mergedRanges: [],
    };
    const cleaned = cleanSheet(source, {
      headerRow: 1,
      columns: inspectSheet(source, 1).columns,
      options: DEFAULT_CLEANER_OPTIONS,
    });
    expect(cleaned.outputHeaders.slice(0, 3)).toEqual(["Name", "Column B", "Name (2)"]);
    expect(cleaned.beforePreview[0]).toEqual(["Name", "", "Name"]);
    expect(cleaned.changes).toContainEqual(expect.objectContaining({
      row: 1,
      column: "Column B",
      before: "",
      after: "Column B",
      rule: "Column heading normalised",
    }));
    expect(cleaned.changedCells).toContainEqual({ row: 0, column: 1 });
  });

  it("does not fix email domain typos when that option is off", () => {
    const source: SheetData = {
      name: "Synthetic",
      rows: [["Email"], ["USER@GMIAL.COM"]],
      mergedRanges: [],
    };
    const cleaned = cleanSheet(source, request(source, { fixEmailTypos: false }));
    expect(cleaned.cleanedRows[0]?.[0]).toBe("user@gmial.com");
    expect(cleaned.summary.emailTyposFixed).toBe(0);
  });

  it("limits cleaned data to 50,000 rows", () => {
    const rows: SheetData["rows"] = [["Value"]];
    for (let index = 0; index < 50_001; index += 1) rows.push([`row ${index}`]);
    const sheet: SheetData = { name: "Synthetic", rows, mergedRanges: [] };
    expect(() => cleanSheet(sheet, {
      headerRow: 1,
      columns: [{ index: 0, name: "Value", role: "Text" }],
      options: DEFAULT_CLEANER_OPTIONS,
    })).toThrow("This file has 50,001 rows. The free limit is 50,000.");
  });

  it("caps the change log and includes a note in its last available entry", () => {
    const rows: SheetData["rows"] = [["Name"]];
    for (let index = 0; index < 10_001; index += 1) rows.push([` Sample ${index} `]);
    const sheet: SheetData = { name: "Synthetic", rows, mergedRanges: [] };
    const cleaned = cleanSheet(sheet, {
      headerRow: 1,
      columns: [{ index: 0, name: "Name", role: "Text" }],
      options: DEFAULT_CLEANER_OPTIONS,
    });

    expect(cleaned.changes).toHaveLength(10_000);
    expect(cleaned.changesTruncated).toBe(true);
    expect(cleaned.changes[9_999]?.rule).toBe("Change log capped at 10,000 entries.");
  });

  it("formats 50,000 rows into a workbook in Node within 10 seconds", async () => {
    const rows: SheetData["rows"] = [["First", "Second", "Third", "Fourth", "Fifth"]];
    for (let index = 0; index < 50_000; index += 1) {
      rows.push([`row ${index}`, "kept", "clean", "values", "here"]);
    }
    const sheet: SheetData = { name: "Synthetic", rows, mergedRanges: [] };
    const cleanRequest: CleanRequest = {
      headerRow: 1,
      columns: rows[0]?.map((name, index) => ({ index, name: String(name), role: "Text" })) ?? [],
      options: { ...DEFAULT_CLEANER_OPTIONS, removeBlankRows: false },
    };
    const start = performance.now();
    const data = cleanSheet(sheet, cleanRequest);
    await createCleanWorkbook(data);
    expect(performance.now() - start).toBeLessThan(10_000);
  }, 30_000);
});

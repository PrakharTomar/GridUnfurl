import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { matchLists } from "../../lib/match/assign";
import {
  getMappedFields,
  guessColumnMapping,
  makeDecisionKey,
  mapRows,
  parseDecisionStore,
  serializeDecisionStore,
  validateSharedMappings,
  type ColumnMapping,
} from "./logic";
import { createMatchWorkbook } from "./workbook";

describe("List Matcher tool logic", () => {
  it("guesses full name, first/last, phone, and email columns without fixing user headers", () => {
    expect(guessColumnMapping(["Full Name", "Phone number", "Work email"])).toEqual({
      fullName: 0,
      firstName: null,
      lastName: null,
      phone: 1,
      email: 2,
    });
    expect(guessColumnMapping(["Given Name", "Family Name", "Contact", "Mail"])).toEqual({
      fullName: null,
      firstName: 0,
      lastName: 1,
      phone: null,
      email: 3,
    });
  });

  it("requires a shared mapped field and joins mapped first/last name columns", () => {
    const mappingA: ColumnMapping = {
      fullName: null,
      firstName: 0,
      lastName: 1,
      phone: 2,
      email: null,
    };
    const mappingB: ColumnMapping = {
      fullName: null,
      firstName: null,
      lastName: null,
      phone: null,
      email: 1,
    };
    expect(getMappedFields(mappingA)).toEqual(["name", "phone"]);
    expect(() => validateSharedMappings(mappingA, mappingB)).toThrow(
      "Map at least one column that both lists share.",
    );
    expect(mapRows([["Riya", "Shah", "+91 9876543210"]], mappingA)).toEqual([
      { rowNumber: 1, firstName: "Riya", lastName: "Shah", phone: "+91 9876543210" },
    ]);
  });

  it("creates deterministic SHA-256 decision keys without storing canonical text", async () => {
    const first = await makeDecisionKey(
      { name: "Riya Shah", phone: "+91 9876543210" },
      { name: "Riya Shah", phone: "+91 9876543210" },
    );
    const second = await makeDecisionKey(
      { name: "Riya Shah", phone: "+91 9876543210" },
      { name: "Riya Shah", phone: "+91 9876543210" },
    );
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).toBe(second);
    expect(first).not.toContain("Riya");
  });

  it("round-trips remembered decisions and rejects invalid imports", () => {
    const store = {
      ["a".repeat(64)]: { status: "accepted" as const, date: "2026-12-07" },
    };
    expect(parseDecisionStore(serializeDecisionStore(store))).toEqual(store);
    expect(() => parseDecisionStore("{")).toThrow("That decisions file is not valid JSON.");
    expect(() => parseDecisionStore(JSON.stringify({ decisions: { "plain-name": store["a".repeat(64)] } })))
      .toThrow("The decisions file contains an invalid entry.");
  });

  it.each([1, 2, 3])("reads and matches messy fixture set %i locally", (set) => {
    const outreach = parseFixture(set, "outreach.csv");
    const registrations = parseFixture(set, "registrations.csv");
    const headersA = Object.keys(outreach[0] ?? {});
    const headersB = Object.keys(registrations[0] ?? {});
    const mappingA = guessColumnMapping(headersA);
    const mappingB = guessColumnMapping(headersB);
    const rowsA = mapRows(toMatrix(outreach, headersA), mappingA);
    const rowsB = mapRows(toMatrix(registrations, headersB), mappingB);
    const result = matchLists(rowsA, rowsB, {
      mappedFields: {
        listA: getMappedFields(mappingA),
        listB: getMappedFields(mappingB),
      },
    });

    expect(result.assignments).toHaveLength(outreach.length);
    expect(result.assignments.some((assignment) => assignment.tier === "Matched")).toBe(true);
    expect(result.assignments.some((assignment) => assignment.tier === "Possible")).toBe(true);
  });

  it("matches the real set_1 fixtures and exports the required six worksheets", async () => {
    const aRows = parseFixture(1, "outreach.csv");
    const bRows = parseFixture(1, "registrations.csv");
    const assignments = matchLists(
      aRows.map((row) => ({ name: row.full_name, phone: row.phone, email: row.email })),
      bRows.map((row) => ({ name: row.full_name, phone: row.phone, email: row.email })),
    );
    const workbookBuffer = await createMatchWorkbook({
      listA: {
        label: "Your list",
        headers: ["full_name", "phone", "email", "company"],
        rows: aRows.map((row) => [row.full_name, row.phone, row.email, row.company]),
        fileName: "outreach.csv",
        sheetName: "outreach",
        headerRow: 1,
      },
      listB: {
        label: "Reference list",
        headers: ["full_name", "phone", "email", "ticket_type"],
        rows: bRows.map((row) => [row.full_name, row.phone, row.email, row.ticket_type]),
        fileName: "registrations.csv",
        sheetName: "registrations",
        headerRow: 1,
      },
      assignments: assignments.assignments,
      duplicateBRows: assignments.duplicateBRows,
      decisions: new Map(),
      options: { strictness: "balanced", phoneCountry: "IN", gmailEquivalence: true },
    });

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(workbookBuffer);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      "Summary",
      "Matched",
      "Possible",
      "Not found in B",
      "Only in B",
      "A with match columns",
    ]);
    expect(workbook.getWorksheet("A with match columns")?.rowCount).toBe(aRows.length + 1);
  });
});

function parseFixture(set: number, fileName: string): Array<Record<string, string>> {
  const csv = readFileSync(new URL(`../../fixtures/list-matcher/set_${set}/${fileName}`, import.meta.url), "utf8");
  return Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true }).data;
}

function toMatrix(rows: Array<Record<string, string>>, headers: string[]): string[][] {
  return rows.map((row) => headers.map((header) => row[header] ?? ""));
}

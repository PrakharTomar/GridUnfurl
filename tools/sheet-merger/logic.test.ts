import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { decodeCsv, parseCsv } from "../excel-formatter/logic";
import {
  guessKeyColumn,
  makeMergedWorkbook,
  mergeTables,
  similarity,
  tableFromRows,
  type JoinType,
  type MergeOptions,
  type MergeTable,
} from "./logic";

const fixtures = join(process.cwd(), "fixtures", "sheet-merger");

function fixture(name: string): MergeTable {
  const bytes = readFileSync(join(fixtures, name));
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return tableFromRows(parseCsv(decodeCsv(arrayBuffer)));
}

function options(joinType: JoinType, overrides: Partial<MergeOptions> = {}): MergeOptions {
  return {
    keyA: 0,
    keyB: 0,
    joinType,
    fuzzy: false,
    sensitivity: "medium",
    ...overrides,
  };
}

describe("Sheet Merger input and key handling", () => {
  it("parses messy CSV fixtures, including semicolon delimiters and quoted delimiters", () => {
    const main = fixture("set-2-main.csv");
    const reference = fixture("set-2-reference.csv");

    expect(main.headers).toEqual(["Join Code", "Label", "Note"]);
    expect(main.rows[0]).toEqual(["ticket-11", "alpha; revised", "quoted delimiter"]);
    expect(reference.rows).toHaveLength(3);
  });

  it("guesses a likely key column, falling back to the first column", () => {
    expect(guessKeyColumn(["Description", "External Code", "Amount"])).toBe(1);
    expect(guessKeyColumn(["Value", "Status"])).toBe(0);
  });

  it("rejects CSV inputs above the 50,000 data-row limit", () => {
    const rows = [["Record Key"], ...Array.from({ length: 50_001 }, (_value, index) => [`key-${index}`])];
    expect(() => tableFromRows(rows)).toThrow("50,000");
  });
});

describe("Sheet Merger joins", () => {
  const a = fixture("set-1-main.csv");
  const b = fixture("set-1-reference.csv");

  it.each([
    ["inner", 6],
    ["left", 8],
    ["right", 8],
    ["outer", 10],
  ] as const)("supports the %s join with duplicate and blank keys", (joinType, expectedRows) => {
    const result = mergeTables(a, b, options(joinType));

    expect(result.rows).toHaveLength(expectedRows);
    expect(result.summary).toMatchObject({
      exactMatches: 6,
      unmatchedA: 2,
      unmatchedB: 2,
      outputRows: expectedRows,
    });
    expect(result.headers).toEqual([
      "Record Key",
      "Left Value",
      "Notes",
      "B: Right Value",
      "B: Detail",
      "Match type",
      "Match score",
    ]);
  });

  it("keeps all exact duplicate-key combinations and never matches blank keys", () => {
    const result = mergeTables(a, b, options("outer"));
    const duplicateRows = result.rows.filter((row) => row[0] === "rec-004");
    const blankKeyRows = result.rows.filter((row) => row[0] === "" || row[0] === null);

    expect(duplicateRows).toHaveLength(4);
    expect(blankKeyRows).toHaveLength(2);
    expect(blankKeyRows.map((row) => row[5])).toEqual(["unmatched A", "unmatched B"]);
  });

  it("normalizes keys without changing the displayed source values", () => {
    const result = mergeTables(a, b, options("inner"));

    expect(result.rows[1]?.[0]).toBe(" REC-002 ");
    expect(result.rows[1]?.[5]).toBe("exact");
    expect(result.rows[1]?.[6]).toBe("100%");
  });

  it("keeps sparse rows aligned and exports cached formula results as values", () => {
    const sparseA: MergeTable = {
      headers: ["Key", "Left value", "Extra"],
      rows: [["item-1", "left"]],
    };
    const sparseB: MergeTable = {
      headers: ["Reference", "Right value"],
      rows: [["item-1", { formula: "1+1", result: 2 }]],
    };
    const result = mergeTables(sparseA, sparseB, options("inner"));

    expect(result.rows[0]).toEqual(["item-1", "left", null, 2, "exact", "100%"]);
  });

  it("fuzzy-matches a one-character typo but leaves unmatched rows visible", () => {
    const result = mergeTables(
      fixture("set-3-main.csv"),
      fixture("set-3-reference.csv"),
      options("outer", { fuzzy: true, sensitivity: "strict" }),
    );

    expect(result.summary).toMatchObject({
      exactMatches: 1,
      fuzzyMatches: 1,
      unmatchedA: 1,
      unmatchedB: 1,
      outputRows: 4,
    });
    expect(result.rows.find((row) => row[5] === "fuzzy")?.[6]).toBe("90%");
    expect(similarity("asset-1001", "asset-10l1")).toBe(0.9);
  });

  it("requires fuzzy matching to stay within its small-file limit", () => {
    const large = {
      headers: ["Code"],
      rows: Array.from({ length: 501 }, (_value, index) => [`key-${index}`]),
    };

    expect(() => mergeTables(large, { headers: ["Code"], rows: [["key-1"]] }, options("inner", { fuzzy: true })))
      .toThrow("limited to 500 rows per file");
  });

  it("stops a duplicate-key join before it creates an oversized result", () => {
    const repeatedRows = Array.from({ length: 226 }, () => ["same"]);
    const repeated: MergeTable = { headers: ["Key"], rows: repeatedRows };

    expect(() => mergeTables(repeated, repeated, options("inner"))).toThrow("more than 50,000 output rows");
  });

  it("merges 50,000 rows using indexed exact-key matching", () => {
    const rows = Array.from({ length: 50_000 }, (_value, index) => [`key-${index}`, index]);
    const table: MergeTable = { headers: ["Code", "Value"], rows };
    const result = mergeTables(table, table, options("inner"));

    expect(result.rows).toHaveLength(50_000);
    expect(result.summary.exactMatches).toBe(50_000);
  });
});

describe("Sheet Merger workbook output", () => {
  it("writes a styled workbook with frozen headers, filters, and the merged rows", async () => {
    const result = mergeTables(fixture("set-2-main.csv"), fixture("set-2-reference.csv"), options("inner"));
    const bytes = await makeMergedWorkbook(result);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);
    const sheet = workbook.getWorksheet("Merged");

    expect(sheet?.getCell("A1").value).toBe("Join Code");
    expect(sheet?.getCell("A1").font.color?.argb).toBe("FFFFFFFF");
    expect(sheet?.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
    expect(sheet?.autoFilter).toBeDefined();
    expect(sheet?.getCell("B2").value).toBe("alpha; revised");
  });
});

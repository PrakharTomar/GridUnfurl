import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { decodeCsv, parseCsv, sheetDataFromWorksheet } from "../excel-formatter/logic";
import {
  NONE,
  buildDashboard,
  guessMapping,
  makeDashboardWorkbook,
  periodOf,
  tableFromRows,
  type ActivityTable,
  type DashboardOptions,
} from "./logic";

const fixtures = join(process.cwd(), "fixtures", "team-activity-dashboard");

function bytes(name: string): ArrayBuffer {
  const buffer = readFileSync(join(fixtures, name));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

function csv(name: string): ActivityTable {
  return tableFromRows(parseCsv(decodeCsv(bytes(name)), { keepEmptyLines: true }), name);
}

async function xlsx(name: string): Promise<ActivityTable> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes(name));
  const sheet = workbook.worksheets[0];
  return tableFromRows(sheetDataFromWorksheet(sheet).rows, sheet.name);
}

function options(table: ActivityTable, overrides: Partial<DashboardOptions> = {}): DashboardOptions {
  return { ...guessMapping(table.headers), grouping: "week", monthFirst: false, from: "", to: "", ...overrides };
}

describe("team activity dashboard: reading and mapping", () => {
  it("guesses person, date, type and outcome columns", () => {
    const table = csv("sales-calls.csv");
    expect(guessMapping(table.headers)).toEqual({ person: 0, date: 1, type: 2, outcome: 3, value: NONE });
  });

  it("finds the header under a title row and guesses a value column", async () => {
    const table = await xlsx("outreach-log.xlsx");
    expect(table.headerRow).toBe(2);
    expect(guessMapping(table.headers)).toEqual({ person: 1, date: 0, type: 2, outcome: 3, value: 4 });
  });

  it("guesses from support-style headers with no outcome", () => {
    const table = csv("support-tickets.csv");
    const mapping = guessMapping(table.headers);
    expect(mapping.person).toBe(0);
    expect(mapping.date).toBe(1);
    expect(mapping.outcome).toBe(NONE);
  });
});

describe("team activity dashboard: building", () => {
  it("merges name variants, reads mixed date formats and counts skipped rows", () => {
    const table = csv("sales-calls.csv");
    const dashboard = buildDashboard(table, options(table));
    expect(dashboard.total).toBe(60);
    expect(dashboard.people.map((person) => [person.name, person.total])).toEqual([
      ["Asha Rao", 24],
      ["Ravi Kumar", 24],
      ["Meera Iyer", 12],
    ]);
    expect(dashboard.types).toEqual(["Call", "Email", "Meeting"]);
    expect(dashboard.people[0].byType.Call).toBeGreaterThan(0);
    expect(dashboard.skipped).toEqual({ noPerson: 1, badDate: 1, outsideRange: 0 });
    expect(dashboard.firstDate).toBe("2026-01-01");
    expect(dashboard.lastDate).toBe("2026-01-20");
    expect(dashboard.outcomes.find((outcome) => outcome.name === "No outcome")?.count).toBe(12);
  });

  it("sums values written as numbers or as ₹ text", async () => {
    const table = await xlsx("outreach-log.xlsx");
    const dashboard = buildDashboard(table, options(table, { grouping: "month" }));
    expect(dashboard.hasValue).toBe(true);
    const expected = Array.from({ length: 40 }, (_v, i) => (i % 4 === 0 || i % 4 === 3 ? 15000 + i * 1000 : 0)).reduce((a, b) => a + b, 0);
    expect(dashboard.totalValue).toBe(expected);
    expect(dashboard.periods.map((period) => period.label)).toEqual(["Feb 2026"]);
    expect(dashboard.outcomes[0]).toEqual({ name: "Won", count: 20 });
  });

  it("handles timestamps and filters by date range", () => {
    const table = csv("support-tickets.csv");
    const all = buildDashboard(table, options(table, { type: NONE }));
    expect(all.total).toBe(45);
    expect(all.people.map((person) => person.name)).toEqual(["Neha", "Vikram", "Sana"]);
    const ranged = buildDashboard(table, options(table, { type: NONE, from: "2026-03-10", to: "2026-03-15" }));
    expect(ranged.total).toBeLessThan(45);
    expect(ranged.skipped.outsideRange).toBe(45 - ranged.total);
    expect(ranged.rows.every((row) => row.date >= "2026-03-10" && row.date <= "2026-03-15")).toBe(true);
  });

  it("buckets weeks from Monday and months by calendar month", () => {
    expect(periodOf(new Date(Date.UTC(2026, 0, 4)), "week")).toEqual({ key: "2025-12-29", label: "Week of 29 Dec 2025" });
    expect(periodOf(new Date(Date.UTC(2026, 0, 5)), "week").key).toBe("2026-01-05");
    expect(periodOf(new Date(Date.UTC(2026, 0, 31)), "month")).toEqual({ key: "2026-01", label: "Jan 2026" });
  });

  it("explains empty results and bad settings in plain language", () => {
    const table = csv("sales-calls.csv");
    expect(() => buildDashboard(table, options(table, { from: "2027-01-01" }))).toThrow(/date range/);
    expect(() => buildDashboard(table, options(table, { from: "2026-02-01", to: "2026-01-01" }))).toThrow(/after the To date/);
    expect(() => buildDashboard(table, options(table, { date: 4 }))).toThrow(/name and a date/);
    expect(() => tableFromRows([], "x")).toThrow(/empty/);
  });

  it("processes 50,000 rows quickly", () => {
    const rows = Array.from({ length: 50_000 }, (_v, i) => [`Person ${i % 40}`, `2026-01-${String(1 + (i % 28)).padStart(2, "0")}`, i % 2 ? "Call" : "Email"]);
    const table = tableFromRows([["Owner", "Date", "Activity"], ...rows], "Big");
    const started = Date.now();
    const dashboard = buildDashboard(table, options(table));
    expect(dashboard.total).toBe(50_000);
    expect(dashboard.people).toHaveLength(40);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe("team activity dashboard: workbook", () => {
  it("writes summary, per-person, per-period, outcome and log sheets", async () => {
    const table = await xlsx("outreach-log.xlsx");
    const dashboard = buildDashboard(table, options(table));
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await makeDashboardWorkbook(dashboard, "week"));
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Summary", "By person", "By week", "By outcome", "Activity log"]);
    const person = workbook.getWorksheet("By person")!;
    expect(person.getRow(1).values).toContain("Value");
    expect(person.getRow(2).getCell(1).value).toBe("Kavya Shah");
    expect(workbook.getWorksheet("Activity log")!.rowCount).toBe(41);
    expect(workbook.getWorksheet("Summary")!.getCell("B4").value).toBe(40);
  });

  it("never changes the original file", async () => {
    const original = bytes("outreach-log.xlsx");
    const copy = new Uint8Array(original).slice();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(original);
    const table = tableFromRows(sheetDataFromWorksheet(workbook.worksheets[0]).rows, "Outreach");
    await makeDashboardWorkbook(buildDashboard(table, options(table)), "week");
    expect(new Uint8Array(original)).toEqual(copy);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { decodeCsv, parseCsv, sheetDataFromWorksheet } from "../excel-formatter/logic";
import { datasetTypes, detectDatasetType } from "./datasets";
import {
  NO_FILTERS,
  chartData,
  chartTitle,
  chooseGrain,
  compactNumber,
  datasetFromRows,
  filterRows,
  groupBy,
  histogram,
  makeReportWorkbook,
  profileDataset,
  recommendCharts,
  recommendKpis,
  timeSeries,
  toDay,
  toNumber,
  type Dataset,
} from "./logic";

function bytes(path: string): ArrayBuffer {
  const buffer = readFileSync(join(process.cwd(), path));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

function csv(path: string): Dataset {
  return datasetFromRows(parseCsv(decodeCsv(bytes(path)), { keepEmptyLines: true }), path);
}

async function xlsx(path: string): Promise<Dataset> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes(path));
  return datasetFromRows(sheetDataFromWorksheet(workbook.worksheets[0]).rows, workbook.worksheets[0].name);
}

const all = (data: Dataset) => Array.from({ length: data.rowCount }, (_v, index) => index);
const kinds = (data: Dataset) => Object.fromEntries(profileDataset(data).map((profile) => [profile.name, profile.kind]));

describe("instant dashboard: parsing values", () => {
  it("reads numbers with currency, commas, brackets and percent signs", () => {
    expect(toNumber("₹ 1,23,456")).toBe(123456);
    expect(toNumber("$2,500.50")).toBe(2500.5);
    expect(toNumber("(1,200)")).toBe(-1200);
    expect(toNumber("12.5%")).toBe(12.5);
    expect(toNumber("Rs. 450")).toBe(450);
    expect(toNumber("12 apples")).toBeNull();
  });

  it("reads dates in common formats, with times and month-year", () => {
    expect(toDay("2026-03-05")).toBe("2026-03-05");
    expect(toDay("05/03/2026")).toBe("2026-03-05");
    expect(toDay("05/03/2026", true)).toBe("2026-05-03");
    expect(toDay("5-Mar-2026")).toBe("2026-03-05");
    expect(toDay("2026-03-05 14:30")).toBe("2026-03-05");
    expect(toDay("March 2026")).toBe("2026-03-01");
    expect(toDay("soon")).toBeNull();
  });

  it("merges spelling variants of the same value", () => {
    const data = datasetFromRows([["Region", "Sales"], ["north", "1"], ["North", "2"], ["NORTH", "3"], ["North", "4"], ["South", "5"]], "x");
    expect(groupBy(data, all(data), 0, 1, "sum", 10)).toEqual([{ name: "North", value: 10 }, { name: "South", value: 5 }]);
    const tie = datasetFromRows([["Region"], ["north"], ["North"], ["south"]], "y");
    expect(tie.text[0]).toEqual(["North", "North", "south"]);
  });
});

describe("instant dashboard: column detection", () => {
  it("reads a sales order file", () => {
    const data = csv("fixtures/instant-dashboard/sales-orders.csv");
    expect(kinds(data)).toMatchObject({
      "Order ID": "id", "Order Date": "date", Region: "category", Channel: "category", Product: "category",
      Qty: "measure", "Unit Price": "measure", "Amount (₹)": "measure", "Payment Status": "category",
    });
    const amount = profileDataset(data).find((profile) => profile.name === "Amount (₹)")!;
    expect(amount.format.currency).toBe("₹");
  });

  it("reads an HR file under a title row", async () => {
    const data = await xlsx("fixtures/instant-dashboard/employees.xlsx");
    expect(data.headerRow).toBe(3);
    expect(kinds(data)).toMatchObject({
      "Emp ID": "id", "Employee Name": "label", Department: "category", "Date of Joining": "date",
      "Annual CTC (₹)": "measure", "Experience (years)": "measure", "Performance Rating": "category",
    });
  });

  it("reads a company list: rank ignored, growth is a percent not money", () => {
    const data = csv("fixtures/instant-dashboard/companies.csv");
    expect(kinds(data)).toMatchObject({ Rank: "id", Name: "label", Industry: "category", "Revenue (USD millions)": "measure", Employees: "measure" });
    const growth = profileDataset(data).find((profile) => profile.name === "Revenue growth")!;
    expect(growth.format).toMatchObject({ percent: true, currency: "" });
    expect(profileDataset(data).find((profile) => profile.name === "Revenue (USD millions)")!.format.currency).toBe("$");
  });

  it("lets the user override how a column is read", () => {
    const data = csv("fixtures/instant-dashboard/companies.csv");
    expect(profileDataset(data, { 0: "measure" })[0].kind).toBe("measure");
  });
});

describe("instant dashboard: dataset types", () => {
  it("recognises common business data", async () => {
    expect(detectDatasetType(csv("fixtures/instant-dashboard/sales-orders.csv").headers).type.id).toBe("sales");
    expect(detectDatasetType((await xlsx("fixtures/instant-dashboard/employees.xlsx")).headers).type.id).toBe("hr");
    expect(detectDatasetType(csv("fixtures/instant-dashboard/companies.csv").headers).type.id).toBe("companies");
    expect(detectDatasetType(["Caller", "Date", "Activity Type", "Outcome"]).type.id).toBe("activity");
    expect(detectDatasetType(["Ticket ID", "Priority", "Status", "Agent", "Resolution hours"]).type.id).toBe("support");
    expect(detectDatasetType(["Campaign", "Impressions", "Clicks", "Spend", "Conversions"]).type.id).toBe("marketing");
    expect(detectDatasetType(["Item", "Warehouse", "On hand", "Reorder level", "Supplier"]).type.id).toBe("inventory");
    expect(detectDatasetType(["Roll No", "Student", "Class", "Subject", "Marks"]).type.id).toBe("students");
    expect(detectDatasetType(["Colour", "Shape"]).type.id).toBe("generic");
    expect(datasetTypes.length).toBeGreaterThanOrEqual(15);
  });
});

describe("instant dashboard: recommendations", () => {
  it("builds a sales dashboard: money over time and by group, products share, price vs amount", () => {
    const data = csv("fixtures/instant-dashboard/sales-orders.csv");
    const profiles = profileDataset(data);
    const charts = recommendCharts(data, profiles, "sales", all(data));
    const titles = charts.map((chart) => chartTitle(chart, data.headers));
    expect(titles[0]).toBe("Total Amount (₹) over time");
    expect(titles).toContain("Total Amount (₹) by Product");
    expect(titles).toContain("Total Amount (₹) by Region");
    expect(charts.some((chart) => chart.kind === "donut")).toBe(true);
    expect(charts.length).toBeLessThanOrEqual(8);
    const kpis = recommendKpis(data, profiles, "sales", all(data));
    expect(kpis[0]).toMatchObject({ label: "Orders", value: 400 });
    expect(kpis.map((kpi) => kpi.label)).toContain("Customers");
  });

  it("builds a company-list dashboard: top companies, industries and a relationship", () => {
    const data = csv("fixtures/instant-dashboard/companies.csv");
    const profiles = profileDataset(data);
    const charts = recommendCharts(data, profiles, "companies", all(data));
    expect(charts.map((chart) => chart.kind)).toEqual(expect.arrayContaining(["bar", "donut", "ranking", "scatter"]));
    const ranking = chartData(data, profiles, charts.find((chart) => chart.kind === "ranking")!, all(data));
    expect(ranking.kind === "ranking" && ranking.points).toHaveLength(10);
    expect(recommendKpis(data, profiles, "companies", all(data)).map((kpi) => kpi.label)).not.toContain("Days covered");
  });

  it("treats an HR list as a snapshot: joiners per year, salary by department", async () => {
    const data = await xlsx("fixtures/instant-dashboard/employees.xlsx");
    const profiles = profileDataset(data);
    const charts = recommendCharts(data, profiles, "hr", all(data));
    expect(chartTitle(charts[0], data.headers)).toBe("Count over time");
    expect(charts.map((chart) => chartTitle(chart, data.headers))).toContain("Average Annual CTC (₹) by Department");
  });

  it("works on an activity log with no numbers at all", () => {
    const data = csv("fixtures/instant-dashboard/activity-calls.csv");
    const charts = recommendCharts(data, profileDataset(data), "activity", all(data));
    expect(charts.map((chart) => chartTitle(chart, data.headers))).toEqual(expect.arrayContaining(["Count over time", "Count by Caller", "Count by Outcome"]));
    expect(groupBy(data, all(data), 0, -1, "count", 10).map((point) => point.name)).toEqual(["Asha Rao", "Ravi Kumar", "Meera Iyer", "(blank)"]);
  });

  it("returns nothing for a table with nothing to chart", () => {
    const data = datasetFromRows([["Notes"], ["A long free text note that goes on and on for a very long time without stopping at all"], ["Another long free text note that is clearly not a category of anything here"]], "x");
    expect(recommendCharts(data, profileDataset(data), "generic", all(data))).toEqual([]);
  });
});

describe("instant dashboard: aggregation and filters", () => {
  const data = datasetFromRows([
    ["Date", "Region", "Amount"],
    ["2026-01-05", "North", "100"], ["2026-01-20", "South", "50"], ["2026-03-02", "North", "30"], ["2026-03-15", "East", ""], ["bad", "North", "5"],
  ], "x");

  it("groups, fills empty months and keeps blanks visible", () => {
    expect(timeSeries(data, all(data), 0, 2, "sum", "month").map((point) => [point.name, point.value])).toEqual([["Jan 2026", 150], ["Feb 2026", 0], ["Mar 2026", 30]]);
    expect(groupBy(data, all(data), 1, 2, "avg", 10)).toEqual([{ name: "South", value: 50 }, { name: "North", value: 45 }, { name: "East", value: 0 }]);
    const many = datasetFromRows([["Group"], ...Array.from({ length: 20 }, (_v, index) => [`G${index}`])], "y");
    expect(groupBy(many, all(many), 0, -1, "count", 6).at(-1)).toEqual({ name: "Other (15)", value: 15 });
  });

  it("filters by date range and value", () => {
    expect(filterRows(data, { ...NO_FILTERS, dateColumn: 0, from: "2026-01-10", to: "2026-03-10" })).toEqual([1, 2]);
    expect(filterRows(data, { ...NO_FILTERS, column: 1, value: "North" })).toEqual([0, 2, 4]);
  });

  it("picks a sensible time grain and readable numbers", () => {
    expect(chooseGrain("2026-01-01", "2026-01-30")).toBe("day");
    expect(chooseGrain("2026-01-01", "2026-05-30")).toBe("week");
    expect(chooseGrain("2024-01-01", "2026-05-30")).toBe("month");
    expect(compactNumber(1_234_567, { currency: "₹", percent: false, integer: true })).toBe("₹12.3 L");
    expect(compactNumber(25_000_000, { currency: "₹", percent: false, integer: true })).toBe("₹2.5 Cr");
    expect(compactNumber(2_500_000, { currency: "$", percent: false, integer: true })).toBe("$2.5M");
    expect(compactNumber(12.5, { currency: "", percent: true, integer: false })).toBe("12.5%");
    expect(histogram(data, all(data), 2).length).toBeGreaterThan(1);
  });

  it("handles 50,000 rows quickly", () => {
    const rows = Array.from({ length: 50_000 }, (_v, i) => [`2026-0${1 + (i % 9)}-1${i % 9}`, `Region ${i % 7}`, `Product ${i % 30}`, String(100 + (i % 500)), String(i % 13)]);
    const started = Date.now();
    const data = datasetFromRows([["Order date", "Region", "Product", "Amount", "Qty"], ...rows], "Big");
    const profiles = profileDataset(data);
    const charts = recommendCharts(data, profiles, detectDatasetType(data.headers).type.id, all(data));
    charts.forEach((chart) => chartData(data, profiles, chart, all(data)));
    expect(charts.length).toBeGreaterThan(3);
    expect(Date.now() - started).toBeLessThan(8000);
  });
});

describe("instant dashboard: Excel report", () => {
  it("writes a summary, one sheet per chart and a column guide", async () => {
    const data = csv("fixtures/instant-dashboard/companies.csv");
    const profiles = profileDataset(data);
    const rows = all(data);
    const charts = recommendCharts(data, profiles, "companies", rows);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await makeReportWorkbook(data, profiles, "companies", recommendKpis(data, profiles, "companies", rows), charts, rows));
    expect(workbook.worksheets[0].name).toBe("Summary");
    expect(workbook.worksheets.at(-1)!.name).toBe("Columns");
    expect(workbook.worksheets).toHaveLength(charts.length + 2);
    expect(workbook.worksheets.every((sheet) => sheet.name.length <= 31)).toBe(true);
  });
});

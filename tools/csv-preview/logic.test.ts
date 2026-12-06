import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { analyzeCsv, createXlsx } from "./logic";

const fixture = readFileSync(
  join(process.cwd(), "fixtures", "csv-preview", "sample.csv"),
  "utf8",
);

describe("analyzeCsv", () => {
  it("reads fixture headers, counts rows, and preserves quoted values", () => {
    const result = analyzeCsv(fixture);

    expect(result.headers).toEqual(["Full name", "Work email", "Department"]);
    expect(result.rowCount).toBe(3);
    expect(result.rows[1]).toEqual(["Sam Rivera", "sam@example.com", "Research, Design"]);
  });

  it("reports rows whose shape does not match the header", () => {
    expect(() => analyzeCsv("Name,Team\nJamie,Support,Extra")).toThrow(
      "Some rows have a different number of columns.",
    );
  });

  it("creates a workbook that preserves the fixture headers and rows", async () => {
    const bytes = await createXlsx(analyzeCsv(fixture));
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);
    const sheet = workbook.getWorksheet("CSV data");

    expect(sheet?.getRow(1).values).toEqual([, "Full name", "Work email", "Department"]);
    expect(sheet?.getRow(3).getCell(3).value).toBe("Research, Design");
  });
});

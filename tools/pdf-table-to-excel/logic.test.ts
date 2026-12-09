import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ExcelJS from "exceljs";
import * as pdfjsLib from "pdfjs-dist";
import { describe, expect, it } from "vitest";
import { ConversionError, createPdfSheets, MAX_ROWS, rowsFromTextItems } from "./logic";
import { processFile, readPdfPages } from "./process";
import {
  createBlankPdf,
  createMultiplePagePdf,
  createUnevenRowsPdf,
  createWideColumnsPdf,
} from "../../fixtures/pdf-table-to-excel/pdf-fixtures";

pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(
  resolve("node_modules/pdfjs-dist/build/pdf.worker.mjs"),
).href;

function arrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

describe("PDF text table grouping", () => {
  it("groups text by line and separates columns by horizontal gaps", () => {
    const rows = rowsFromTextItems([
      { text: "Second", x: 220, y: 700, width: 35, height: 12 },
      { text: "First", x: 40, y: 700, width: 28, height: 12 },
      { text: "Lower", x: 40, y: 670, width: 35, height: 12 },
      { text: "Value", x: 220, y: 670, width: 34, height: 12 },
    ]);

    expect(rows).toEqual([["First", "Second"], ["Lower", "Value"]]);
  });

  it("pads uneven rows and preserves PDF page order in combined and per-page exports", async () => {
    const pages = await readPdfPages(await createMultiplePagePdf());
    const combined = createPdfSheets(pages, "combined");
    const separate = createPdfSheets(pages, "pages");

    expect(combined[0]).toMatchObject({
      name: "PDF tables",
      headers: ["Page", "Column 1", "Column 2", "Column 3"],
      rows: [
        [1, "Item", "Quantity", "Status"],
        [1, "Paper clips", "24", "Ready"],
        [2, "Notebook", "8", "On hold"],
      ],
    });
    expect(separate.map((sheet) => sheet.name)).toEqual(["Page 1", "Page 2"]);
    expect(separate[1]?.rows).toEqual([["Notebook", "8", "On hold"]]);

    const unevenPages = await readPdfPages(await createUnevenRowsPdf());
    expect(createPdfSheets(unevenPages, "combined")[0]?.rows[1]).toEqual([
      1, "Desk labels", "120", "",
    ]);
    const widePages = await readPdfPages(await createWideColumnsPdf());
    expect(createPdfSheets(widePages, "combined")[0]?.rows[1]).toEqual([
      1, "A-100", "Box, small", "1,250.50",
    ]);
  });

  it("enforces the PDF extraction row limit", () => {
    const rows = Array.from({ length: MAX_ROWS + 1 }, () => ["Item", "Value"]);
    expect(() => createPdfSheets([{ pageNumber: 1, rows }], "combined"))
      .toThrow("more than 50,000");
  });

  it("gives a plain-language message for blank or invalid PDFs", async () => {
    await expect(processFile({
      type: "convert",
      fileName: "blank.pdf",
      fileBuffer: await createBlankPdf(),
      mode: "combined",
    })).rejects.toThrow("No table-like text was found");
    await expect(readPdfPages(new Uint8Array([1, 2, 3]).buffer)).rejects.toThrow(
      "We couldn't read this PDF",
    );
    expect(() => createPdfSheets([{ pageNumber: 1, rows: [["only one column"]] }], "combined"))
      .toThrow(ConversionError);
  });
});

describe("PDF Table to Excel file conversion", () => {
  it("creates a styled XLSX with page labels, headers, preview, and a safe filename", async () => {
    const result = await processFile({
      type: "convert",
      fileName: "monthly:report.pdf",
      fileBuffer: await createMultiplePagePdf(),
      mode: "combined",
    });
    const output = new ExcelJS.Workbook();
    await output.xlsx.load(result.workbook);
    const worksheet = output.getWorksheet("PDF tables");

    expect(result.fileName).toBe("monthly-report-tables.xlsx");
    expect(result.inputType).toBe("PDF");
    expect(result.pagesRead).toBe(2);
    expect(result.rowsFound).toBe(3);
    expect(result.headers).toEqual(["Page", "Column 1", "Column 2", "Column 3"]);
    expect(result.previewRows[2]).toEqual(["2", "Notebook", "8", "On hold"]);
    expect(worksheet?.getRow(1).values).toEqual([, "Page", "Column 1", "Column 2", "Column 3"]);
    expect(worksheet?.getRow(4).values).toEqual([, 2, "Notebook", "8", "On hold"]);
    expect(worksheet?.getRow(1).getCell(1).fill).toMatchObject({
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF2563EB" },
    });
  });

  it("supports generated sample PDF, CSV, and the first non-empty XLSX sheet", async () => {
    const sample = await processFile({ type: "sample", mode: "combined" });
    expect(sample.previewRows[0]).toEqual(["1", "Item", "Quantity", "Status"]);
    expect(sample.fileName).toBe("sample-inventory-tables.xlsx");

    const csvBytes = new TextEncoder().encode("Item,Count\nWidget,4\n");
    const csv = await processFile({
      type: "convert",
      fileName: "inventory.csv",
      fileBuffer: arrayBuffer(csvBytes),
      mode: "combined",
    });
    expect(csv).toMatchObject({
      inputType: "CSV",
      firstSheetName: "Data",
      headers: ["Item", "Count"],
      previewRows: [["Widget", "4"]],
    });

    const source = new ExcelJS.Workbook();
    source.addWorksheet("Blank");
    const data = source.addWorksheet("Inventory");
    data.addRow(["Item", "Count"]);
    data.addRow(["Widget", 4]);
    const xlsxBytes = await source.xlsx.writeBuffer();
    const xlsx = await processFile({
      type: "convert",
      fileName: "inventory.xlsx",
      fileBuffer: arrayBuffer(new Uint8Array(xlsxBytes)),
      mode: "pages",
    });
    expect(xlsx).toMatchObject({
      inputType: "XLSX",
      firstSheetName: "Data",
      headers: ["Item", "Count"],
      previewRows: [["Widget", "4"]],
    });
  });

  it("rejects spreadsheet data above the 50,000-row cap", async () => {
    const csv = ["Item", ...Array.from({ length: 50_001 }, (_value, index) => `Entry ${index}`)].join("\n");
    await expect(processFile({
      type: "convert",
      fileName: "large.csv",
      fileBuffer: arrayBuffer(new TextEncoder().encode(csv)),
      mode: "combined",
    })).rejects.toThrow("more than 50,000");
  });
});

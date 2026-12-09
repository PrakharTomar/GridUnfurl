import ExcelJS from "exceljs";
import {
  displayCell,
  findHeaderRow,
  normalizeHeaders,
  type CellValue,
} from "../excel-formatter/logic";

export const MAX_ROWS = 50_000;

export type ExportMode = "combined" | "pages";

export type PdfTextItem = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PdfPageRows = {
  pageNumber: number;
  rows: string[][];
};

export type ExportSheet = {
  name: string;
  headers: string[];
  rows: CellValue[][];
};

export class ConversionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConversionError";
  }
}

export function rowsFromTextItems(items: readonly PdfTextItem[]): string[][] {
  const usableItems = items
    .filter((item) =>
      item.text.trim() !== "" &&
      Number.isFinite(item.x) &&
      Number.isFinite(item.y) &&
      Number.isFinite(item.width) &&
      Number.isFinite(item.height),
    )
    .map((item) => ({ ...item, text: item.text.trim() }))
    .sort((left, right) => right.y - left.y || left.x - right.x);
  if (usableItems.length === 0) return [];

  const medianHeight = median(usableItems.map((item) => Math.max(item.height, 1)));
  const lineTolerance = Math.max(1.5, Math.min(4, medianHeight * 0.35));
  const columnGapThreshold = Math.max(12, Math.min(48, medianHeight * 1.8));
  const lines: Array<{ baseline: number; count: number; items: PdfTextItem[] }> = [];

  for (const item of usableItems) {
    const line = lines[lines.length - 1];
    if (!line || Math.abs(line.baseline - item.y) > lineTolerance) {
      lines.push({ baseline: item.y, count: 1, items: [item] });
      continue;
    }
    line.items.push(item);
    line.baseline = (line.baseline * line.count + item.y) / (line.count + 1);
    line.count += 1;
  }

  return lines.map(({ items: lineItems }) => {
    const cells: string[] = [];
    let current = "";
    let rightEdge = Number.NEGATIVE_INFINITY;
    for (const item of lineItems) {
      if (current && item.x - rightEdge > columnGapThreshold) {
        cells.push(current.trim());
        current = "";
      }
      if (current && !/\s$/u.test(current)) current += " ";
      current += item.text;
      rightEdge = Math.max(rightEdge, item.x + Math.max(item.width, 0));
    }
    if (current) cells.push(current.trim());
    return cells;
  }).filter((row) => row.some((cell) => cell !== ""));
}

export function createPdfSheets(pages: readonly PdfPageRows[], mode: ExportMode): ExportSheet[] {
  const nonEmptyPages = pages.map((page) => ({
    ...page,
    rows: page.rows.filter((row) => row.some((cell) => cell.trim() !== "")),
  }));
  const totalRows = nonEmptyPages.reduce((count, page) => count + page.rows.length, 0);
  if (totalRows > MAX_ROWS) {
    throw new ConversionError(`This PDF contains more than 50,000 extracted rows. Try a smaller PDF.`);
  }
  if (totalRows === 0 || !nonEmptyPages.some((page) => page.rows.some((row) => row.length > 1))) {
    throw new ConversionError(
      "No table-like text was found. The PDF may be scanned or may not have clear column spacing.",
    );
  }

  const maxColumnCount = nonEmptyPages.reduce(
    (max, page) => Math.max(max, ...page.rows.map((row) => row.length), 0),
    0,
  );
  if (mode === "combined") {
    const headers = ["Page", ...columnHeaders(maxColumnCount)];
    const rows = nonEmptyPages.flatMap((page) =>
      page.rows.map((row) => [
        page.pageNumber,
        ...Array.from({ length: maxColumnCount }, (_value, index) => row[index] ?? ""),
      ]),
    );
    return [{ name: "PDF tables", headers, rows }];
  }

  return nonEmptyPages.map((page) => {
    const columnCount = Math.max(1, ...page.rows.map((row) => row.length));
    return {
      name: `Page ${page.pageNumber}`,
      headers: columnHeaders(columnCount),
      rows: page.rows.map((row) =>
        Array.from({ length: columnCount }, (_value, index) => row[index] ?? ""),
      ),
    };
  });
}

export function createDataSheet(rows: CellValue[][]): ExportSheet {
  if (rows.length === 0 || rows.every((row) => row.every((cell) => displayCell(cell).trim() === ""))) {
    throw new ConversionError("This file is empty. Choose a file with a table and try again.");
  }
  const headerRow = findHeaderRow(rows);
  const rawHeaders = rows[headerRow - 1] ?? [];
  const sourceRows = rows.slice(headerRow)
    .filter((row) => row.some((cell) => displayCell(cell).trim() !== ""));
  if (sourceRows.length > MAX_ROWS) {
    throw new ConversionError(`This file has more than 50,000 data rows. Try a smaller file.`);
  }

  const columnCount = sourceRows.reduce((count, row) => Math.max(count, row.length), rawHeaders.length);
  const headers = normalizeHeaders(
    Array.from({ length: columnCount }, (_value, index) => rawHeaders[index] ?? null),
  );
  const data = sourceRows.map((row) =>
    Array.from({ length: columnCount }, (_value, index) => row[index] ?? null),
  );
  return { name: "Data", headers, rows: data };
}

export async function makeWorkbook(sheets: readonly ExportSheet[]): Promise<ArrayBuffer> {
  if (sheets.length === 0) throw new ConversionError("No worksheets were created from this file.");
  const workbook = new ExcelJS.Workbook();
  for (const sheet of sheets) {
    const worksheet = workbook.addWorksheet(sheet.name.slice(0, 31));
    worksheet.views = [{ state: "frozen", ySplit: 1 }];
    worksheet.addRow(sheet.headers);
    styleHeader(worksheet.getRow(1));
    worksheet.addRows(sheet.rows);
    sheet.headers.forEach((header, columnIndex) => {
      const widest = sheet.rows.slice(0, 1_000).reduce((max, row) => {
        return Math.max(max, displayCell(row[columnIndex] ?? null).length);
      }, header.length);
      worksheet.getColumn(columnIndex + 1).width = Math.min(60, Math.max(10, widest + 2));
    });
    if (sheet.headers.length > 0) {
      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: sheet.rows.length + 1, column: sheet.headers.length },
      };
    }
  }

  let bytes: unknown;
  try {
    bytes = await workbook.xlsx.writeBuffer({ zip: { compression: "STORE" } });
  } catch {
    throw new ConversionError("We couldn't prepare the Excel workbook. Please try a smaller file.");
  }
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) {
    const outputBytes = new Uint8Array(bytes.byteLength);
    outputBytes.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    return outputBytes.buffer;
  }
  throw new ConversionError("We couldn't prepare the Excel workbook.");
}

function columnHeaders(count: number): string[] {
  return Array.from({ length: count }, (_value, index) => `Column ${index + 1}`);
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 10;
}

function styleHeader(row: ExcelJS.Row): void {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    cell.alignment = { vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: "FFBFDBFE" } } };
  });
}

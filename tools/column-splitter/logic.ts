import ExcelJS from "exceljs";
import {
  displayCell,
  findHeaderRow,
  normalizeHeaders,
  type CellValue,
} from "../excel-formatter/logic";

export const MAX_ROWS = 50_000;

export type SplitType = "name" | "email" | "custom";
export type SplitMode = "insert" | "replace";

export type ColumnSplitOptions = {
  splitType: SplitType;
  mode: SplitMode;
  selectedColumn: number;
  separator: string;
};

export type ColumnSplitTable = {
  sheetName: string;
  headerRow: number;
  headers: string[];
  rows: CellValue[][];
  nonEmptyRowCount: number;
};

export type ColumnSplitResult = {
  headers: string[];
  rows: CellValue[][];
  previewRows: string[][];
  rowCount: number;
  newColumnNames: [string, string];
};

export type SplitProgress = (progress: number) => void;

export function tableFromRows(rows: CellValue[][], sheetName: string): ColumnSplitTable {
  if (rows.length === 0 || rows.every((row) => row.every((cell) => displayCell(cell).trim() === ""))) {
    throw new Error("This file is empty. Choose a spreadsheet with a header row and some data.");
  }

  const headerRow = findHeaderRow(rows);
  const rawHeaders = rows[headerRow - 1] ?? [];
  const dataRows = rows.slice(headerRow)
    .filter((row) => row.some((cell) => displayCell(cell).trim() !== ""));
  if (dataRows.length > MAX_ROWS) {
    throw new Error(`This file has ${dataRows.length.toLocaleString()} data rows. The limit is 50,000.`);
  }
  const columnCount = dataRows.reduce((count, row) => Math.max(count, row.length), rawHeaders.length);
  const headers = normalizeHeaders(
    Array.from({ length: columnCount }, (_value, index) => rawHeaders[index] ?? null),
  );
  if (headers.length === 0) {
    throw new Error("We couldn't find column headers in this file. Check the first row and try again.");
  }

  const normalizedRows = dataRows.map((row) =>
    Array.from({ length: columnCount }, (_value, index) => row[index] ?? null),
  );

  return { sheetName, headerRow, headers, rows: normalizedRows, nonEmptyRowCount: dataRows.length };
}

export function guessColumn(headers: readonly string[], splitType: SplitType): number {
  const matcher = splitType === "email"
    ? /\b(?:e-?mail|mail)\b/i
    : splitType === "name"
      ? /\b(?:full\s+)?name\b/i
      : undefined;
  return Math.max(0, matcher ? headers.findIndex((header) => matcher.test(header)) : 0);
}

export function splitColumn(
  table: ColumnSplitTable,
  options: ColumnSplitOptions,
  onProgress?: SplitProgress,
): ColumnSplitResult {
  if (options.selectedColumn < 0 || options.selectedColumn >= table.headers.length) {
    throw new Error("Choose a column to split.");
  }
  if (options.splitType === "custom" && options.separator.length === 0) {
    throw new Error("Enter a custom separator before splitting this column.");
  }

  const originalHeader = table.headers[options.selectedColumn] ?? "Column";
  const baseNames: [string, string] = options.splitType === "name"
    ? ["First name", "Last name"]
    : options.splitType === "email"
      ? ["User", "Domain"]
      : [`${originalHeader} 1`, `${originalHeader} 2`];
  const reservedHeaders = table.headers.filter((_header, index) =>
    options.mode !== "replace" || index !== options.selectedColumn,
  );
  const firstName = uniqueHeader(baseNames[0], reservedHeaders);
  const secondName = uniqueHeader(baseNames[1], [...reservedHeaders, firstName]);
  const newColumnNames: [string, string] = [firstName, secondName];

  const resultRows = table.rows.map((row, rowIndex) => {
    if (rowIndex % 500 === 0) onProgress?.(rowIndex / Math.max(table.rows.length, 1));
    const [first, second] = splitValue(row[options.selectedColumn] ?? null, options);
    if (options.mode === "replace") {
      return [...row.slice(0, options.selectedColumn), first, second, ...row.slice(options.selectedColumn + 1)];
    }
    return [...row.slice(0, options.selectedColumn + 1), first, second, ...row.slice(options.selectedColumn + 1)];
  });

  const headers = options.mode === "replace"
    ? [...table.headers.slice(0, options.selectedColumn), ...newColumnNames, ...table.headers.slice(options.selectedColumn + 1)]
    : [...table.headers.slice(0, options.selectedColumn + 1), ...newColumnNames, ...table.headers.slice(options.selectedColumn + 1)];
  const previewRows = resultRows
    .filter((row) => row.some((cell) => displayCell(cell).trim() !== ""))
    .slice(0, 50)
    .map((row) => row.map(displayCell));

  onProgress?.(1);
  return {
    headers,
    rows: resultRows,
    previewRows,
    rowCount: table.nonEmptyRowCount,
    newColumnNames,
  };
}

function splitValue(value: CellValue, options: ColumnSplitOptions): [string, string] {
  const text = displayCell(value);
  if (options.splitType === "custom") {
    if (text === "") return ["", ""];
    const separatorIndex = text.indexOf(options.separator);
    if (separatorIndex < 0) return [text, ""];
    return [text.slice(0, separatorIndex), text.slice(separatorIndex + options.separator.length)];
  }
  if (!text.trim()) return ["", ""];

  if (options.splitType === "name") {
    const tokens = text.trim().split(/\s+/u);
    return [tokens[0] ?? "", tokens.slice(1).join(" ")];
  }

  if (options.splitType === "email") {
    const trimmed = text.trim();
    const separatorIndex = trimmed.indexOf("@");
    if (separatorIndex < 0) return [trimmed, ""];
    return [trimmed.slice(0, separatorIndex).trim(), trimmed.slice(separatorIndex + 1).trim()];
  }

  return ["", ""];
}

function uniqueHeader(base: string, existingHeaders: readonly string[]): string {
  const existing = new Set(existingHeaders.map((header) => header.toLocaleLowerCase("en")));
  if (!existing.has(base.toLocaleLowerCase("en"))) return base;
  let suffix = 2;
  while (existing.has(`${base} (${suffix})`.toLocaleLowerCase("en"))) suffix += 1;
  return `${base} (${suffix})`;
}

export async function makeColumnSplitWorkbook(result: ColumnSplitResult): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Split");
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  worksheet.addRow(result.headers);
  const header = worksheet.getRow(1);
  header.height = 24;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    cell.alignment = { vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: "FFBFDBFE" } } };
  });
  worksheet.addRows(result.rows);
  result.headers.forEach((name, columnIndex) => {
    const widest = result.rows.slice(0, 1_000).reduce((max, row) => {
      return Math.max(max, displayCell(row[columnIndex] ?? null).length);
    }, name.length);
    worksheet.getColumn(columnIndex + 1).width = Math.min(60, Math.max(10, widest + 2));
  });
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: result.rows.length + 1, column: result.headers.length },
  };

  let bytes: unknown;
  try {
    bytes = await workbook.xlsx.writeBuffer({ zip: { compression: "STORE" } });
  } catch {
    throw new Error("We couldn't prepare the split workbook. Please try again with a smaller file.");
  }
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) {
    const outputBytes = new Uint8Array(bytes.byteLength);
    outputBytes.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    return outputBytes.buffer;
  }
  throw new Error("We couldn't prepare the split workbook.");
}

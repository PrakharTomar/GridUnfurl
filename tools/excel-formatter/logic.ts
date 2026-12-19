import ExcelJS from "exceljs";
import Papa from "papaparse";

export const MAX_ROWS = 50_000;

export type ColumnType = "Text" | "Number" | "Currency" | "Percent" | "Date" | "ID/Phone";
export type HeaderStyle = "Clean blue" | "Grey" | "Minimal";
export type BorderStyle = "All cells" | "Header only" | "None";
export type FreezeStyle = "Header row" | "Header row + first column" | "None";
export type DateStyle = "DD-MMM-YYYY" | "YYYY-MM-DD" | "DD/MM/YYYY";
export type CellValue =
  | string
  | number
  | boolean
  | Date
  | { formula: string; result?: string | number | boolean | Date | null; [key: string]: unknown }
  | null;

export type SheetData = {
  name: string;
  rows: CellValue[][];
  mergedRanges: string[];
};

export type ColumnInfo = {
  index: number;
  name: string;
  type: ColumnType;
  protected: boolean;
};

export type FormatterOptions = {
  headerStyle: HeaderStyle;
  borders: BorderStyle;
  freeze: FreezeStyle;
  autoFilter: boolean;
  numberGrouping: "Indian" | "International";
  decimals: number;
  dateStyle: DateStyle;
  bandedRows: boolean;
  monthFirst: boolean;
};

export type FormatterRequest = {
  headerRow: number;
  columnTypes: ColumnType[];
  options: FormatterOptions;
};

export type SheetSummary = {
  rowCount: number;
  columnCount: number;
  hasMergedCells: boolean;
  headerRow: number;
  headers: string[];
  columns: ColumnInfo[];
  previewRows: CellValue[][];
  summary: string;
};

export const DEFAULT_OPTIONS: FormatterOptions = {
  headerStyle: "Clean blue",
  borders: "All cells",
  freeze: "Header row",
  autoFilter: true,
  numberGrouping: "Indian",
  decimals: 2,
  dateStyle: "DD-MMM-YYYY",
  bandedRows: false,
  monthFirst: false,
};

/**
 * Footnote marks copied from web pages: [1], [12], [b], [iv], [note 3], [citation needed].
 * Lowercase letters only, so real codes like "[A]" are left alone.
 */
const FOOTNOTE_MARKS = /\s?\[(?:\d{1,3}|[a-z]{1,2}|[ivx]{1,4}|[Nn]ote \d{1,3}|[Nn][Bb] \d{1,3}|citation needed|clarification needed|when\?|who\?)\]/g;
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

/** Remove footnote marks, invisible characters and non-breaking spaces from a cell. */
export function tidyText(value: string): string {
  const cleaned = value.replace(INVISIBLE, "").replace(/[\u00A0\u202F]/g, " ").replace(FOOTNOTE_MARKS, "");
  return cleaned === value ? value : cleaned.trim();
}

/** Header text on one line: line breaks and repeated spaces become single spaces. */
export function cleanHeaderText(value: string): string {
  return tidyText(value).replace(/\s+/g, " ").trim();
}

function tidyCell(value: CellValue): CellValue {
  return typeof value === "string" ? tidyText(value) : value;
}

const TOTAL_LABEL = /^(?:grand\s+|sub\s*-?\s*)?totals?\b|^(?:sum|overall)$/i;

/**
 * Drop "Total" / "Grand total" rows at the bottom of a table so they aren't
 * counted twice. Only trailing rows are removed; a total in the middle stays.
 */
export function dropTrailingTotalRows<T>(rows: T[][], text: (value: T) => string = (value) => String(value ?? "")): { rows: T[][]; dropped: number } {
  let end = rows.length;
  while (end > 0) {
    const firstText = rows[end - 1]?.map(text).find((cell) => cell.trim() !== "");
    if (firstText === undefined) { end -= 1; continue; }
    if (!TOTAL_LABEL.test(firstText.trim())) break;
    end -= 1;
  }
  const kept = rows.slice(0, end);
  return { rows: kept, dropped: rows.filter((row) => row.some((cell) => text(cell).trim() !== "")).length - kept.filter((row) => row.some((cell) => text(cell).trim() !== "")).length };
}

/** Index of the sheet holding the most data (not just the first non-empty one). */
export function largestSheetIndex(sheets: { rows: CellValue[][] }[]): number {
  let best = 0;
  let bestCount = -1;
  sheets.forEach((sheet, index) => {
    let count = 0;
    for (const row of sheet.rows) for (const value of row) if (displayCell(value).trim() !== "") count += 1;
    if (count > bestCount) { best = index; bestCount = count; }
  });
  return best;
}

/** The worksheet with the most filled cells. */
export function pickWorksheet(workbook: ExcelJS.Workbook): ExcelJS.Worksheet | undefined {
  let best: ExcelJS.Worksheet | undefined;
  let bestCount = 0;
  for (const sheet of workbook.worksheets) {
    let count = 0;
    sheet.eachRow((row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (cell.value !== null && cell.value !== undefined && String(cell.text ?? "").trim() !== "") count += 1;
      });
    });
    if (count > bestCount) { best = sheet; bestCount = count; }
  }
  return best ?? workbook.worksheets[0];
}

export function decodeCsv(bytes: ArrayBuffer): string {
  const data = new Uint8Array(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    try {
      return new TextDecoder("windows-1252").decode(data);
    } catch {
      throw new Error("We couldn't read this CSV. Save it as UTF-8 or Windows-1252 and try again.");
    }
  }
}

export function parseCsv(text: string, options: { keepEmptyLines?: boolean } = {}): CellValue[][] {
  if (text.trim().length === 0) {
    throw new Error("This file is empty. Choose a CSV with some rows and try again.");
  }
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), {
    delimiter: "",
    skipEmptyLines: options.keepEmptyLines ? false : "greedy",
    dynamicTyping: false,
  });
  if (parsed.errors.some((error) => error.code !== "UndetectableDelimiter")) {
    throw new Error("We couldn't read this CSV. Check the file format and try again.");
  }
  const rows = parsed.data.map((row) => row.map((value) => tidyText(value)));
  if (options.keepEmptyLines && /(?:\r\n|\r|\n)$/.test(text) && rows.at(-1)?.every((cell) => cell.trim() === "")) {
    rows.pop();
  }
  if (rows.length === 0 || rows.every((row) => row.every((cell) => cell === ""))) {
    throw new Error("This file is empty. Choose a CSV with some rows and try again.");
  }
  return rows;
}

function isFormula(value: CellValue): value is Extract<CellValue, { formula: string }> {
  return value !== null && typeof value === "object" && !(value instanceof Date) && "formula" in value;
}

export function displayCell(value: CellValue): string {
  if (value === null || value === undefined) return "";
  if (isFormula(value)) {
    const result = value.result;
    return result === null || result === undefined ? `=${value.formula}` : String(result);
  }
  if (value instanceof Date) return value.toLocaleDateString("en-GB");
  return String(value);
}

export function findHeaderRow(rows: CellValue[][]): number {
  if (rows.length === 0) return 1;
  let bestRow = 1;
  let bestTextCount = 0;
  let bestFilledCount = 0;
  for (let index = 0; index < Math.min(rows.length, 100); index += 1) {
    const row = rows[index] ?? [];
    const filled = row.filter((value) => displayCell(value).trim() !== "");
    const textCount = filled.filter((value) => typeof value === "string" && !isFormula(value)).length;
    if (textCount === 0 || textCount / Math.max(filled.length, 1) < 0.5) continue;
    if (textCount < bestTextCount || (textCount === bestTextCount && filled.length <= bestFilledCount)) continue;
    bestRow = index + 1;
    bestTextCount = textCount;
    bestFilledCount = filled.length;
  }
  return bestRow;
}

export function normalizeHeaders(row: CellValue[]): string[] {
  const counts = new Map<string, number>();
  return row.map((value, index) => {
    const raw = cleanHeaderText(displayCell(value));
    const name = raw || `Column ${columnLabel(index + 1)}`;
    const count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    return count > 1 ? `${name} (${count})` : name;
  });
}

function columnLabel(column: number): string {
  let number = column;
  let label = "";
  while (number > 0) {
    const remainder = (number - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    number = Math.floor((number - 1) / 26);
  }
  return label;
}

export function parseNumber(value: CellValue): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().replace(/[₹$,\s]/g, "");
  if (!normalized || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) return undefined;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : undefined;
}

export function parseDate(value: CellValue, monthFirst = false): Date | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 2_958_465) {
    return new Date(Date.UTC(1899, 11, 30) + value * 86_400_000);
  }
  if (typeof value !== "string") return undefined;
  const input = value.trim();
  if (!input) return undefined;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input);
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dayMonth = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(input);
  if (dayMonth) {
    let first = Number(dayMonth[1]);
    let second = Number(dayMonth[2]);
    const year = normalizeYear(Number(dayMonth[3]));
    if (monthFirst) [first, second] = [second, first];
    return validDate(year, second, first);
  }

  const named = /^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})$/.exec(input);
  if (named) {
    const month = new Date(`${named[2]} 1, 2000`).getMonth() + 1;
    return validDate(normalizeYear(Number(named[3])), month, Number(named[1]));
  }
  return undefined;
}

function normalizeYear(year: number): number {
  return year < 100 ? (year >= 50 ? 1900 + year : 2000 + year) : year;
}

function validDate(year: number, month: number, day: number): Date | undefined {
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date
    : undefined;
}

export function isProtectedText(values: CellValue[]): boolean {
  return values.some(isProtectedCell);
}

function isProtectedCell(value: CellValue): boolean {
  const text = displayCell(value).trim();
  const digits = text.replace(/\D/g, "");
  return (
    (typeof value === "string" && (/^0\d+$/.test(text) || (/^0[\d\s().-]+$/.test(text) && digits.length >= 7))) ||
    text.startsWith("+") ||
    (digits.length > 15 && /^\+?[\d\s().-]+$/.test(text))
  );
}

function isProtectedColumn(rows: CellValue[][], start: number, column: number): boolean {
  for (let rowIndex = start; rowIndex < rows.length; rowIndex += 1) {
    if (isProtectedCell(rows[rowIndex]?.[column] ?? null)) return true;
  }
  return false;
}

export function guessColumnType(values: CellValue[]): { type: ColumnType; protected: boolean } {
  const nonEmpty = values.filter((value) => displayCell(value).trim() !== "");
  if (isProtectedText(nonEmpty)) return { type: "ID/Phone", protected: true };
  if (nonEmpty.length === 0) return { type: "Text", protected: false };

  const texts = nonEmpty.map(displayCell);
  if (texts.every((value) => /%$/.test(value.trim())) && texts.every((value) => parseNumber(value.replace(/%$/, "")) !== undefined)) {
    return { type: "Percent", protected: false };
  }
  if (texts.every((value) => /[₹$]/.test(value)) && texts.every((value) => parseNumber(value) !== undefined)) {
    return { type: "Currency", protected: false };
  }
  if (nonEmpty.every((value) => parseDate(value) !== undefined)) {
    return { type: "Date", protected: false };
  }
  if (nonEmpty.every((value) => parseNumber(value) !== undefined)) {
    return { type: "Number", protected: false };
  }
  return { type: "Text", protected: false };
}

function headerInfo(sheet: SheetData, requestedHeaderRow?: number, inferTypes = true) {
  const row = Math.min(Math.max(requestedHeaderRow ?? findHeaderRow(sheet.rows), 1), Math.max(sheet.rows.length, 1));
  const rawHeaders = sheet.rows[row - 1] ?? [];
  const columnCount = Math.max(rawHeaders.length, ...sheet.rows.slice(row).map((cells) => cells.length), 0);
  const filledHeaders = Array.from({ length: columnCount }, (_, index) => rawHeaders[index] ?? null);
  const headers = normalizeHeaders(filledHeaders);
  const columns = headers.map((name, index) => {
    if (!inferTypes) {
      return {
        index,
        name,
        type: "Text" as const,
        protected: isProtectedColumn(sheet.rows, row, index),
      };
    }
    const values = sheet.rows.slice(row).map((cells) => cells[index] ?? null);
    return { index, name, ...guessColumnType(values) };
  });
  const counts = new Map<ColumnType, number>();
  for (const column of columns) counts.set(column.type, (counts.get(column.type) ?? 0) + 1);
  const summaryTypes: Array<[ColumnType, string]> = [
    ["Number", "number"],
    ["Currency", "currency"],
    ["Percent", "percent"],
    ["Date", "date"],
    ["Text", "text"],
    ["ID/Phone", "ID/Phone"],
  ];
  const summary = summaryTypes
    .filter(([type]) => (counts.get(type) ?? 0) > 0)
    .map(([type, label]) => `${counts.get(type)} ${label}`)
    .join(", ");
  return { row, headers, columns, summary, columnCount };
}

export function summarizeSheet(sheet: SheetData, headerRow?: number): SheetSummary {
  const info = headerInfo(sheet, headerRow);
  const rowCount = Math.max(0, sheet.rows.length - info.row);
  return {
    rowCount,
    columnCount: info.columnCount,
    hasMergedCells: sheet.mergedRanges.length > 0,
    headerRow: info.row,
    headers: info.headers,
    columns: info.columns,
    previewRows: sheet.rows.slice(info.row, info.row + 50).map((row) =>
      Array.from({ length: info.columnCount }, (_, index) => row[index] ?? null),
    ),
    summary: `${rowCount.toLocaleString()} ${rowCount === 1 ? "row" : "rows"} · ${info.columnCount} ${
      info.columnCount === 1 ? "column" : "columns"
    }${info.columnCount > 0 ? `: ${info.summary || "0 columns"}` : ""}`,
  };
}

export async function makeFormattedWorkbook(
  sheet: SheetData,
  request: FormatterRequest,
): Promise<ArrayBuffer> {
  if (sheet.rows.length === 0 || sheet.rows.every((row) => row.every((cell) => displayCell(cell).trim() === ""))) {
    throw new Error("This file is empty. Choose a spreadsheet with some rows and try again.");
  }
  const info = headerInfo(sheet, request.headerRow, false);
  const dataRows = sheet.rows.slice(info.row);
  if (dataRows.length > MAX_ROWS) {
    throw new Error(`This file has ${dataRows.length.toLocaleString()} rows. The free limit is 50,000.`);
  }

  const workbook = new ExcelJS.Workbook();
  const output = workbook.addWorksheet(safeSheetName(sheet.name));
  const headers = info.headers;
  const widestLengths = headers.map((value) => value.length);
  const capColumns: boolean[] = headers.map(() => false);
  const resolvedTypes = info.columns.map((column, index) =>
    column.protected ? "ID/Phone" : request.columnTypes[index] ?? column.type,
  );
  const columnStatistics: ColumnStatistics[] = info.columns.map(() => ({
    hasNumber: false,
    allIntegers: true,
    decimals: 0,
    currencySymbol: "₹",
  }));
  const convertedRows: CellValue[][] = [];

  for (let rowIndex = 0; rowIndex < dataRows.length; rowIndex += 1) {
    const inputRow = dataRows[rowIndex] ?? [];
    const convertedRow = Array.from({ length: info.columnCount }, (_, columnIndex) => {
      const value = inputRow[columnIndex] ?? null;
      const type = resolvedTypes[columnIndex] ?? "Text";
      const converted = convertCell(value, type, request.options);
      if (type === "Number" && typeof converted === "number") {
        const stats = columnStatistics[columnIndex] as ColumnStatistics;
        stats.hasNumber = true;
        stats.allIntegers = stats.allIntegers && Number.isInteger(converted);
        stats.decimals = Math.max(stats.decimals, decimalPlaces(converted));
      }
      if (type === "Currency" && displayCell(value).includes("$")) {
        (columnStatistics[columnIndex] as ColumnStatistics).currencySymbol = "$";
      }
      if (rowIndex < 1_000) {
        widestLengths[columnIndex] = Math.max(
          widestLengths[columnIndex] ?? 0,
          Math.min(displayCell(converted).length, 100),
        );
      }
      return converted;
    });
    convertedRows.push(convertedRow);
  }
  for (let columnIndex = 0; columnIndex < info.columnCount; columnIndex += 1) {
    const type = resolvedTypes[columnIndex] ?? "Text";
    const width = Math.min(60, Math.max(8, (widestLengths[columnIndex] ?? 0) + 2));
    capColumns[columnIndex] = width === 60;
    const column = output.getColumn(columnIndex + 1);
    column.width = width;
    const columnStyle: ExcelJS.Column["style"] = {};
    const format = formatForColumn(
      type,
      request.options,
      columnStatistics[columnIndex] as ColumnStatistics,
    );
    if (format) columnStyle.numFmt = format;
    if (request.options.borders === "All cells") columnStyle.border = thinBorder;
    if (capColumns[columnIndex]) columnStyle.alignment = { wrapText: true, vertical: "top" };
    column.style = columnStyle;
  }
  const header = output.addRow(headers);
  applyHeaderStyle(header, request.options.headerStyle);
  if (request.options.borders !== "None") applyHeaderBorders(header);
  else if (request.options.headerStyle === "Minimal") {
    for (let column = 1; column <= header.cellCount; column += 1) header.getCell(column).border = {};
  }

  for (let rowIndex = 0; rowIndex < convertedRows.length; rowIndex += 1) {
    const outputRow = output.addRow(convertedRows[rowIndex] ?? []);
    if (request.options.bandedRows && rowIndex % 2 === 1) {
      for (let columnIndex = 1; columnIndex <= info.columnCount; columnIndex += 1) {
        outputRow.getCell(columnIndex).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F7FC" } };
      }
    }
  }
  if (request.options.autoFilter && info.columnCount > 0) {
    output.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: dataRows.length + 1, column: info.columnCount },
    };
  }
  if (request.options.freeze === "Header row") output.views = [{ state: "frozen", ySplit: 1 }];
  else if (request.options.freeze === "Header row + first column") {
    output.views = [{ state: "frozen", ySplit: 1, xSplit: 1, topLeftCell: "B2" }];
  }

  const bytes: unknown = await workbook.xlsx.writeBuffer({
    zip: { compression: "STORE" },
  });
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) {
    const outputBytes = new Uint8Array(bytes.byteLength);
    outputBytes.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    return outputBytes.buffer;
  }
  throw new Error("We couldn't prepare your formatted Excel file.");
}

function safeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31);
  return cleaned || "Formatted";
}

function convertCell(value: CellValue, type: ColumnType, options: FormatterOptions): CellValue {
  if (value === null || value === undefined || isFormula(value)) return value;
  if (type === "ID/Phone") return displayCell(value);
  if (type === "Date") return parseDate(value, options.monthFirst) ?? value;
  if (type === "Percent") {
    if (typeof value === "string" && value.trim().endsWith("%")) {
      const percent = parseNumber(value.replace(/%$/, ""));
      return percent === undefined ? value : percent / 100;
    }
    return parseNumber(value) ?? value;
  }
  if (type === "Number" || type === "Currency") return parseNumber(value) ?? value;
  return value;
}

function applyHeaderStyle(header: ExcelJS.Row, style: HeaderStyle): void {
  header.height = 32;
  for (let index = 1; index <= header.cellCount; index += 1) {
    const cell = header.getCell(index);
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    if (style === "Clean blue") {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    } else if (style === "Grey") {
      cell.font = { bold: true, color: { argb: "FF344054" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE9EEF5" } };
    } else {
      cell.font = { bold: true, color: { argb: "FF182230" } };
      cell.border = { bottom: { style: "thin", color: { argb: "FF667085" } } };
    }
  }
}

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFD0D5DD" } },
  left: { style: "thin", color: { argb: "FFD0D5DD" } },
  bottom: { style: "thin", color: { argb: "FFD0D5DD" } },
  right: { style: "thin", color: { argb: "FFD0D5DD" } },
};

function applyHeaderBorders(header: ExcelJS.Row): void {
  for (let column = 1; column <= header.cellCount; column += 1) {
    header.getCell(column).border = thinBorder;
  }
}

function formatForColumn(
  type: ColumnType,
  options: FormatterOptions,
  stats: ColumnStatistics,
): string | undefined {
  if (type === "ID/Phone") return "@";
  if (type === "Date") {
    const dateFormats: Record<DateStyle, string> = {
      "DD-MMM-YYYY": "dd-mmm-yyyy",
      "YYYY-MM-DD": "yyyy-mm-dd",
      "DD/MM/YYYY": "dd/mm/yyyy",
    };
    return dateFormats[options.dateStyle];
  }
  if (type === "Percent") {
    const decimals = Math.min(6, Math.max(0, options.decimals));
    return decimals === 0 ? "0%" : `0.${"0".repeat(decimals)}%`;
  }
  if (type === "Currency") {
    const decimals = Math.min(6, Math.max(0, options.decimals));
    return `${stats.currencySymbol}${numberFormat(options.numberGrouping, decimals)}`;
  }
  if (type === "Number") {
    const decimals = stats.hasNumber && stats.allIntegers ? 0 : stats.decimals;
    return numberFormat(options.numberGrouping, decimals);
  }
  return undefined;
}

type ColumnStatistics = {
  hasNumber: boolean;
  allIntegers: boolean;
  decimals: number;
  currencySymbol: "$" | "₹";
};

function decimalPlaces(value: number): number {
  const decimalPart = String(value).split(".")[1] ?? "";
  return Math.min(2, decimalPart.length);
}

function numberFormat(grouping: "Indian" | "International", decimals: number): string {
  if (grouping === "International") return decimals > 0 ? `#,##0.${"0".repeat(decimals)}` : "#,##0";
  if (decimals > 0) {
    return `[>=10000000]##\\,##\\,##\\,##0.${"0".repeat(decimals)};[>=100000]##\\,##\\,##0.${"0".repeat(decimals)};##,##0.${"0".repeat(decimals)}`;
  }
  return "[>=10000000]##\\,##\\,##\\,##0;[>=100000]##\\,##\\,##0;##,##0";
}

/**
 * Read a worksheet into rows. Text is tidied (footnote marks, invisible
 * characters). Cells merged down a column get the merged value in every row,
 * so no data row is left blank; pass { keepMergedBlank: true } to keep the
 * original layout (the Formatter re-applies the merges itself).
 * The second argument may be an array index when used with .map(), so it is
 * only read when it is an object.
 */
export function sheetDataFromWorksheet(sheet: ExcelJS.Worksheet, options?: { keepMergedBlank?: boolean } | number): SheetData {
  const keepMergedBlank = typeof options === "object" && options !== null && options.keepMergedBlank === true;
  const rowCount = sheet.rowCount;
  const columnCount = sheet.columnCount;
  const rows: CellValue[][] = [];
  for (let rowNumber = 1; rowNumber <= rowCount; rowNumber += 1) {
    const values: CellValue[] = [];
    for (let columnNumber = 1; columnNumber <= columnCount; columnNumber += 1) {
      const value = sheet.getCell(rowNumber, columnNumber).value;
      if (value === null || value === undefined || typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value instanceof Date) {
        values.push(tidyCell(value ?? null));
      } else if ("formula" in value) {
        values.push({ ...value } as CellValue);
      } else if ("richText" in value) {
        values.push(tidyText(value.richText.map((item) => item.text).join("")));
      } else if ("text" in value) {
        values.push(typeof value.text === "string" ? tidyText(value.text) : String(value.text));
      } else if ("hyperlink" in value) {
        values.push("text" in value && typeof value.text === "string" ? value.text : String(value.hyperlink));
      } else {
        values.push(String(value));
      }
    }
    rows.push(values);
  }
  const mergedRanges = [...sheet.model.merges];
  for (const range of mergedRanges) {
    const match = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(range);
    if (!match) continue;
    const startColumn = columnNumberFromLabel(match[1]);
    const startRow = Number(match[2]);
    const endColumn = columnNumberFromLabel(match[3]);
    const endRow = Number(match[4]);
    for (let row = startRow; row <= endRow; row += 1) {
      for (let column = startColumn; column <= endColumn; column += 1) {
        if (row === startRow && column === startColumn) continue;
        if (!rows[row - 1]) continue;
        const fillDown = !keepMergedBlank && startColumn === endColumn && endRow > startRow;
        rows[row - 1][column - 1] = fillDown ? rows[startRow - 1]?.[startColumn - 1] ?? null : null;
      }
    }
  }
  return { name: sheet.name, rows, mergedRanges };
}

function columnNumberFromLabel(label: string): number {
  let result = 0;
  for (const character of label) result = result * 26 + character.charCodeAt(0) - 64;
  return result;
}

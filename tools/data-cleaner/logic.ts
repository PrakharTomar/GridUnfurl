import ExcelJS from "exceljs";
import {
  MAX_ROWS,
  displayCell,
  findHeaderRow,
  normalizeHeaders,
  type CellValue,
  type SheetData,
} from "../excel-formatter/logic";
import { normaliseEmail } from "../../lib/normalise/email";
import { normaliseName, splitName } from "../../lib/normalise/name";
import { normaliseNumber } from "../../lib/normalise/number";
import { normalisePhoneCell, type PhoneOutputStyle } from "../../lib/normalise/phone";
import { normaliseTextCase, tidyText, type TextCase } from "../../lib/normalise/text";

export type ColumnRole = "Name" | "Phone" | "Email" | "Number" | "Text" | "Ignore";
export type PhoneCountry = "IN" | "US" | "GB" | "CA" | "AU" | "AE";

export type CleanerColumn = {
  index: number;
  name: string;
  role: ColumnRole;
};

export type CleanerOptions = {
  tidyText: boolean;
  fixCase: boolean;
  keepAcronyms: boolean;
  textCase: TextCase;
  phones: boolean;
  phoneCountry: PhoneCountry;
  phoneStyle: PhoneOutputStyle;
  emails: boolean;
  fixEmailTypos: boolean;
  removeBlankRows: boolean;
  removeExactDuplicates: boolean;
  splitNames: boolean;
  normaliseNumbers: boolean;
  fillMergedCells: boolean;
};

export const DEFAULT_CLEANER_OPTIONS: CleanerOptions = {
  tidyText: true,
  fixCase: true,
  keepAcronyms: true,
  textCase: "As is",
  phones: true,
  phoneCountry: "IN",
  phoneStyle: "international",
  emails: true,
  fixEmailTypos: true,
  removeBlankRows: false,
  removeExactDuplicates: false,
  splitNames: false,
  normaliseNumbers: true,
  fillMergedCells: true,
};

export const COLUMN_ROLES: readonly ColumnRole[] = ["Name", "Phone", "Email", "Number", "Text", "Ignore"];
export const CHANGE_LOG_LIMIT = 10_000;

export type ChangeEntry = {
  row: number;
  column: string;
  before: string;
  after: string;
  rule: string;
};

export type CleanRequest = {
  headerRow: number;
  columns: CleanerColumn[];
  options: CleanerOptions;
};

export type CleanSummary = {
  phonesStandardised: number;
  invalidPhones: number;
  emailTyposFixed: number;
  blankRowsRemoved: number;
  duplicateRowsRemoved: number;
  summary: string;
};

export type CleanData = {
  headers: string[];
  outputHeaders: string[];
  cleanedRows: CellValue[][];
  changes: ChangeEntry[];
  changesTruncated: boolean;
  summary: CleanSummary;
  beforePreview: CellValue[][];
  afterPreview: CellValue[][];
  changedCells: Array<{ row: number; column: number }>;
  hasMergedCells: boolean;
};

export type CleanerInspection = {
  headerRow: number;
  headers: string[];
  columns: CleanerColumn[];
  rowCount: number;
};

type Counters = Omit<CleanSummary, "summary">;

export function inspectSheet(sheet: SheetData, requestedHeaderRow?: number): CleanerInspection {
  const headerRow = clampHeaderRow(requestedHeaderRow ?? findHeaderRow(sheet.rows), sheet.rows.length);
  const rawHeaders = sheet.rows[headerRow - 1] ?? [];
  const columnCount = Math.max(rawHeaders.length, ...sheet.rows.slice(headerRow).map((row) => row.length), 0);
  const headers = normalizeHeaders(Array.from({ length: columnCount }, (_, index) => rawHeaders[index] ?? null));
  const columns = headers.map((name, index) => ({
    index,
    name,
    role: guessColumnRole(name, sheet.rows.slice(headerRow).map((row) => row[index] ?? null)),
  }));
  return {
    headerRow,
    headers,
    columns,
    rowCount: Math.max(0, sheet.rows.length - headerRow),
  };
}

export function guessColumnRole(name: string, values: CellValue[]): ColumnRole {
  const header = name.toLocaleLowerCase("en").replace(/[_-]+/g, " ");
  if (/\b(phone|mobile|contact|whatsapp|cell)\b/.test(header)) return "Phone";
  if (/\b(e-?mail|mail)\b/.test(header)) return "Email";
  if (/\bname\b/.test(header)) return "Name";
  if (/\b(amount|price|qty|quantity|total|number|revenue|balance|count)\b/.test(header)) return "Number";
  if (/\b(note|notes|comment|comments|description|address|city|state|country)\b/.test(header)) return "Text";

  const nonEmpty = values.map(displayCell).filter((value) => value.trim() !== "");
  if (nonEmpty.length === 0) return "Text";
  const matches = (predicate: (value: string) => boolean) =>
    nonEmpty.filter(predicate).length / nonEmpty.length > 0.6;
  if (matches((value) => !normalisePhoneCell(value, "IN").invalidCount)) return "Phone";
  if (matches((value) => !normaliseEmail(value).note?.includes("Invalid"))) return "Email";
  if (matches((value) => /^[\p{L}][\p{L}'’.-]*(?:\s+[\p{L}][\p{L}'’.-]*)+$/u.test(value.trim()))) {
    return "Name";
  }
  if (matches((value) => typeof normaliseNumber(value).value === "number")) return "Number";
  return "Text";
}

export function cleanSheet(sheet: SheetData, request: CleanRequest): CleanData {
  const headerRow = clampHeaderRow(request.headerRow, sheet.rows.length);
  const rows = request.options.fillMergedCells ? fillMergedCells(sheet.rows, sheet.mergedRanges) : sheet.rows;
  const rawHeaders = rows[headerRow - 1] ?? [];
  const columnCount = Math.max(rawHeaders.length, ...rows.slice(headerRow).map((row) => row.length), 0);
  const headers = normalizeHeaders(Array.from({ length: columnCount }, (_, index) => rawHeaders[index] ?? null));
  const sourceRows = rows.slice(headerRow);
  const originalRows = sheet.rows.slice(headerRow);
  if (sourceRows.length > MAX_ROWS) {
    throw new Error(`This file has ${sourceRows.length.toLocaleString()} rows. The free limit is 50,000.`);
  }

  const normalizedHeaders = headers;
  const roles = Array.from({ length: columnCount }, (_, index) =>
    request.columns[index]?.role ?? guessColumnRole(normalizedHeaders[index] ?? "", sourceRows.map((row) => row[index] ?? null)),
  );
  const otherPhoneColumns = request.options.phones
    ? roles.flatMap((role, index) =>
        role === "Phone" ? [{ sourceIndex: index, outputIndex: columnCount + countPrior(roles, index, "Phone") }] : [],
      )
    : [];
  const splitNameColumns = request.options.splitNames
    ? roles.flatMap((role, index) =>
        role === "Name"
          ? [{ sourceIndex: index, startIndex: columnCount + otherPhoneColumns.length + countPrior(roles, index, "Name") * 4 }]
          : [],
      )
    : [];
  const outputHeaders = [...normalizedHeaders];
  for (const { sourceIndex } of otherPhoneColumns) outputHeaders.push(`${normalizedHeaders[sourceIndex]} (other)`);
  for (const { sourceIndex } of splitNameColumns) {
    const name = normalizedHeaders[sourceIndex] ?? "Name";
    outputHeaders.push(`${name} - Title`, `${name} - First`, `${name} - Middle`, `${name} - Last`);
  }
  outputHeaders.push("Cleaner notes");

  const counters: Counters = {
    phonesStandardised: 0,
    invalidPhones: 0,
    emailTyposFixed: 0,
    blankRowsRemoved: 0,
    duplicateRowsRemoved: 0,
  };
  const changes: ChangeEntry[] = [];
  let changesTruncated = false;
  const cleanedRows: CellValue[][] = [];
  const changedCells: Array<{ row: number; column: number }> = [];
  const seenRows = new Set<string>();
  const beforePreview = [
    padRow(sheet.rows[headerRow - 1] ?? [], columnCount),
    ...originalRows.slice(0, 50).map((row) => padRow(row, columnCount)),
  ];
  const otherIndexBySource = new Map(otherPhoneColumns.map(({ sourceIndex, outputIndex }) => [sourceIndex, outputIndex]));
  const splitIndexBySource = new Map(splitNameColumns.map(({ sourceIndex, startIndex }) => [sourceIndex, startIndex]));

  const recordChange = (entry: ChangeEntry) => {
    if (changes.length < CHANGE_LOG_LIMIT) changes.push(entry);
    else changesTruncated = true;
  };
  const originalHeaders = sheet.rows[headerRow - 1] ?? [];
  for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
    const before = displayCell(originalHeaders[columnIndex] ?? null);
    const after = normalizedHeaders[columnIndex] ?? "";
    if (before !== after) {
      changedCells.push({ row: 0, column: columnIndex });
      recordChange({
        row: headerRow,
        column: after,
        before,
        after,
        rule: "Column heading normalised",
      });
    }
  }

  for (let sourceIndex = 0; sourceIndex < sourceRows.length; sourceIndex += 1) {
    const workingRow = padRow(sourceRows[sourceIndex] ?? [], columnCount);
    const originalRow = padRow(originalRows[sourceIndex] ?? [], columnCount);
    const cleaned = [...workingRow, ...Array.from({ length: outputHeaders.length - columnCount }, () => "")];
    const rowNotes: string[] = [];
    const rowNumber = headerRow + sourceIndex + 1;
    const rowChangedColumns = new Set<number>();
    let standardisedCount = 0;
    let invalidPhoneCount = 0;
    let emailTypoCount = 0;

    for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
      if (!sameCell(originalRow[columnIndex] ?? null, workingRow[columnIndex] ?? null)) {
        rowChangedColumns.add(columnIndex);
        recordChange({
          row: rowNumber,
          column: normalizedHeaders[columnIndex] ?? `Column ${columnIndex + 1}`,
          before: displayCell(originalRow[columnIndex] ?? null),
          after: displayCell(workingRow[columnIndex] ?? null),
          rule: "Merged value filled",
        });
      }
    }

    for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
      const original = workingRow[columnIndex] ?? null;
      const sourceText = displayCell(original);
      const role = roles[columnIndex] ?? "Text";
      let result: CellValue = original;
      let rule = "";

      if (role === "Name") {
        if (request.options.fixCase) {
          const normalized = normaliseName(sourceText, request.options.keepAcronyms);
          result = normalized.value;
          rule = normalized.note ?? "Name case normalised";
        } else if (request.options.tidyText) {
          const normalized = tidyText(sourceText);
          result = normalized.value;
          rule = normalized.note ?? "Whitespace tidied";
        }
        if (request.options.splitNames) {
          const parts = splitName(sourceText, request.options.keepAcronyms).value;
          const start = splitIndexBySource.get(columnIndex);
          if (start !== undefined) {
            cleaned[start] = parts.title;
            cleaned[start + 1] = parts.first;
            cleaned[start + 2] = parts.middle;
            cleaned[start + 3] = parts.last;
            for (let offset = 0; offset < 4; offset += 1) {
              if (cleaned[start + offset] !== "") rowChangedColumns.add(start + offset);
            }
            if (sourceText.trim()) {
              recordChange({
                row: rowNumber,
                column: normalizedHeaders[columnIndex] ?? `Column ${columnIndex + 1}`,
                before: sourceText,
                after: [parts.title, parts.first, parts.middle, parts.last].filter(Boolean).join(" "),
                rule: "Name split into parts",
              });
            }
          }
        }
      } else if (role === "Phone" && request.options.phones && original !== null) {
        const normalized = normalisePhoneCell(sourceText, request.options.phoneCountry, request.options.phoneStyle);
        result = normalized.value;
        standardisedCount += normalized.standardisedCount;
        invalidPhoneCount += normalized.invalidCount;
        const otherIndex = otherIndexBySource.get(columnIndex);
        if (otherIndex !== undefined && normalized.otherNumbers.length > 0) {
          const otherValues = normalized.otherNumbers.join("; ");
          cleaned[otherIndex] = otherValues;
          rowChangedColumns.add(otherIndex);
          recordChange({
            row: rowNumber,
            column: outputHeaders[otherIndex] ?? `${normalizedHeaders[columnIndex]} (other)`,
            before: "",
            after: otherValues,
            rule: "Additional phone numbers moved to another column",
          });
        }
        if (normalized.invalidCount > 0) rowNotes.push(`${normalizedHeaders[columnIndex]}: ${normalized.note}`);
        if (normalized.changed) rule = normalized.note ?? "Phone number standardised";
      } else if (role === "Email" && request.options.emails && original !== null) {
        const normalized = normaliseEmail(sourceText, request.options.fixEmailTypos);
        result = normalized.value;
        if (normalized.note === "Invalid email address") rowNotes.push(`${normalizedHeaders[columnIndex]}: ${normalized.note}`);
        if (normalized.note === "Email domain typo corrected") {
          emailTypoCount += 1;
          rule = normalized.note;
        } else rule = normalized.note ?? "Email normalised";
      } else if (role === "Number" && request.options.normaliseNumbers && original !== null) {
        const normalized = normaliseNumber(typeof original === "number" ? original : sourceText);
        result = normalized.value;
        if (normalized.changed) rule = normalized.note ?? "Number converted";
      } else if ((role === "Text" || role === "Ignore") && request.options.tidyText && role === "Text") {
        const normalized = tidyText(sourceText);
        result = normalized.value;
        if (normalized.changed) rule = normalized.note ?? "Whitespace tidied";
        if (request.options.textCase !== "As is") {
          const cased = normaliseTextCase(String(result), request.options.textCase);
          result = cased.value;
          if (cased.changed) rule = cased.note ?? "Text case changed";
        }
      } else if (role === "Text" && request.options.textCase !== "As is") {
        const cased = normaliseTextCase(sourceText, request.options.textCase);
        result = cased.value;
        if (cased.changed) rule = cased.note ?? "Text case changed";
      }

      cleaned[columnIndex] = result;
      if (!sameCell(original, result)) {
        rowChangedColumns.add(columnIndex);
        recordChange({
          row: rowNumber,
          column: normalizedHeaders[columnIndex] ?? `Column ${columnIndex + 1}`,
          before: sourceText,
          after: displayCell(result),
          rule,
        });
      }
    }

    if (request.options.removeBlankRows && cleaned.every((value) => tidyText(displayCell(value)).value === "")) {
      counters.blankRowsRemoved += 1;
      recordChange({
        row: rowNumber,
        column: "",
        before: originalRow.map(displayCell).join(" | "),
        after: "",
        rule: "Blank row removed",
      });
      continue;
    }
    if (request.options.removeExactDuplicates) {
      const key = JSON.stringify(cleaned);
      if (seenRows.has(key)) {
        counters.duplicateRowsRemoved += 1;
        recordChange({
          row: rowNumber,
          column: "",
          before: originalRow.map(displayCell).join(" | "),
          after: "",
          rule: "Exact duplicate row removed",
        });
        continue;
      }
      seenRows.add(key);
    }

    counters.phonesStandardised += standardisedCount;
    counters.invalidPhones += invalidPhoneCount;
    counters.emailTyposFixed += emailTypoCount;
    cleaned[outputHeaders.length - 1] = rowNotes.join("; ");
    cleanedRows.push(cleaned);

    if (cleanedRows.length <= 50) {
      const previewRow = cleanedRows.length;
      for (const column of rowChangedColumns) changedCells.push({ row: previewRow, column });
      if (rowNotes.length > 0) changedCells.push({ row: previewRow, column: outputHeaders.length - 1 });
    }
  }

  const afterPreview = [outputHeaders, ...cleanedRows.slice(0, 50)];
  if (changesTruncated) {
    changes[CHANGE_LOG_LIMIT - 1] = {
      row: 0,
      column: "",
      before: "",
      after: "",
      rule: `Change log capped at ${CHANGE_LOG_LIMIT.toLocaleString()} entries.`,
    };
  }
  const summary: CleanSummary = {
    ...counters,
    summary: `${formatCount(counters.phonesStandardised, "phone", "phones")} standardised · ${formatCount(counters.invalidPhones, "invalid phone", "invalid phones")} flagged · ${formatCount(counters.emailTyposFixed, "email typo", "email typos")} fixed · ${formatCount(counters.blankRowsRemoved, "blank row", "blank rows")} removed`,
  };
  return {
    headers: normalizedHeaders,
    outputHeaders,
    cleanedRows,
    changes,
    changesTruncated,
    summary,
    beforePreview,
    afterPreview,
    changedCells,
    hasMergedCells: request.options.fillMergedCells && sheet.mergedRanges.length > 0,
  };
}

export async function createCleanWorkbook(data: CleanData): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  const cleaned = workbook.addWorksheet("Cleaned");
  cleaned.addRow(data.outputHeaders);
  styleHeader(cleaned.getRow(1));
  cleaned.views = [{ state: "frozen", ySplit: 1 }];
  if (data.outputHeaders.length > 0) {
    cleaned.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: data.cleanedRows.length + 1, column: data.outputHeaders.length },
    };
  }
  for (const row of data.cleanedRows) cleaned.addRow(row);
  setColumnWidths(cleaned, data.outputHeaders);

  const changeSheet = workbook.addWorksheet("Changes");
  changeSheet.addRow(["Row", "Column", "Before", "After", "Rule"]);
  styleHeader(changeSheet.getRow(1));
  changeSheet.views = [{ state: "frozen", ySplit: 1 }];
  for (const change of data.changes) {
    changeSheet.addRow([change.row || "", change.column, change.before, change.after, change.rule]);
  }
  changeSheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: changeSheet.rowCount, column: 5 },
  };
  setColumnWidths(changeSheet, ["Row", "Column", "Before", "After", "Rule"]);

  const bytes: unknown = await workbook.xlsx.writeBuffer({ zip: { compression: "STORE" } });
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    return copy.buffer;
  }
  throw new Error("We couldn't prepare your cleaned Excel file.");
}

function fillMergedCells(rows: CellValue[][], ranges: string[]): CellValue[][] {
  const result = rows.map((row) => [...row]);
  for (const range of ranges) {
    const match = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i.exec(range);
    if (!match) continue;
    const startColumn = columnNumber(match[1] ?? "");
    const startRow = Number(match[2]);
    const endColumn = columnNumber(match[3] ?? "");
    const endRow = Number(match[4]);
    const value = result[startRow - 1]?.[startColumn - 1] ?? null;
    for (let row = startRow; row <= endRow; row += 1) {
      const target = result[row - 1];
      if (!target) continue;
      for (let column = startColumn; column <= endColumn; column += 1) {
        target[column - 1] = value;
      }
    }
  }
  return result;
}

function columnNumber(label: string): number {
  let number = 0;
  for (const char of label.toUpperCase()) number = number * 26 + char.charCodeAt(0) - 64;
  return number;
}

function countPrior(roles: ColumnRole[], index: number, role: ColumnRole): number {
  let count = 0;
  for (let current = 0; current < index; current += 1) {
    if (roles[current] === role) count += 1;
  }
  return count;
}

function clampHeaderRow(row: number, totalRows: number): number {
  return Math.min(Math.max(Math.floor(row), 1), Math.max(totalRows, 1));
}

function formatCount(count: number, singular: string, plural: string): string {
  return `${count.toLocaleString()} ${count === 1 ? singular : plural}`;
}

function padRow(row: CellValue[], length: number): CellValue[] {
  return Array.from({ length }, (_, index) => row[index] ?? null);
}

function sameCell(left: CellValue, right: CellValue): boolean {
  if (left instanceof Date && right instanceof Date) return left.getTime() === right.getTime();
  if (typeof left === "object" && left !== null) return JSON.stringify(left) === JSON.stringify(right);
  return left === right;
}

function styleHeader(row: ExcelJS.Row): void {
  row.height = 30;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    cell.alignment = { vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: "FFBFDBFE" } } };
  });
}

function setColumnWidths(sheet: ExcelJS.Worksheet, headers: string[]): void {
  for (let column = 1; column <= headers.length; column += 1) {
    let width = headers[column - 1]?.length ?? 8;
    for (let row = 2; row <= Math.min(sheet.rowCount, 1_000); row += 1) {
      width = Math.max(width, Math.min(displayCell(sheet.getCell(row, column).value as CellValue).length, 60));
    }
    sheet.getColumn(column).width = Math.min(60, Math.max(8, width + 2));
  }
}

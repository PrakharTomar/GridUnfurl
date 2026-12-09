import ExcelJS from "exceljs";
import { levenshteinDistanceAtMost } from "../../lib/match/similarity";
import {
  displayCell,
  findHeaderRow,
  normalizeHeaders,
  type CellValue,
} from "../excel-formatter/logic";

export const MAX_ROWS = 50_000;
export const MAX_FUZZY_ROWS = 500;
export const MAX_FUZZY_ROW_LENGTH = 256;

export type DuplicateMode = "exact" | "fuzzy";
export type FuzzySensitivity = "strict" | "medium" | "loose";

export type DuplicateInputRow = {
  values: CellValue[];
  sourceRowNumber: number;
};

export type DuplicateTable = {
  sheetName: string;
  headerRow: number;
  headers: string[];
  rows: DuplicateInputRow[];
};

export type DuplicateOptions = {
  mode: DuplicateMode;
  sensitivity: FuzzySensitivity;
};

export type DuplicateGroup = {
  group: number;
  rowsInGroup: number;
  keptRowNumber: number;
  removedRowNumbers: number[];
  example: string;
};

export type DuplicateSummary = {
  inputRows: number;
  duplicateGroups: number;
  rowsRemoved: number;
  cleanedRows: number;
};

export type DuplicateResult = {
  headers: string[];
  cleanedRows: CellValue[][];
  groups: DuplicateGroup[];
  summary: DuplicateSummary;
};

export type DuplicateProgress = (progress: number) => void;

export function tableFromRows(rows: CellValue[][], sheetName: string): DuplicateTable {
  if (rows.length === 0 || rows.every((row) => row.every((cell) => displayCell(cell).trim() === ""))) {
    throw new Error("This file is empty. Choose a spreadsheet with a header row and some data.");
  }
  const headerRow = findHeaderRow(rows);
  const rawHeaders = rows[headerRow - 1] ?? [];
  const sourceRows = rows.slice(headerRow)
    .map((values, index) => ({ values, sourceRowNumber: headerRow + index + 1 }))
    .filter(({ values }) => values.some((cell) => displayCell(cell).trim() !== ""));
  const columnCount = Math.max(rawHeaders.length, ...sourceRows.map(({ values }) => values.length), 0);
  const headers = normalizeHeaders(
    Array.from({ length: columnCount }, (_value, index) => rawHeaders[index] ?? null),
  );
  if (headers.length === 0) {
    throw new Error("We couldn't find column headers in this file. Check the first row and try again.");
  }
  if (sourceRows.length > MAX_ROWS) {
    throw new Error(`This file has ${sourceRows.length.toLocaleString()} data rows. The limit is 50,000.`);
  }
  return {
    sheetName,
    headerRow,
    headers,
    rows: sourceRows.map(({ values, sourceRowNumber }) => ({
      sourceRowNumber,
      values: Array.from({ length: columnCount }, (_value, index) => values[index] ?? null),
    })),
  };
}

export function findDuplicates(
  table: DuplicateTable,
  options: DuplicateOptions,
  onProgress?: DuplicateProgress,
): DuplicateResult {
  if (table.rows.length > MAX_ROWS) {
    throw new Error("This file can contain up to 50,000 non-empty data rows.");
  }

  const rowKeys = table.rows.map((row) => row.values.map(normalizeCell));
  const groups: number[][] = [];

  if (options.mode === "exact") {
    const firstByKey = new Map<string, number>();
    const duplicatesByFirst = new Map<number, number[]>();
    for (let index = 0; index < rowKeys.length; index += 1) {
      if (index % 500 === 0) onProgress?.(index / Math.max(rowKeys.length, 1));
      const key = JSON.stringify(rowKeys[index]);
      const firstIndex = firstByKey.get(key);
      if (firstIndex === undefined) {
        firstByKey.set(key, index);
        continue;
      }
      const duplicates = duplicatesByFirst.get(firstIndex);
      if (duplicates) duplicates.push(index);
      else duplicatesByFirst.set(firstIndex, [index]);
    }
    for (const [firstIndex, duplicates] of duplicatesByFirst) groups.push([firstIndex, ...duplicates]);
  } else {
    if (table.rows.length > MAX_FUZZY_ROWS) {
      throw new Error(`Fuzzy matching is limited to ${MAX_FUZZY_ROWS} rows. Use exact matching for larger files.`);
    }
    const rowTexts = rowKeys.map((values) => JSON.stringify(values));
    if (rowTexts.some((text) => Array.from(text).length > MAX_FUZZY_ROW_LENGTH)) {
      throw new Error(
        `Fuzzy matching needs normalized rows of ${MAX_FUZZY_ROW_LENGTH} characters or fewer. Use exact matching or remove long text columns.`,
      );
    }
    const threshold = similarityThreshold(options.sensitivity);
    const assigned = new Set<number>();
    for (let firstIndex = 0; firstIndex < rowTexts.length; firstIndex += 1) {
      if (firstIndex % 10 === 0) onProgress?.(firstIndex / Math.max(rowTexts.length, 1));
      if (assigned.has(firstIndex)) continue;
      const group = [firstIndex];
      for (let candidateIndex = firstIndex + 1; candidateIndex < rowTexts.length; candidateIndex += 1) {
        if (assigned.has(candidateIndex)) continue;
        if (rowSimilarityAtLeast(rowTexts[firstIndex] ?? "", rowTexts[candidateIndex] ?? "", threshold) !== undefined) {
          group.push(candidateIndex);
          assigned.add(candidateIndex);
        }
      }
      if (group.length > 1) {
        assigned.add(firstIndex);
        groups.push(group);
      }
    }
  }

  const removedIndexes = new Set(groups.flatMap((group) => group.slice(1)));
  const report = groups.map((group, index): DuplicateGroup => {
    const keptIndex = group[0] ?? 0;
    const kept = table.rows[keptIndex];
    return {
      group: index + 1,
      rowsInGroup: group.length,
      keptRowNumber: kept?.sourceRowNumber ?? table.headerRow + keptIndex + 1,
      removedRowNumbers: group.slice(1).map((rowIndex) => table.rows[rowIndex]?.sourceRowNumber ?? 0),
      example: (kept?.values ?? []).map(displayCell).join(" | ").slice(0, 300),
    };
  });
  const cleanedRows = table.rows
    .filter((_row, index) => !removedIndexes.has(index))
    .map(({ values }) => values);

  onProgress?.(1);
  return {
    headers: table.headers,
    cleanedRows,
    groups: report,
    summary: {
      inputRows: table.rows.length,
      duplicateGroups: report.length,
      rowsRemoved: removedIndexes.size,
      cleanedRows: cleanedRows.length,
    },
  };
}

export async function makeDuplicateWorkbook(table: DuplicateTable, result: DuplicateResult): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  const cleaned = workbook.addWorksheet("Cleaned");
  cleaned.views = [{ state: "frozen", ySplit: 1 }];
  cleaned.addRow(table.headers);
  styleHeader(cleaned.getRow(1));
  cleaned.addRows(result.cleanedRows.map((row) => row.map(outputCell)));
  setColumnWidths(cleaned, table.headers, result.cleanedRows);
  if (table.headers.length > 0) {
    cleaned.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: result.cleanedRows.length + 1, column: table.headers.length },
    };
  }

  const report = workbook.addWorksheet("Duplicate groups");
  const reportHeaders = ["Group", "Rows in group", "Kept row number", "Removed row numbers", "Example"];
  report.views = [{ state: "frozen", ySplit: 1 }];
  report.addRow(reportHeaders);
  styleHeader(report.getRow(1));
  report.addRows(result.groups.map((group) => [
    group.group,
    group.rowsInGroup,
    group.keptRowNumber,
    group.removedRowNumbers.join(", "),
    group.example,
  ]));
  setColumnWidths(
    report,
    reportHeaders,
    result.groups.map((group) => [
      group.group,
      group.rowsInGroup,
      group.keptRowNumber,
      group.removedRowNumbers.join(", "),
      group.example,
    ]),
  );
  report.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: result.groups.length + 1, column: reportHeaders.length },
  };

  const bytes: unknown = await workbook.xlsx.writeBuffer({ zip: { compression: "STORE" } });
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) {
    const outputBytes = new Uint8Array(bytes.byteLength);
    outputBytes.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    return outputBytes.buffer;
  }
  throw new Error("We couldn't prepare the duplicate report workbook.");
}

export function similarityThreshold(sensitivity: FuzzySensitivity): number {
  return sensitivity === "strict" ? 0.9 : sensitivity === "loose" ? 0.72 : 0.82;
}

function normalizeCell(value: CellValue): string {
  return displayCell(value).trim().replace(/\s+/g, " ").toLocaleLowerCase("en");
}

function rowSimilarityAtLeast(left: string, right: string, threshold: number): number | undefined {
  const leftLength = Array.from(left).length;
  const rightLength = Array.from(right).length;
  const longest = Math.max(leftLength, rightLength);
  if (longest === 0) return 1;
  const maxDistance = Math.floor((1 - threshold) * longest + 1e-9);
  const distance = levenshteinDistanceAtMost(left, right, maxDistance);
  return distance === undefined ? undefined : 1 - distance / longest;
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

function setColumnWidths(
  worksheet: ExcelJS.Worksheet,
  headers: readonly string[],
  rows: readonly (readonly CellValue[])[],
): void {
  headers.forEach((header, columnIndex) => {
    const widest = rows.slice(0, 1_000).reduce((max, row) => {
      return Math.max(max, displayCell(row[columnIndex] ?? null).length);
    }, header.length);
    worksheet.getColumn(columnIndex + 1).width = Math.min(60, Math.max(10, widest + 2));
  });
}

function outputCell(value: CellValue): CellValue {
  if (value !== null && typeof value === "object" && !(value instanceof Date) && "formula" in value) {
    return value.result ?? `=${value.formula}`;
  }
  return value;
}

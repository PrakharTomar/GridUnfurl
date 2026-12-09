import ExcelJS from "exceljs";
import { displayCell, findHeaderRow, normalizeHeaders, type CellValue } from "../excel-formatter/logic";

export const MAX_ROWS = 50_000;
export const MAX_OUTPUT_ROWS = 50_000;
export const MAX_FUZZY_ROWS = 500;
const MAX_FUZZY_KEY_LENGTH = 256;

export type JoinType = "inner" | "left" | "right" | "outer";
export type FuzzySensitivity = "strict" | "medium" | "loose";

export type MergeOptions = {
  keyA: number;
  keyB: number;
  joinType: JoinType;
  fuzzy: boolean;
  sensitivity: FuzzySensitivity;
};

export type MergeTable = {
  headers: string[];
  rows: CellValue[][];
};

export type MergeSummary = {
  inputRowsA: number;
  inputRowsB: number;
  exactMatches: number;
  fuzzyMatches: number;
  unmatchedA: number;
  unmatchedB: number;
  outputRows: number;
};

export type MergeResult = {
  headers: string[];
  rows: CellValue[][];
  summary: MergeSummary;
};

export type MergeProgress = (progress: number) => void;

export function tableFromRows(rows: CellValue[][]): MergeTable {
  if (rows.length === 0 || rows.every((row) => row.every((cell) => displayCell(cell).trim() === ""))) {
    throw new Error("This file is empty. Choose a spreadsheet with a header row and some data.");
  }
  const headerRow = findHeaderRow(rows);
  const rawHeaders = rows[headerRow - 1] ?? [];
  const dataRows = rows.slice(headerRow).filter((row) => row.some((cell) => displayCell(cell).trim() !== ""));
  const columnCount = Math.max(rawHeaders.length, ...dataRows.map((row) => row.length), 0);
  const headers = normalizeHeaders(Array.from({ length: columnCount }, (_value, index) => rawHeaders[index] ?? null));
  if (headers.length === 0) {
    throw new Error("We couldn't find column headers in this file. Check the first row and try again.");
  }
  if (dataRows.length > MAX_ROWS) {
    throw new Error(`This file has ${dataRows.length.toLocaleString()} data rows. The limit is 50,000 per file.`);
  }
  return { headers, rows: dataRows };
}

export function guessKeyColumn(headers: readonly string[]): number {
  const preferred = headers.findIndex((header) => /\b(key|id|code|email|name)\b/i.test(header));
  return preferred >= 0 ? preferred : 0;
}

export function normalizeJoinKey(value: CellValue): string {
  return displayCell(value).trim().replace(/\s+/g, " ").toLocaleLowerCase("en");
}

export function mergeTables(
  a: MergeTable,
  b: MergeTable,
  options: MergeOptions,
  onProgress?: MergeProgress,
): MergeResult {
  if (a.rows.length > MAX_ROWS || b.rows.length > MAX_ROWS) {
    throw new Error("Each file can contain up to 50,000 data rows.");
  }
  if (!a.headers[options.keyA] || !b.headers[options.keyB]) {
    throw new Error("Choose a key column from each file before merging.");
  }
  if (options.fuzzy && (a.rows.length > MAX_FUZZY_ROWS || b.rows.length > MAX_FUZZY_ROWS)) {
    throw new Error(
      `Fuzzy matching is limited to ${MAX_FUZZY_ROWS} rows per file. Turn it off to merge larger files.`,
    );
  }

  const headers = makeOutputHeaders(a.headers, b.headers, options.keyB);
  const bColumns = b.headers.map((_header, index) => index).filter((index) => index !== options.keyB);
  const keyIndex = options.keyA;
  const matchesByKey = new Map<string, number[]>();
  const bKeys = b.rows.map((row) => normalizeJoinKey(row[options.keyB] ?? null));
  bKeys.forEach((key, index) => {
    if (!key) return;
    const matches = matchesByKey.get(key);
    if (matches) matches.push(index);
    else matchesByKey.set(key, [index]);
  });

  const output: CellValue[][] = [];
  const matchedB = new Set<number>();
  let exactMatches = 0;
  let fuzzyMatches = 0;
  let unmatchedA = 0;
  const threshold = similarityThreshold(options.sensitivity);
  const append = (row: CellValue[]) => {
    if (output.length >= MAX_OUTPUT_ROWS) {
      throw new Error("This join would create more than 50,000 output rows. Choose a more specific key or a different join type.");
    }
    output.push(row);
  };

  for (let rowIndex = 0; rowIndex < a.rows.length; rowIndex += 1) {
    const rowA = a.rows[rowIndex] ?? [];
    if (rowIndex % 500 === 0) onProgress?.(rowIndex / Math.max(a.rows.length, 1));
    const keyA = normalizeJoinKey(rowA[keyIndex] ?? null);
    const exactIndexes = keyA ? matchesByKey.get(keyA) ?? [] : [];
    if (exactIndexes.length > 0) {
      exactMatches += exactIndexes.length;
      for (const index of exactIndexes) {
        matchedB.add(index);
        append(makeOutputRow(rowA, b.rows[index] ?? [], a.headers.length, bColumns, headers.length, "exact", 1));
      }
      continue;
    }

    const fuzzyIndex = options.fuzzy && keyA
      ? findBestFuzzyMatch(keyA, bKeys, matchedB, threshold)
      : undefined;
    if (fuzzyIndex !== undefined) {
      const score = similarity(keyA, bKeys[fuzzyIndex] ?? "");
      matchedB.add(fuzzyIndex);
      fuzzyMatches += 1;
      append(makeOutputRow(rowA, b.rows[fuzzyIndex] ?? [], a.headers.length, bColumns, headers.length, "fuzzy", score));
      continue;
    }

    unmatchedA += 1;
    if (options.joinType === "left" || options.joinType === "outer") {
      append(makeOutputRow(rowA, [], a.headers.length, bColumns, headers.length, "unmatched A", undefined));
    }
  }

  let unmatchedB = 0;
  if (options.joinType === "right" || options.joinType === "outer") {
    b.rows.forEach((rowB, index) => {
      if (matchedB.has(index)) return;
      unmatchedB += 1;
      const rowA = Array.from({ length: a.headers.length }, () => null as CellValue);
      rowA[keyIndex] = rowB[options.keyB] ?? null;
      append(makeOutputRow(rowA, rowB, a.headers.length, bColumns, headers.length, "unmatched B", undefined));
    });
  } else {
    unmatchedB = b.rows.length - matchedB.size;
  }

  onProgress?.(1);
  return {
    headers,
    rows: output,
    summary: {
      inputRowsA: a.rows.length,
      inputRowsB: b.rows.length,
      exactMatches,
      fuzzyMatches,
      unmatchedA,
      unmatchedB,
      outputRows: output.length,
    },
  };
}

export async function makeMergedWorkbook(result: MergeResult): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Merged");
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  const header = worksheet.addRow(result.headers);
  header.height = 24;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    cell.alignment = { vertical: "middle", wrapText: true };
    cell.border = { bottom: { style: "thin", color: { argb: "FFBFDBFE" } } };
  });

  worksheet.addRows(result.rows);
  for (let columnIndex = 0; columnIndex < result.headers.length; columnIndex += 1) {
    const widest = result.rows.slice(0, 1_000).reduce((max, row) => {
      return Math.max(max, displayCell(row[columnIndex] ?? null).length);
    }, result.headers[columnIndex]?.length ?? 0);
    worksheet.getColumn(columnIndex + 1).width = Math.min(60, Math.max(10, widest + 2));
  }
  if (result.headers.length > 0) {
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: result.rows.length + 1, column: result.headers.length },
    };
  }

  const bytes: unknown = await workbook.xlsx.writeBuffer({ zip: { compression: "STORE" } });
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) {
    const outputBytes = new Uint8Array(bytes.byteLength);
    outputBytes.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    return outputBytes.buffer;
  }
  throw new Error("We couldn't prepare the merged Excel file.");
}

export function similarityThreshold(sensitivity: FuzzySensitivity): number {
  return sensitivity === "strict" ? 0.9 : sensitivity === "loose" ? 0.72 : 0.82;
}

export function similarity(left: string, right: string): number {
  if (left === right) return 1;
  const longest = Math.max(left.length, right.length);
  if (longest === 0) return 1;
  if (Math.abs(left.length - right.length) >= longest) return 0;

  let previous = Array.from({ length: right.length + 1 }, (_value, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      current[column] = Math.min(
        (current[column - 1] ?? Number.POSITIVE_INFINITY) + 1,
        (previous[column] ?? Number.POSITIVE_INFINITY) + 1,
        (previous[column - 1] ?? Number.POSITIVE_INFINITY) + cost,
      );
    }
    previous = current;
  }
  return 1 - (previous[right.length] ?? longest) / longest;
}

function findBestFuzzyMatch(
  key: string,
  candidates: readonly string[],
  used: ReadonlySet<number>,
  threshold: number,
): number | undefined {
  if (key.length > MAX_FUZZY_KEY_LENGTH) {
    throw new Error(`Fuzzy matching needs key values of ${MAX_FUZZY_KEY_LENGTH} characters or fewer. Use exact matching or choose a shorter key.`);
  }
  let bestIndex: number | undefined;
  let bestScore = threshold;
  candidates.forEach((candidate, index) => {
    if (!candidate || used.has(index)) return;
    if (candidate.length > MAX_FUZZY_KEY_LENGTH) {
      throw new Error(`Fuzzy matching needs key values of ${MAX_FUZZY_KEY_LENGTH} characters or fewer. Use exact matching or choose a shorter key.`);
    }
    const longest = Math.max(key.length, candidate.length);
    const maxDistance = Math.floor((1 - bestScore) * longest + 1e-9);
    const distance = levenshteinDistanceAtMost(key, candidate, maxDistance);
    if (distance === undefined) return;
    const score = 1 - distance / longest;
    if (bestIndex === undefined || score > bestScore) {
      bestIndex = index;
      bestScore = score;
    }
  });
  return bestIndex;
}

function levenshteinDistanceAtMost(left: string, right: string, limit: number): number | undefined {
  if (Math.abs(left.length - right.length) > limit) return undefined;
  const outsideBand = limit + 1;
  let previous = Array.from({ length: right.length + 1 }, (_value, index) =>
    index <= limit ? index : outsideBand,
  );

  for (let row = 1; row <= left.length; row += 1) {
    const current = Array.from({ length: right.length + 1 }, () => outsideBand);
    if (row <= limit) current[0] = row;
    const start = Math.max(1, row - limit);
    const end = Math.min(right.length, row + limit);
    let rowMinimum = outsideBand;
    for (let column = start; column <= end; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      current[column] = Math.min(
        (current[column - 1] ?? outsideBand) + 1,
        (previous[column] ?? outsideBand) + 1,
        (previous[column - 1] ?? outsideBand) + cost,
      );
      rowMinimum = Math.min(rowMinimum, current[column] ?? outsideBand);
    }
    if (rowMinimum > limit) return undefined;
    previous = current;
  }
  const distance = previous[right.length];
  return distance !== undefined && distance <= limit ? distance : undefined;
}

function makeOutputHeaders(headersA: readonly string[], headersB: readonly string[], keyB: number): string[] {
  const used = new Set<string>();
  const addUnique = (name: string) => {
    let result = name;
    let suffix = 2;
    while (used.has(result.toLocaleLowerCase("en"))) result = `${name} (${suffix++})`;
    used.add(result.toLocaleLowerCase("en"));
    return result;
  };
  return [
    ...headersA.map(addUnique),
    ...headersB.filter((_header, index) => index !== keyB).map((header) => addUnique(`B: ${header}`)),
    addUnique("Match type"),
    addUnique("Match score"),
  ];
}

function makeOutputRow(
  rowA: readonly CellValue[],
  rowB: readonly CellValue[],
  aColumnCount: number,
  bColumns: readonly number[],
  outputColumnCount: number,
  matchType: string,
  score: number | undefined,
): CellValue[] {
  const row: CellValue[] = Array.from(
    { length: aColumnCount },
    (_value, index) => outputCell(rowA[index] ?? null),
  );
  for (const index of bColumns) row.push(outputCell(rowB[index] ?? null));
  row.push(matchType, score === undefined ? "" : `${Math.round(score * 100)}%`);
  while (row.length < outputColumnCount) row.push(null);
  return row;
}

function outputCell(value: CellValue): CellValue {
  if (value !== null && typeof value === "object" && !(value instanceof Date) && "formula" in value) {
    return value.result ?? `=${value.formula}`;
  }
  return value;
}

import ExcelJS from "exceljs";
import { displayCell, dropTrailingTotalRows, findHeaderRow, normalizeHeaders, parseDate, type CellValue } from "../excel-formatter/logic";
import { getDatasetType, type DatasetType } from "./datasets";

export const MAX_ROWS = 50_000;
export const MAX_CHARTS = 8;

/* ───────────────────────── Data ───────────────────────── */

/** Column-major table with every cell pre-parsed once. */
export type Dataset = {
  sheetName: string;
  headerRow: number;
  headers: string[];
  rowCount: number;
  /** text[column][row], trimmed display text. */
  text: string[][];
  /** num[column][row], number or null. */
  num: (number | null)[][];
  /** day[column][row], ISO date (YYYY-MM-DD) or null. */
  day: (string | null)[][];
  /** Symbols seen in each column's raw text. */
  symbols: { currency: "" | "₹" | "$" | "€" | "£"; percent: boolean }[];
};

const TIME_SUFFIX = /^(\d{1,4}[/-]\d{1,2}[/-]\d{1,4}|\d{1,2}-[A-Za-z]{3}-\d{2,4})[ T]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?(Z|\s?[AaPp][Mm])?$/;

export function toNumber(value: CellValue): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean" || value === null || value === undefined || value instanceof Date) return null;
  const text = displayCell(value).trim();
  if (!text) return null;
  let cleaned = text.replace(/[₹$€£,\s]|^(rs\.?|inr|usd)\s*/gi, "").replace(/%$/, "");
  let negative = false;
  if (/^\(.*\)$/.test(cleaned)) {
    negative = true;
    cleaned = cleaned.slice(1, -1);
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(cleaned)) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? (negative ? -number : number) : null;
}

export function toDay(value: CellValue, monthFirst = false): string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  if (typeof value !== "string") return null;
  let text = value.trim();
  if (!text) return null;
  if (TIME_SUFFIX.test(text)) text = text.split(/[ T]/)[0];
  const parsed = parseDate(text, monthFirst);
  if (parsed) return parsed.toISOString().slice(0, 10);
  const monthYear = /^([A-Za-z]{3,9})[ -](\d{4})$/.exec(text);
  if (monthYear) {
    const month = new Date(`${monthYear[1]} 1, 2000`).getMonth();
    if (!Number.isNaN(month)) return `${monthYear[2]}-${String(month + 1).padStart(2, "0")}-01`;
  }
  return null;
}

/** Prefers "North" over "north" and "NORTH" when both are equally common. */
function spellingScore(value: string): number {
  const startsUpper = /^\p{Lu}/u.test(value);
  const allUpper = value === value.toUpperCase() && /\p{L}/u.test(value);
  return (startsUpper ? 2 : 0) - (allUpper && value.length > 3 ? 1 : 0);
}

export function datasetFromRows(rows: CellValue[][], sheetName: string, monthFirst = false): Dataset {
  if (rows.length === 0 || rows.every((row) => row.every((cell) => displayCell(cell).trim() === ""))) {
    throw new Error("This file is empty. Choose a spreadsheet with a header row and some data.");
  }
  const headerRow = findHeaderRow(rows);
  const rawHeaders = rows[headerRow - 1] ?? [];
  // Trailing "Total" rows would be counted twice, so they are left out.
  const dataRows = dropTrailingTotalRows(rows.slice(headerRow).filter((row) => row.some((cell) => displayCell(cell).trim() !== "")), displayCell).rows;
  if (dataRows.length === 0) throw new Error("We found a header row but no data under it. Add some rows and try again.");
  if (dataRows.length > MAX_ROWS) throw new Error(`This file has ${dataRows.length.toLocaleString()} rows. The limit is 50,000.`);
  const columnCount = dataRows.reduce((count, row) => Math.max(count, row.length), rawHeaders.length);
  const headers = normalizeHeaders(Array.from({ length: columnCount }, (_value, index) => rawHeaders[index] ?? null));
  const text: string[][] = headers.map(() => new Array(dataRows.length));
  const num: (number | null)[][] = headers.map(() => new Array(dataRows.length));
  const day: (string | null)[][] = headers.map(() => new Array(dataRows.length));
  const symbols = headers.map(() => ({ currency: "" as Dataset["symbols"][number]["currency"], percent: false }));
  dataRows.forEach((row, rowIndex) => {
    for (let column = 0; column < columnCount; column += 1) {
      const value = row[column] ?? null;
      const shown = value instanceof Date ? value.toISOString().slice(0, 10) : displayCell(value).replace(/\s+/g, " ").trim();
      text[column][rowIndex] = shown;
      num[column][rowIndex] = value instanceof Date ? null : toNumber(value);
      day[column][rowIndex] = toDay(value, monthFirst);
      if (!symbols[column].currency && typeof value === "string") {
        const symbol = /₹|\brs\.?\s|\binr\b/i.test(value) ? "₹" : /\$/.test(value) ? "$" : /€/.test(value) ? "€" : /£/.test(value) ? "£" : "";
        if (symbol) symbols[column].currency = symbol;
      }
      if (!symbols[column].percent && typeof value === "string" && /%\s*$/.test(value)) symbols[column].percent = true;
    }
  });
  // Treat "north", "North" and "NORTH" as one value: use the most common spelling.
  for (const column of text) {
    const forms = new Map<string, Map<string, number>>();
    for (const value of column) {
      if (!value) continue;
      const key = value.toLowerCase();
      const counts = forms.get(key) ?? new Map<string, number>();
      counts.set(value, (counts.get(value) ?? 0) + 1);
      forms.set(key, counts);
    }
    const canonical = new Map<string, string>();
    for (const [key, counts] of forms) {
      if (counts.size > 1) canonical.set(key, [...counts.entries()].sort((a, b) => b[1] - a[1] || spellingScore(b[0]) - spellingScore(a[0]) || a[0].localeCompare(b[0]))[0][0]);
    }
    if (canonical.size === 0) continue;
    for (let row = 0; row < column.length; row += 1) {
      const replacement = column[row] && canonical.get(column[row].toLowerCase());
      if (replacement) column[row] = replacement;
    }
  }
  return { sheetName, headerRow, headers, rowCount: dataRows.length, text, num, day, symbols };
}

/* ───────────────────────── Profiling ───────────────────────── */

export type ColumnKind = "date" | "measure" | "category" | "label" | "id" | "text" | "empty";
export const COLUMN_KIND_LABELS: Record<ColumnKind, string> = {
  date: "Date",
  measure: "Number",
  category: "Category",
  label: "Name",
  id: "ID (ignored)",
  text: "Long text (ignored)",
  empty: "Empty (ignored)",
};

export type ValueFormat = { currency: "" | "₹" | "$" | "€" | "£"; percent: boolean; integer: boolean };

export type ColumnProfile = {
  index: number;
  name: string;
  kind: ColumnKind;
  filled: number;
  distinct: number;
  format: ValueFormat;
  /** Most common values (categories), up to 8. */
  top: { value: string; count: number }[];
  min?: number;
  max?: number;
  firstDay?: string;
  lastDay?: string;
};

const ID_HINT = /(^|\b|_)(id|code|no|num|number|sku|pin|zip|postal|phone|mobile|contact|pan|gstin?|aadhaa?r|account|acc|ref|reference|uuid|serial|roll|rank|ranking|position|s\.? ?no|sr\.? ?no|sl\.? ?no)($|\b|_)|#/i;
const DATE_HINT = /date|time|day|month|created|updated|joined|joining|doj|dob|deadline|due|period|when|timestamp/i;
const YEAR_HINT = /^(year|fy|yr|financial year|batch)$/i;
const CURRENCY_HINT = /₹|\$|€|£|\binr\b|\busd\b|\brs\b|revenue|amount|price|cost|salary|ctc|sales|value|budget|spend|profit|income|expense|fee|paid|balance|turnover|outstanding|market cap|valuation/i;
const PERCENT_HINT = /%|percent|pct|rate|ratio|share|margin|ctr|growth|bounce/i;
const BOOLEAN_VALUES = new Set(["yes", "no", "y", "n", "true", "false"]);

export function profileColumn(data: Dataset, index: number, forced?: ColumnKind): ColumnProfile {
  const name = data.headers[index];
  const text = data.text[index];
  const counts = new Map<string, number>();
  let filled = 0;
  let numbers = 0;
  let integers = 0;
  let days = 0;
  let totalLength = 0;
  let min = Infinity;
  let max = -Infinity;
  let firstDay = "";
  let lastDay = "";
  for (let row = 0; row < data.rowCount; row += 1) {
    const value = text[row];
    if (!value) continue;
    filled += 1;
    totalLength += value.length;
    counts.set(value, (counts.get(value) ?? 0) + 1);
    const number = data.num[index][row];
    if (number !== null) {
      numbers += 1;
      if (Number.isInteger(number)) integers += 1;
      if (number < min) min = number;
      if (number > max) max = number;
    }
    const day = data.day[index][row];
    if (day) {
      days += 1;
      if (!firstDay || day < firstDay) firstDay = day;
      if (!lastDay || day > lastDay) lastDay = day;
    }
  }
  const distinct = counts.size;
  const percent = data.symbols[index].percent || (PERCENT_HINT.test(name) && max <= 100);
  const format: ValueFormat = {
    currency: percent ? "" : data.symbols[index].currency || (CURRENCY_HINT.test(name) && !/qty|quantity|units|count/i.test(name) && /revenue|amount|price|cost|salary|ctc|sales|budget|spend|profit|income|expense|fee|paid|balance|turnover|outstanding|valuation|market cap|₹|inr|rs\b/i.test(name) ? (/\$|usd/i.test(name) ? "$" : "₹") : ""),
    percent,
    integer: numbers > 0 && integers === numbers,
  };
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([value, count]) => ({ value, count }));
  const base = { index, name, filled, distinct, format, top, ...(numbers ? { min, max } : {}), ...(days ? { firstDay, lastDay } : {}) };
  if (forced) return { ...base, kind: forced };
  if (filled === 0) return { ...base, kind: "empty" };

  const numberShare = numbers / filled;
  const dayShare = days / filled;
  const uniqueShare = distinct / filled;
  const averageLength = totalLength / filled;
  const lowerValues = [...counts.keys()].map((value) => value.toLowerCase());

  let kind: ColumnKind;
  if (dayShare >= 0.8 && (numberShare < 0.5 || DATE_HINT.test(name))) kind = "date";
  else if (distinct <= 2 && lowerValues.every((value) => BOOLEAN_VALUES.has(value))) kind = "category";
  else if (numberShare >= 0.9) {
    if (ID_HINT.test(name) && !CURRENCY_HINT.test(name)) kind = "id";
    else if (YEAR_HINT.test(name) || (format.integer && min >= 1900 && max <= 2100 && distinct <= 60 && /year|yr|fy|batch/i.test(name))) kind = "category";
    else if (format.integer && distinct <= 12 && max <= 12 && /rating|stars|score|level|grade|priority|class|semester/i.test(name)) kind = "category";
    else kind = "measure";
  } else if (ID_HINT.test(name) && uniqueShare > 0.6) kind = "id";
  else if (averageLength > 60) kind = "text";
  else if (distinct <= 2 && filled > 2) kind = "category";
  else if (distinct <= 60 || (uniqueShare <= 0.3 && distinct <= 300)) kind = "category";
  else if (uniqueShare >= 0.7 && averageLength <= 60) kind = /@/.test(text.find(Boolean) ?? "") ? "id" : "label";
  else kind = "category";
  return { ...base, kind };
}

export function profileDataset(data: Dataset, overrides: Record<number, ColumnKind> = {}): ColumnProfile[] {
  return data.headers.map((_header, index) => profileColumn(data, index, overrides[index]));
}

/* ───────────────────────── Filters ───────────────────────── */

export type Filters = { dateColumn: number; from: string; to: string; column: number; value: string };
export const NO_FILTERS: Filters = { dateColumn: -1, from: "", to: "", column: -1, value: "" };

export function filterRows(data: Dataset, filters: Filters): number[] {
  const rows: number[] = [];
  for (let row = 0; row < data.rowCount; row += 1) {
    if (filters.dateColumn >= 0 && (filters.from || filters.to)) {
      const day = data.day[filters.dateColumn][row];
      if (!day || (filters.from && day < filters.from) || (filters.to && day > filters.to)) continue;
    }
    if (filters.column >= 0 && filters.value && data.text[filters.column][row] !== filters.value) continue;
    rows.push(row);
  }
  return rows;
}

/* ───────────────────────── Aggregation ───────────────────────── */

export type Aggregate = "count" | "sum" | "avg" | "min" | "max" | "distinct";
export const AGGREGATE_LABELS: Record<Aggregate, string> = { count: "Count", sum: "Total", avg: "Average", min: "Lowest", max: "Highest", distinct: "Unique" };
export type Grain = "day" | "week" | "month" | "quarter" | "year";

const AVERAGE_HINT = /rating|score|nps|percent|%|rate|ratio|age|salary|ctc|price|marks|probability|duration|tenure|experience|cgpa|gpa|margin|growth|bounce|time|stars|satisfaction/i;

export function defaultAggregate(profile: ColumnProfile): Aggregate {
  return AVERAGE_HINT.test(profile.name) || profile.format.percent ? "avg" : "sum";
}

type Accumulator = { count: number; sum: number; min: number; max: number; values?: Set<string> };

function accumulate(accumulators: Map<string, Accumulator>, key: string, value: number | null, distinctValue?: string): void {
  let entry = accumulators.get(key);
  if (!entry) {
    entry = { count: 0, sum: 0, min: Infinity, max: -Infinity };
    accumulators.set(key, entry);
  }
  if (distinctValue !== undefined) {
    entry.values ??= new Set();
    if (distinctValue) entry.values.add(distinctValue);
    entry.count += 1;
    return;
  }
  if (value === null) {
    if (Number.isNaN(entry.sum)) entry.sum = 0;
    return;
  }
  entry.count += 1;
  entry.sum += value;
  if (value < entry.min) entry.min = value;
  if (value > entry.max) entry.max = value;
}

function finish(entry: Accumulator, aggregate: Aggregate): number {
  switch (aggregate) {
    case "count": return entry.count;
    case "distinct": return entry.values?.size ?? 0;
    case "sum": return round(entry.sum);
    case "avg": return entry.count ? round(entry.sum / entry.count) : 0;
    case "min": return entry.count ? entry.min : 0;
    case "max": return entry.count ? entry.max : 0;
  }
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function aggregateRows(data: Dataset, rows: number[], measure: number, aggregate: Aggregate): number {
  const map = new Map<string, Accumulator>();
  for (const row of rows) {
    if (aggregate === "count") accumulate(map, "all", 1);
    else if (aggregate === "distinct") accumulate(map, "all", null, data.text[measure][row]);
    else accumulate(map, "all", data.num[measure][row]);
  }
  const entry = map.get("all");
  return entry ? finish(entry, aggregate) : 0;
}

export type Point = { name: string; value: number };

/** Groups by a column. Rows with an empty group become "(blank)". Sorted by value, largest first. */
export function groupBy(data: Dataset, rows: number[], dimension: number, measure: number, aggregate: Aggregate, limit: number, otherLabel = "Other"): Point[] {
  const map = new Map<string, Accumulator>();
  for (const row of rows) {
    const key = data.text[dimension][row] || "(blank)";
    if (aggregate === "count") accumulate(map, key, 1);
    else if (aggregate === "distinct") accumulate(map, key, null, data.text[measure][row]);
    else accumulate(map, key, data.num[measure][row]);
  }
  const points = [...map.entries()].map(([name, entry]) => ({ name, value: finish(entry, aggregate), entry }));
  points.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  if (points.length <= limit) return points.map(({ name, value }) => ({ name, value }));
  const kept = points.slice(0, limit - 1).map(({ name, value }) => ({ name, value }));
  const rest = points.slice(limit - 1);
  const merged: Accumulator = { count: 0, sum: 0, min: Infinity, max: -Infinity, values: aggregate === "distinct" ? new Set() : undefined };
  for (const point of rest) {
    merged.count += point.entry.count;
    merged.sum += point.entry.sum;
    merged.min = Math.min(merged.min, point.entry.min);
    merged.max = Math.max(merged.max, point.entry.max);
    point.entry.values?.forEach((value) => merged.values!.add(value));
  }
  kept.push({ name: `${otherLabel} (${rest.length})`, value: finish(merged, aggregate) });
  return kept;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function chooseGrain(firstDay: string, lastDay: string): Grain {
  const days = (Date.parse(lastDay) - Date.parse(firstDay)) / 86_400_000;
  if (days <= 45) return "day";
  if (days <= 200) return "week";
  if (days <= 1100) return "month";
  if (days <= 2200) return "quarter";
  return "year";
}

export function periodKey(day: string, grain: Grain): string {
  const [year, month, date] = day.split("-").map(Number);
  if (grain === "day") return day;
  if (grain === "year") return `${year}`;
  if (grain === "quarter") return `${year}-Q${Math.floor((month - 1) / 3) + 1}`;
  if (grain === "month") return `${year}-${String(month).padStart(2, "0")}`;
  const utc = Date.UTC(year, month - 1, date);
  const monday = new Date(utc - ((new Date(utc).getUTCDay() + 6) % 7) * 86_400_000);
  return monday.toISOString().slice(0, 10);
}

export function periodLabel(key: string, grain: Grain): string {
  if (grain === "year") return key;
  if (grain === "quarter") return key.replace("-", " ");
  const [year, month, date] = key.split("-").map(Number);
  if (grain === "month") return `${MONTHS[month - 1]} ${year}`;
  return `${date} ${MONTHS[month - 1]}${grain === "week" ? "" : ` ${String(year).slice(2)}`}`;
}

function nextKey(key: string, grain: Grain): string {
  if (grain === "year") return String(Number(key) + 1);
  if (grain === "quarter") {
    const [year, quarter] = key.split("-Q").map(Number);
    return quarter === 4 ? `${year + 1}-Q1` : `${year}-Q${quarter + 1}`;
  }
  if (grain === "month") {
    const [year, month] = key.split("-").map(Number);
    return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
  }
  const next = new Date(Date.parse(`${key}T00:00:00Z`) + (grain === "week" ? 7 : 1) * 86_400_000);
  return next.toISOString().slice(0, 10);
}

/** Values over time with empty periods filled in (up to 400 periods). */
export function timeSeries(data: Dataset, rows: number[], dateColumn: number, measure: number, aggregate: Aggregate, grain: Grain): (Point & { key: string })[] {
  const map = new Map<string, Accumulator>();
  for (const row of rows) {
    const day = data.day[dateColumn][row];
    if (!day) continue;
    const key = periodKey(day, grain);
    if (aggregate === "count") accumulate(map, key, 1);
    else if (aggregate === "distinct") accumulate(map, key, null, data.text[measure][row]);
    else accumulate(map, key, data.num[measure][row]);
  }
  const keys = [...map.keys()].sort();
  if (keys.length === 0) return [];
  const series: (Point & { key: string })[] = [];
  for (let key = keys[0], steps = 0; key <= keys[keys.length - 1] && steps < 400; key = nextKey(key, grain), steps += 1) {
    const entry = map.get(key);
    series.push({ key, name: periodLabel(key, grain), value: entry ? finish(entry, aggregate) : 0 });
  }
  return series;
}

/** Equal-width bins with readable edges. */
export function histogram(data: Dataset, rows: number[], measure: number, binCount = 10, format?: ValueFormat): Point[] {
  const values = rows.map((row) => data.num[measure][row]).filter((value): value is number => value !== null);
  if (values.length === 0) return [];
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (min === max) return [{ name: compactNumber(min, format), value: values.length }];
  const rawStep = (max - min) / binCount;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rawStep) ?? rawStep;
  const start = Math.floor(min / step) * step;
  const bins = Math.max(1, Math.ceil((max - start) / step + 1e-9));
  const counts = new Array(bins).fill(0);
  for (const value of values) counts[Math.min(bins - 1, Math.floor((value - start) / step))] += 1;
  return counts.map((count, index) => ({ name: `${compactNumber(start + index * step, format)}–${compactNumber(start + (index + 1) * step, format)}`, value: count }));
}

export function correlation(data: Dataset, rows: number[], a: number, b: number): number {
  let n = 0;
  let sumA = 0;
  let sumB = 0;
  let sumAA = 0;
  let sumBB = 0;
  let sumAB = 0;
  for (const row of rows) {
    const x = data.num[a][row];
    const y = data.num[b][row];
    if (x === null || y === null) continue;
    n += 1;
    sumA += x;
    sumB += y;
    sumAA += x * x;
    sumBB += y * y;
    sumAB += x * y;
  }
  if (n < 5) return 0;
  const denominator = Math.sqrt((n * sumAA - sumA * sumA) * (n * sumBB - sumB * sumB));
  return denominator ? (n * sumAB - sumA * sumB) / denominator : 0;
}

export function scatterPoints(data: Dataset, rows: number[], a: number, b: number, labelColumn: number, limit = 1500): { x: number; y: number; name: string }[] {
  const points: { x: number; y: number; name: string }[] = [];
  const step = Math.max(1, Math.ceil(rows.length / limit));
  for (let index = 0; index < rows.length; index += step) {
    const row = rows[index];
    const x = data.num[a][row];
    const y = data.num[b][row];
    if (x === null || y === null) continue;
    points.push({ x, y, name: labelColumn >= 0 ? data.text[labelColumn][row] : `Row ${row + 1}` });
  }
  return points;
}

export type Pivot = { rows: string[]; columns: string[]; cells: number[][] };

export function pivot(data: Dataset, rows: number[], rowDimension: number, columnDimension: number, measure: number, aggregate: Aggregate, limit = 10): Pivot {
  const rowNames = groupBy(data, rows, rowDimension, measure, aggregate === "distinct" ? "count" : aggregate, 1e9).slice(0, limit).map((point) => point.name);
  const columnNames = groupBy(data, rows, columnDimension, measure, aggregate === "distinct" ? "count" : aggregate, 1e9).slice(0, 8).map((point) => point.name);
  const rowIndex = new Map(rowNames.map((name, index) => [name, index]));
  const columnIndex = new Map(columnNames.map((name, index) => [name, index]));
  const accumulators = rowNames.map(() => columnNames.map(() => new Map<string, Accumulator>()));
  for (const row of rows) {
    const r = rowIndex.get(data.text[rowDimension][row] || "(blank)");
    const c = columnIndex.get(data.text[columnDimension][row] || "(blank)");
    if (r === undefined || c === undefined) continue;
    const map = accumulators[r][c];
    if (aggregate === "count") accumulate(map, "v", 1);
    else if (aggregate === "distinct") accumulate(map, "v", null, data.text[measure][row]);
    else accumulate(map, "v", data.num[measure][row]);
  }
  return { rows: rowNames, columns: columnNames, cells: accumulators.map((line) => line.map((map) => (map.get("v") ? finish(map.get("v")!, aggregate) : 0))) };
}

/* ───────────────────────── Formatting ───────────────────────── */

export function compactNumber(value: number, format?: ValueFormat): string {
  const indian = format?.currency === "₹";
  const abs = Math.abs(value);
  let text: string;
  if (indian && abs >= 1e7) text = `${trim(value / 1e7)} Cr`;
  else if (indian && abs >= 1e5) text = `${trim(value / 1e5)} L`;
  else if (abs >= 1e9) text = `${trim(value / 1e9)}B`;
  else if (abs >= 1e6) text = `${trim(value / 1e6)}M`;
  else if (abs >= 1e4) text = `${trim(value / 1e3)}K`;
  else text = Number.isInteger(value) ? value.toLocaleString(indian ? "en-IN" : "en-US") : trim(value);
  if (format?.percent) return `${text}%`;
  return format?.currency ? `${format.currency}${text}` : text;
}

function trim(value: number): string {
  return (Math.round(value * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
}

export function fullNumber(value: number, format?: ValueFormat): string {
  const text = value.toLocaleString(format?.currency === "₹" ? "en-IN" : "en-US", { maximumFractionDigits: 2 });
  if (format?.percent) return `${text}%`;
  return format?.currency ? `${format.currency}${text}` : text;
}

/* ───────────────────────── Recommendations ───────────────────────── */

export type ChartKind = "trend" | "bar" | "donut" | "ranking" | "histogram" | "scatter" | "pivot";
export const CHART_KIND_LABELS: Record<ChartKind, string> = {
  trend: "Trend over time",
  bar: "Compare groups",
  donut: "Share of total",
  ranking: "Top items",
  histogram: "Spread of values",
  scatter: "Relationship",
  pivot: "Table by two groups",
};

export type ChartSpec = {
  id: string;
  kind: ChartKind;
  /** Category (bar, donut, pivot rows), date (trend), label (ranking) or first number (scatter, histogram). */
  dimension: number;
  /** Second category for pivot, second number for scatter. */
  secondary: number;
  /** Number column, or -1 to count rows. */
  measure: number;
  aggregate: Aggregate;
  grain?: Grain;
  why: string;
};

export type Kpi = { label: string; value: number; format?: ValueFormat; hint: string };

function rank(profiles: ColumnProfile[], patterns: RegExp[]): ColumnProfile[] {
  const score = (profile: ColumnProfile) => {
    const position = patterns.findIndex((pattern) => pattern.test(profile.name));
    return position === -1 ? patterns.length + profile.index / 1000 : position + profile.index / 1000;
  };
  return [...profiles].sort((a, b) => score(a) - score(b));
}

export function rankedColumns(profiles: ColumnProfile[], type: DatasetType) {
  const measures = rank(profiles.filter((profile) => profile.kind === "measure"), type.measures);
  const categories = rank(
    profiles.filter((profile) => profile.kind === "category" && profile.distinct >= 2),
    type.dimensions,
  ).sort((a, b) => {
    const preferred = (profile: ColumnProfile) => type.dimensions.findIndex((pattern) => pattern.test(profile.name));
    const pa = preferred(a);
    const pb = preferred(b);
    if (pa !== -1 || pb !== -1) return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
    const fit = (profile: ColumnProfile) => Math.abs(Math.log(profile.distinct / 6));
    return fit(a) - fit(b);
  });
  const dates = rank(profiles.filter((profile) => profile.kind === "date"), [/order|invoice|transaction|created|date/i]);
  const labels = profiles.filter((profile) => profile.kind === "label");
  return { measures, categories, dates, labels };
}

export function recommendKpis(data: Dataset, profiles: ColumnProfile[], typeId: string, rows: number[]): Kpi[] {
  const type = getDatasetType(typeId);
  const { measures, categories, dates, labels } = rankedColumns(profiles, type);
  const kpis: Kpi[] = [{ label: type.records[0].toUpperCase() + type.records.slice(1), value: rows.length, hint: "Number of rows" }];
  for (const measure of measures.slice(0, 3)) {
    const aggregate = defaultAggregate(measure);
    kpis.push({ label: `${AGGREGATE_LABELS[aggregate]} ${measure.name}`, value: aggregateRows(data, rows, measure.index, aggregate), format: measure.format, hint: `${AGGREGATE_LABELS[aggregate]} of the ${measure.name} column` });
  }
  const distinctColumn = (type.distinct && [...categories, ...labels].find((profile) => type.distinct!.match.test(profile.name))) || null;
  if (distinctColumn && kpis.length < 5) {
    kpis.push({ label: type.distinct!.label, value: aggregateRows(data, rows, distinctColumn.index, "distinct"), hint: `Different values in ${distinctColumn.name}` });
  } else if (kpis.length < 4 && categories[0]) {
    kpis.push({ label: `${categories[0].name} groups`, value: aggregateRows(data, rows, categories[0].index, "distinct"), hint: `Different values in ${categories[0].name}` });
  }
  if (kpis.length < 5 && !type.snapshot && dates[0]?.firstDay) {
    const days = Math.round((Date.parse(dates[0].lastDay!) - Date.parse(dates[0].firstDay)) / 86_400_000) + 1;
    kpis.push({ label: "Days covered", value: days, hint: `From the ${dates[0].name} column` });
  }
  return kpis.slice(0, 5);
}

export function recommendCharts(data: Dataset, profiles: ColumnProfile[], typeId: string, rows: number[]): ChartSpec[] {
  const type = getDatasetType(typeId);
  const { measures, categories, dates, labels } = rankedColumns(profiles, type);
  const charts: ChartSpec[] = [];
  const add = (spec: Omit<ChartSpec, "id">) => {
    const id = `${spec.kind}-${spec.dimension}-${spec.secondary}-${spec.measure}`;
    if (!charts.some((chart) => chart.id === id)) charts.push({ ...spec, id });
  };
  const primary = measures[0];
  const measureOf = (profile?: ColumnProfile) => (profile ? { measure: profile.index, aggregate: defaultAggregate(profile) } : { measure: -1, aggregate: "count" as Aggregate });
  const words = (profile?: ColumnProfile) => (profile ? `${AGGREGATE_LABELS[defaultAggregate(profile)].toLowerCase()} ${profile.name}` : type.records);

  const date = dates[0];
  if (date?.firstDay && date.lastDay && date.firstDay !== date.lastDay) {
    const grain = chooseGrain(date.firstDay, date.lastDay);
    if (type.snapshot) {
      add({ kind: "trend", dimension: date.index, secondary: -1, measure: -1, aggregate: "count", grain, why: `How many ${type.records} by ${date.name}, per ${grain}.` });
    } else {
      add({ kind: "trend", dimension: date.index, secondary: -1, ...measureOf(primary), grain, why: `${date.name} spans ${periodLabel(periodKey(date.firstDay, "month"), "month")} to ${periodLabel(periodKey(date.lastDay, "month"), "month")}, so here is ${words(primary)} by ${grain}.` });
    }
    if (primary && !type.snapshot) add({ kind: "trend", dimension: date.index, secondary: -1, measure: -1, aggregate: "count", grain, why: `How many ${type.records} each ${grain}.` });
  }

  for (const category of categories.slice(0, 3)) {
    add({ kind: "bar", dimension: category.index, secondary: -1, ...measureOf(primary), why: `${category.name} has ${category.distinct} groups; this compares ${words(primary)} across them.` });
  }

  const shareColumn = categories.find((category) => category.distinct >= 2 && category.distinct <= 6) ?? categories.find((category) => category.distinct <= 12);
  if (shareColumn) {
    add({ kind: "donut", dimension: shareColumn.index, secondary: -1, measure: -1, aggregate: "count", why: `Share of ${type.records} by ${shareColumn.name} (${shareColumn.distinct} groups).` });
  }

  const label = labels[0];
  if (label && primary) {
    add({ kind: "ranking", dimension: label.index, secondary: -1, measure: primary.index, aggregate: defaultAggregate(primary), why: `The ${label.name} values with the highest ${primary.name}.` });
  }

  if (primary && primary.distinct > 10) {
    add({ kind: "histogram", dimension: primary.index, secondary: -1, measure: primary.index, aggregate: "count", why: `How ${primary.name} values are spread: where most ${type.records} fall.` });
  }

  let bestPair: [ColumnProfile, ColumnProfile, number] | null = null;
  for (let i = 0; i < Math.min(measures.length, 6); i += 1) {
    for (let j = i + 1; j < Math.min(measures.length, 6); j += 1) {
      const r = correlation(data, rows, measures[i].index, measures[j].index);
      if (Math.abs(r) >= 0.3 && (!bestPair || Math.abs(r) > Math.abs(bestPair[2]))) bestPair = [measures[i], measures[j], r];
    }
  }
  if (bestPair) {
    const strength = Math.abs(bestPair[2]) >= 0.7 ? "strongly" : "partly";
    add({ kind: "scatter", dimension: bestPair[0].index, secondary: bestPair[1].index, measure: -1, aggregate: "count", why: `${bestPair[1].name} ${strength} moves ${bestPair[2] > 0 ? "with" : "against"} ${bestPair[0].name} (correlation ${bestPair[2].toFixed(2)}).` });
  }

  const small = categories.filter((category) => category.distinct <= 15);
  let pivotPair: ColumnProfile[] = [];
  for (let i = 0; i < small.length && pivotPair.length === 0; i += 1) {
    for (let j = i + 1; j < small.length; j += 1) {
      const table = pivot(data, rows, small[i].index, small[j].index, -1, "count");
      const cells = table.cells.flat();
      // Skip pairs where most combinations never happen (e.g. each product belongs to one category).
      if (cells.length && cells.filter((value) => value > 0).length / cells.length >= 0.5) {
        pivotPair = [small[i], small[j]];
        break;
      }
    }
  }
  if (pivotPair.length === 2) {
    add({ kind: "pivot", dimension: pivotPair[0].index, secondary: pivotPair[1].index, ...measureOf(primary), why: `${words(primary)} broken down by ${pivotPair[0].name} and ${pivotPair[1].name}.` });
  }

  if (charts.length === 0 && categories.length === 0 && measures.length === 0) return [];
  return charts.slice(0, MAX_CHARTS);
}

export function chartTitle(spec: ChartSpec, headers: string[]): string {
  const what = spec.measure >= 0 && spec.aggregate !== "count" ? `${AGGREGATE_LABELS[spec.aggregate]} ${headers[spec.measure]}` : "Count";
  switch (spec.kind) {
    case "trend": return `${what} over time`;
    case "bar": return `${what} by ${headers[spec.dimension]}`;
    case "donut": return `${headers[spec.dimension]} share`;
    case "ranking": return `Top ${headers[spec.dimension]} by ${headers[spec.measure] ?? "count"}`;
    case "histogram": return `Spread of ${headers[spec.dimension]}`;
    case "scatter": return `${headers[spec.secondary]} vs ${headers[spec.dimension]}`;
    case "pivot": return `${what} by ${headers[spec.dimension]} and ${headers[spec.secondary]}`;
  }
}

/* ───────────────────────── Chart data ───────────────────────── */

export type ChartData =
  | { kind: "trend"; points: (Point & { key: string })[] }
  | { kind: "bar" | "donut" | "ranking" | "histogram"; points: Point[] }
  | { kind: "scatter"; points: { x: number; y: number; name: string }[] }
  | { kind: "pivot"; pivot: Pivot };

export function chartData(data: Dataset, profiles: ColumnProfile[], spec: ChartSpec, rows: number[]): ChartData {
  switch (spec.kind) {
    case "trend": {
      const profile = profiles[spec.dimension];
      const grain = spec.grain ?? (profile.firstDay && profile.lastDay ? chooseGrain(profile.firstDay, profile.lastDay) : "month");
      return { kind: "trend", points: timeSeries(data, rows, spec.dimension, spec.measure, spec.aggregate, grain) };
    }
    case "bar": return { kind: "bar", points: groupBy(data, rows, spec.dimension, spec.measure, spec.aggregate, 12) };
    case "donut": return { kind: "donut", points: groupBy(data, rows, spec.dimension, spec.measure, spec.aggregate, 6) };
    case "ranking": return { kind: "ranking", points: groupBy(data, rows, spec.dimension, spec.measure, spec.aggregate, 1e9).slice(0, 10) };
    case "histogram": return { kind: "histogram", points: histogram(data, rows, spec.dimension, 10, profiles[spec.dimension]?.format) };
    case "scatter": {
      const label = profiles.find((profile) => profile.kind === "label");
      return { kind: "scatter", points: scatterPoints(data, rows, spec.dimension, spec.secondary, label?.index ?? -1) };
    }
    case "pivot": return { kind: "pivot", pivot: pivot(data, rows, spec.dimension, spec.secondary, spec.measure, spec.aggregate) };
  }
}

/* ───────────────────────── Excel report ───────────────────────── */

function sheetName(title: string, used: Set<string>): string {
  const base = title.replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 28) || "Chart";
  let name = base;
  for (let n = 2; used.has(name.toLowerCase()); n += 1) name = `${base.slice(0, 25)} ${n}`;
  used.add(name.toLowerCase());
  return name;
}

export async function makeReportWorkbook(data: Dataset, profiles: ColumnProfile[], typeId: string, kpis: Kpi[], charts: ChartSpec[], rows: number[]): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "GridUnfurl";
  const used = new Set<string>();
  const header = (row: ExcelJS.Row) => {
    row.font = { bold: true, color: { argb: "FFFFFFFF" } };
    row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
  };

  const summary = workbook.addWorksheet(sheetName("Summary", used));
  summary.columns = [{ width: 36 }, { width: 22 }, { width: 50 }];
  summary.addRow([`${getDatasetType(typeId).name} dashboard`]).font = { bold: true, size: 14 };
  summary.addRow([`${rows.length.toLocaleString()} of ${data.rowCount.toLocaleString()} rows included`]).font = { color: { argb: "FF64748B" } };
  summary.addRow([]);
  header(summary.addRow(["Key number", "Value", "How it's worked out"]));
  kpis.forEach((kpi) => summary.addRow([kpi.label, kpi.value, kpi.hint]).getCell(2).numFmt = Number.isInteger(kpi.value) ? "#,##0" : "#,##0.00");

  for (const spec of charts) {
    const title = chartTitle(spec, data.headers);
    const sheet = workbook.addWorksheet(sheetName(title, used));
    sheet.addRow([title]).font = { bold: true, size: 13 };
    sheet.addRow([spec.why]).font = { italic: true, color: { argb: "FF64748B" } };
    sheet.addRow([]);
    const result = chartData(data, profiles, spec, rows);
    if (result.kind === "pivot") {
      header(sheet.addRow([data.headers[spec.dimension], ...result.pivot.columns]));
      result.pivot.rows.forEach((name, index) => sheet.addRow([name, ...result.pivot.cells[index]]));
      sheet.columns = [{ width: 28 }, ...result.pivot.columns.map(() => ({ width: 16 }))];
    } else if (result.kind === "scatter") {
      header(sheet.addRow(["Name", data.headers[spec.dimension], data.headers[spec.secondary]]));
      result.points.forEach((point) => sheet.addRow([point.name, point.x, point.y]));
      sheet.columns = [{ width: 30 }, { width: 18 }, { width: 18 }];
    } else {
      const valueHeader = spec.kind === "histogram" ? "Rows" : spec.measure >= 0 && spec.aggregate !== "count" ? `${AGGREGATE_LABELS[spec.aggregate]} ${data.headers[spec.measure]}` : "Count";
      header(sheet.addRow([spec.kind === "trend" ? "Period" : spec.kind === "histogram" ? `${data.headers[spec.dimension]} range` : data.headers[spec.dimension], valueHeader]));
      result.points.forEach((point) => sheet.addRow([point.name, point.value]));
      sheet.columns = [{ width: 32 }, { width: 20 }];
    }
  }

  const columns = workbook.addWorksheet(sheetName("Columns", used));
  columns.columns = [{ width: 30 }, { width: 22 }, { width: 12 }, { width: 12 }, { width: 50 }];
  header(columns.addRow(["Column", "Read as", "Filled", "Different values", "Most common"]));
  profiles.forEach((profile) => columns.addRow([profile.name, COLUMN_KIND_LABELS[profile.kind], profile.filled, profile.distinct, profile.top.slice(0, 3).map((item) => `${item.value} (${item.count})`).join(", ")]));

  const bytes = await workbook.xlsx.writeBuffer();
  if (bytes instanceof ArrayBuffer) return bytes;
  const view = bytes as unknown as Uint8Array;
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer;
}

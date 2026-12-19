import ExcelJS from "exceljs";
import {
  displayCell,
  findHeaderRow,
  normalizeHeaders,
  parseDate,
  parseNumber,
  type CellValue,
} from "../excel-formatter/logic";

export const MAX_ROWS = 50_000;
export const NONE = -1;

export type Grouping = "day" | "week" | "month";

export type ActivityTable = {
  sheetName: string;
  headerRow: number;
  headers: string[];
  rows: CellValue[][];
};

export type Mapping = {
  person: number;
  date: number;
  type: number;
  outcome: number;
  value: number;
};

export type DashboardOptions = Mapping & {
  grouping: Grouping;
  monthFirst: boolean;
  /** Inclusive ISO dates (YYYY-MM-DD); empty means no limit. */
  from: string;
  to: string;
};

export type PersonStats = {
  name: string;
  total: number;
  byType: Record<string, number>;
  byOutcome: Record<string, number>;
  value: number;
  activeDays: number;
  firstDate: string;
  lastDate: string;
};

export type Period = { key: string; label: string; total: number; byPerson: Record<string, number> };

export type Dashboard = {
  total: number;
  people: PersonStats[];
  types: string[];
  outcomes: { name: string; count: number }[];
  periods: Period[];
  totalValue: number;
  hasValue: boolean;
  hasType: boolean;
  hasOutcome: boolean;
  firstDate: string;
  lastDate: string;
  activeDays: number;
  averagePerPersonDay: number;
  skipped: { noPerson: number; badDate: number; outsideRange: number };
  rows: { person: string; date: string; type: string; outcome: string; value: number | null }[];
};

export function tableFromRows(rows: CellValue[][], sheetName: string): ActivityTable {
  if (rows.length === 0 || rows.every((row) => row.every((cell) => displayCell(cell).trim() === ""))) {
    throw new Error("This file is empty. Choose a spreadsheet with a header row and some activity rows.");
  }
  const headerRow = findHeaderRow(rows);
  const rawHeaders = rows[headerRow - 1] ?? [];
  const dataRows = rows.slice(headerRow).filter((row) => row.some((cell) => displayCell(cell).trim() !== ""));
  if (dataRows.length === 0) throw new Error("We found a header row but no activity rows under it.");
  if (dataRows.length > MAX_ROWS) {
    throw new Error(`This file has ${dataRows.length.toLocaleString()} rows. The limit is 50,000.`);
  }
  const columnCount = dataRows.reduce((count, row) => Math.max(count, row.length), rawHeaders.length);
  const headers = normalizeHeaders(Array.from({ length: columnCount }, (_value, index) => rawHeaders[index] ?? null));
  return {
    sheetName,
    headerRow,
    headers,
    rows: dataRows.map((row) => Array.from({ length: columnCount }, (_value, index) => row[index] ?? null)),
  };
}

const GUESSES: Record<keyof Mapping, RegExp> = {
  person: /^(name|person|member|agent|owner|rep|sales ?rep|employee|staff|caller|assigned( to)?|executive|team member|user)$|caller|agent|owner|member|assigned/i,
  date: /^date$|date|day|when|time|created/i,
  type: /^(type|activity|activity type|channel|action|task)$|activity|channel|type/i,
  outcome: /outcome|result|status|disposition|response/i,
  value: /amount|value|revenue|deal|sales|₹|\$|price|points|score/i,
};

export function guessMapping(headers: string[]): Mapping {
  const used = new Set<number>();
  const pick = (key: keyof Mapping): number => {
    const index = headers.findIndex((header, position) => !used.has(position) && GUESSES[key].test(header.trim()));
    if (index !== -1) used.add(index);
    return index;
  };
  const date = pick("date");
  const person = pick("person");
  const outcome = pick("outcome");
  const type = pick("type");
  const value = pick("value");
  return { person: person === -1 ? 0 : person, date, type, outcome, value };
}

const TIME_SUFFIX = /^(\d{1,4}[/-]\d{1,2}[/-]\d{1,4}|\d{1,2}-[A-Za-z]{3}-\d{2,4})[ T]\d{1,2}:\d{2}(:\d{2})?(\s?[AaPp][Mm])?$/;

function toDate(value: CellValue, monthFirst: boolean): Date | undefined {
  if (typeof value === "string" && TIME_SUFFIX.test(value.trim())) {
    return parseDate(value.trim().split(/[ T]/)[0], monthFirst);
  }
  const date = parseDate(value, monthFirst);
  if (!date) return undefined;
  // Excel serials and ISO strings come back as UTC midnight; real Date cells may carry a time.
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${String(day).padStart(2, "0")} ${MONTHS[month - 1]} ${year}`;
}

export function periodOf(date: Date, grouping: Grouping): { key: string; label: string } {
  if (grouping === "day") {
    const key = isoDay(date);
    return { key, label: formatDay(key) };
  }
  if (grouping === "month") {
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    return { key, label: `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}` };
  }
  const monday = new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * 86_400_000);
  const key = isoDay(monday);
  return { key, label: `Week of ${formatDay(key)}` };
}

function cleanLabel(value: CellValue): string {
  return displayCell(value).replace(/\s+/g, " ").trim();
}

function titleCase(value: string): string {
  return value.replace(/\S+/g, (word) => (word === word.toUpperCase() && word.length <= 3 ? word : word[0].toUpperCase() + word.slice(1).toLowerCase()));
}

export function buildDashboard(table: ActivityTable, options: DashboardOptions): Dashboard {
  if (options.person < 0 || options.person >= table.headers.length) throw new Error("Choose the column that holds each person's name.");
  if (options.date < 0 || options.date >= table.headers.length) throw new Error("Choose the column that holds each activity's date.");
  if (options.from && options.to && options.from > options.to) throw new Error("The From date is after the To date.");

  const skipped = { noPerson: 0, badDate: 0, outsideRange: 0 };
  const peopleByKey = new Map<string, PersonStats & { days: Set<string> }>();
  const typeLabels = new Map<string, string>();
  const outcomeCounts = new Map<string, { name: string; count: number }>();
  const periods = new Map<string, Period>();
  const allDays = new Set<string>();
  const personDays = new Set<string>();
  const rows: Dashboard["rows"] = [];
  let totalValue = 0;
  let valueSeen = false;

  for (const row of table.rows) {
    const rawName = cleanLabel(row[options.person]);
    if (!rawName) { skipped.noPerson += 1; continue; }
    const date = toDate(row[options.date], options.monthFirst);
    if (!date) { skipped.badDate += 1; continue; }
    const day = isoDay(date);
    if ((options.from && day < options.from) || (options.to && day > options.to)) { skipped.outsideRange += 1; continue; }

    const personKey = rawName.toLowerCase();
    let person = peopleByKey.get(personKey);
    if (!person) {
      person = { name: titleCase(rawName), total: 0, byType: {}, byOutcome: {}, value: 0, activeDays: 0, firstDate: day, lastDate: day, days: new Set() };
      peopleByKey.set(personKey, person);
    }
    person.total += 1;
    person.days.add(day);
    if (day < person.firstDate) person.firstDate = day;
    if (day > person.lastDate) person.lastDate = day;

    let type = "";
    if (options.type !== NONE) {
      const raw = cleanLabel(row[options.type]);
      const key = raw.toLowerCase();
      if (!typeLabels.has(key)) typeLabels.set(key, raw ? titleCase(raw) : "Other");
      type = typeLabels.get(key)!;
      person.byType[type] = (person.byType[type] ?? 0) + 1;
    }
    let outcome = "";
    if (options.outcome !== NONE) {
      const raw = cleanLabel(row[options.outcome]);
      const key = raw.toLowerCase();
      const entry = outcomeCounts.get(key) ?? { name: raw ? titleCase(raw) : "No outcome", count: 0 };
      entry.count += 1;
      outcomeCounts.set(key, entry);
      outcome = entry.name;
      person.byOutcome[outcome] = (person.byOutcome[outcome] ?? 0) + 1;
    }
    let value: number | null = null;
    if (options.value !== NONE) {
      const parsed = parseNumber(row[options.value]);
      if (parsed !== undefined) {
        value = parsed;
        valueSeen = true;
        totalValue += parsed;
        person.value += parsed;
      }
    }

    const period = periodOf(date, options.grouping);
    const bucket = periods.get(period.key) ?? { key: period.key, label: period.label, total: 0, byPerson: {} };
    bucket.total += 1;
    bucket.byPerson[person.name] = (bucket.byPerson[person.name] ?? 0) + 1;
    periods.set(period.key, bucket);
    allDays.add(day);
    personDays.add(`${personKey}|${day}`);
    rows.push({ person: person.name, date: day, type, outcome, value });
  }

  if (rows.length === 0) {
    throw new Error(
      skipped.outsideRange > 0
        ? "No activities fall between the From and To dates. Widen the date range."
        : "No rows had both a name and a date we could read. Check the Person and Date columns.",
    );
  }

  const people = [...peopleByKey.values()]
    .map(({ days, ...stats }) => ({ ...stats, activeDays: days.size }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const sortedDays = [...allDays].sort();
  return {
    total: rows.length,
    people,
    types: [...new Set(typeLabels.values())].sort((a, b) => people.reduce((sum, person) => sum + (person.byType[b] ?? 0), 0) - people.reduce((sum, person) => sum + (person.byType[a] ?? 0), 0) || a.localeCompare(b)),
    outcomes: [...outcomeCounts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    periods: [...periods.values()].sort((a, b) => a.key.localeCompare(b.key)),
    totalValue: Math.round(totalValue * 100) / 100,
    hasValue: valueSeen,
    hasType: options.type !== NONE,
    hasOutcome: options.outcome !== NONE,
    firstDate: sortedDays[0],
    lastDate: sortedDays[sortedDays.length - 1],
    activeDays: sortedDays.length,
    averagePerPersonDay: Math.round((rows.length / personDays.size) * 10) / 10,
    skipped,
    rows,
  };
}

const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };

function styleHeader(row: ExcelJS.Row): void {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = HEADER_FILL;
  row.alignment = { vertical: "middle", wrapText: true };
}

function addTable(workbook: ExcelJS.Workbook, name: string, headers: string[], rows: (string | number | Date | null)[][], widths: number[]): ExcelJS.Worksheet {
  const sheet = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  styleHeader(sheet.addRow(headers));
  rows.forEach((row) => sheet.addRow(row));
  sheet.columns.forEach((column, index) => { column.width = widths[index] ?? 14; });
  if (rows.length) sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: headers.length } };
  return sheet;
}

function excelDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export async function makeDashboardWorkbook(dashboard: Dashboard, grouping: Grouping): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "GridUnfurl";

  const summary = workbook.addWorksheet("Summary");
  summary.columns = [{ width: 32 }, { width: 22 }];
  summary.addRow(["Team activity summary"]).font = { bold: true, size: 14 };
  summary.addRow([`${formatDay(dashboard.firstDate)} to ${formatDay(dashboard.lastDate)}`]).font = { color: { argb: "FF64748B" } };
  summary.addRow([]);
  const kpis: [string, number][] = [
    ["Total activities", dashboard.total],
    ["People", dashboard.people.length],
    ["Days with activity", dashboard.activeDays],
    ["Average per person per active day", dashboard.averagePerPersonDay],
  ];
  if (dashboard.hasValue) kpis.push(["Total value", dashboard.totalValue]);
  kpis.forEach(([label, value]) => {
    const row = summary.addRow([label, value]);
    row.getCell(1).font = { bold: true };
    row.getCell(2).numFmt = Number.isInteger(value) ? "#,##0" : "#,##0.0";
  });
  const skippedTotal = dashboard.skipped.noPerson + dashboard.skipped.badDate + dashboard.skipped.outsideRange;
  if (skippedTotal) {
    summary.addRow([]);
    summary.addRow(["Rows not counted", skippedTotal]).getCell(1).font = { bold: true };
    if (dashboard.skipped.noPerson) summary.addRow(["  No name", dashboard.skipped.noPerson]);
    if (dashboard.skipped.badDate) summary.addRow(["  Date not readable", dashboard.skipped.badDate]);
    if (dashboard.skipped.outsideRange) summary.addRow(["  Outside the date range", dashboard.skipped.outsideRange]);
  }

  const personHeaders = ["Person", "Total", ...dashboard.types, ...dashboard.outcomes.map((outcome) => `Outcome: ${outcome.name}`), ...(dashboard.hasValue ? ["Value"] : []), "Active days", "Per active day", "First activity", "Last activity"];
  const personSheet = addTable(
    workbook,
    "By person",
    personHeaders,
    dashboard.people.map((person) => [
      person.name,
      person.total,
      ...dashboard.types.map((type) => person.byType[type] ?? 0),
      ...dashboard.outcomes.map((outcome) => person.byOutcome[outcome.name] ?? 0),
      ...(dashboard.hasValue ? [person.value] : []),
      person.activeDays,
      Math.round((person.total / person.activeDays) * 10) / 10,
      excelDate(person.firstDate),
      excelDate(person.lastDate),
    ]),
    [24, 10, ...dashboard.types.map(() => 12), ...dashboard.outcomes.map(() => 16), ...(dashboard.hasValue ? [14] : []), 12, 14, 14, 14],
  );
  const dateColumns = [personHeaders.length - 1, personHeaders.length];
  dateColumns.forEach((column) => { personSheet.getColumn(column).numFmt = "dd-mmm-yyyy"; });
  if (dashboard.hasValue) personSheet.getColumn(personHeaders.indexOf("Value") + 1).numFmt = "#,##0.00";

  const periodName = grouping === "day" ? "By day" : grouping === "week" ? "By week" : "By month";
  addTable(
    workbook,
    periodName,
    [grouping === "day" ? "Day" : grouping === "week" ? "Week" : "Month", "Total", ...dashboard.people.map((person) => person.name)],
    dashboard.periods.map((period) => [period.label, period.total, ...dashboard.people.map((person) => period.byPerson[person.name] ?? 0)]),
    [22, 10, ...dashboard.people.map(() => 14)],
  );

  if (dashboard.hasOutcome) {
    addTable(
      workbook,
      "By outcome",
      ["Outcome", "Count", "Share"],
      dashboard.outcomes.map((outcome) => [outcome.name, outcome.count, outcome.count / dashboard.total]),
      [28, 10, 10],
    ).getColumn(3).numFmt = "0.0%";
  }

  const logHeaders = ["Date", "Person", ...(dashboard.hasType ? ["Activity"] : []), ...(dashboard.hasOutcome ? ["Outcome"] : []), ...(dashboard.hasValue ? ["Value"] : [])];
  addTable(
    workbook,
    "Activity log",
    logHeaders,
    dashboard.rows.map((row) => [
      excelDate(row.date),
      row.person,
      ...(dashboard.hasType ? [row.type] : []),
      ...(dashboard.hasOutcome ? [row.outcome] : []),
      ...(dashboard.hasValue ? [row.value] : []),
    ]),
    [14, 24, 16, 18, 14],
  ).getColumn(1).numFmt = "dd-mmm-yyyy";

  const bytes = await workbook.xlsx.writeBuffer();
  if (bytes instanceof ArrayBuffer) return bytes;
  // In browsers ExcelJS can return a Uint8Array view; copy it into a standalone ArrayBuffer so it can be transferred.
  const view = bytes as unknown as Uint8Array;
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer;
}

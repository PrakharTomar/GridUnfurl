import ExcelJS from "exceljs";
import type { MatchOptions, MatchAssignment } from "../../lib/match/types";
import { displayCell, type CellValue } from "../excel-formatter/logic";
import type { LoadedList, StoredDecision } from "./logic";

export type WorkbookInput = {
  listA: LoadedList;
  listB: LoadedList;
  assignments: readonly MatchAssignment[];
  duplicateBRows: readonly { rowNumber: number; duplicateOfRow: number; reason: string }[];
  decisions: ReadonlyMap<number, StoredDecision>;
  options: MatchOptions;
};

export async function createMatchWorkbook(input: WorkbookInput): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "GridUnfurl";
  workbook.created = new Date();
  const assignments = input.assignments;
  const duplicateBSet = new Set(input.duplicateBRows.map((row) => row.rowNumber));
  const activeBRows = new Set(assignments.flatMap((assignment) =>
    assignment.tier === "Matched" || assignment.tier === "Possible"
      ? assignment.listBRow === undefined ? [] : [assignment.listBRow]
      : []
  ));
  const onlyB = input.listB.rows
    .map((_row, index) => index + 1)
    .filter((rowNumber) => !activeBRows.has(rowNumber) && !duplicateBSet.has(rowNumber));
  const matched = assignments.filter((assignment) => assignment.tier === "Matched");
  const possible = assignments.filter((assignment) => assignment.tier === "Possible");
  const notFound = assignments.filter((assignment) => assignment.tier === "Not found");

  const summary = workbook.addWorksheet("Summary");
  const summaryRows: Array<Array<string | number>> = [
    ["List Matcher summary", ""],
    ["Your list", input.listA.label],
    ["Reference list", input.listB.label],
    ["Matched rows", matched.length],
    ["Possible rows", possible.length],
    ["Not found in B", notFound.length],
    ["Only in B", onlyB.length],
    ["Duplicate rows in B", input.duplicateBRows.length],
    ["Strictness", input.options.strictness ?? "balanced"],
    ["Phone country", input.options.phoneCountry ?? "IN"],
    ["Gmail equivalence", input.options.gmailEquivalence === false ? "Off" : "On"],
    ["Created", new Date().toISOString()],
  ];
  for (const duplicate of input.duplicateBRows) {
    summaryRows.push([`B row ${duplicate.rowNumber}`, duplicate.reason]);
  }
  summaryRows.forEach((row) => summary.addRow(row));
  styleWorksheet(summary, 2);
  summary.getColumn(1).width = 28;
  summary.getColumn(2).width = 36;
  summary.getRow(1).font = { bold: true, size: 15, color: { argb: "FF1E3A8A" } };

  const matchHeaders = [
    ...input.listA.headers.map((header) => `${input.listA.label} · ${header}`),
    ...input.listB.headers.map((header) => `${input.listB.label} · ${header}`),
    "A row",
    "B row",
    "Score",
    "Why",
  ];
  addAssignmentSheet(workbook, "Matched", matchHeaders, matched, input, undefined);
  addAssignmentSheet(workbook, "Possible", [...matchHeaders, "Decision"], possible, input, "possible");
  addAssignmentSheet(workbook, "Not found in B", [
    ...input.listA.headers.map((header) => `${input.listA.label} · ${header}`),
    "A row",
    "Matched B row",
    "Why",
  ], notFound, input, "not-found");
  addRowsSheet(workbook, "Only in B", [
    ...input.listB.headers.map((header) => `${input.listB.label} · ${header}`),
    "B row",
  ], onlyB.map((rowNumber) => [...rawRow(input.listB, rowNumber), rowNumber]));
  addRowsSheet(workbook, "A with match columns", [
    ...input.listA.headers.map((header) => `${input.listA.label} · ${header}`),
    "Match status",
    "Matched B row",
    "Score",
    "Why",
  ], assignments.map((assignment) => [
    ...rawRow(input.listA, assignment.listARow),
    assignment.tier,
    assignment.listBRow ?? "",
    assignment.displayScore ?? "",
    assignment.reasons.join(" · "),
  ]));

  const result: unknown = await workbook.xlsx.writeBuffer();
  if (result instanceof ArrayBuffer) return result;
  if (ArrayBuffer.isView(result)) {
    const bytes = new Uint8Array(result.byteLength);
    bytes.set(new Uint8Array(result.buffer, result.byteOffset, result.byteLength));
    return bytes.buffer;
  }
  throw new Error("We couldn't prepare the workbook. Try downloading it again.");
}

function addAssignmentSheet(
  workbook: ExcelJS.Workbook,
  title: string,
  headers: string[],
  assignments: readonly MatchAssignment[],
  input: WorkbookInput,
  mode: "possible" | "not-found" | undefined,
): void {
  const worksheet = workbook.addWorksheet(title);
  worksheet.addRow(headers);
  for (const assignment of assignments) {
    const decision = input.decisions.get(assignment.listARow);
    if (mode === "not-found") {
      worksheet.addRow([
        ...rawRow(input.listA, assignment.listARow),
        assignment.listARow,
        assignment.listBRow ?? "",
        assignment.reasons.join(" · "),
      ]);
      continue;
    }
    const data: Array<CellValue | string | number> = [
      ...rawRow(input.listA, assignment.listARow),
      ...rawRow(input.listB, assignment.listBRow ?? 0),
      assignment.listARow,
      assignment.listBRow ?? "",
      assignment.displayScore ?? "",
      assignment.reasons.join(" · "),
    ];
    if (mode === "possible") data.push(decision?.status ?? "Pending");
    worksheet.addRow(data);
  }
  styleWorksheet(worksheet, headers.length);
}

function addRowsSheet(workbook: ExcelJS.Workbook, title: string, headers: string[], rows: unknown[][]): void {
  const worksheet = workbook.addWorksheet(title);
  worksheet.addRow(headers);
  for (const row of rows) worksheet.addRow(row);
  styleWorksheet(worksheet, headers.length);
}

function styleWorksheet(worksheet: ExcelJS.Worksheet, columnCount: number): void {
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  worksheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: Math.max(columnCount, 1) } };
  const header = worksheet.getRow(1);
  header.height = 24;
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
  header.alignment = { vertical: "middle", wrapText: true };
  for (let column = 1; column <= columnCount; column += 1) {
    const values = worksheet.getColumn(column).values.slice(1, 101).map((value) =>
      typeof value === "object" && value !== null && "text" in value
        ? String(value.text)
        : String(value ?? ""),
    );
    worksheet.getColumn(column).width = Math.min(42, Math.max(12, ...values.map((value) => value.length + 2)));
  }
}

function rawRow(list: LoadedList, rowNumber: number): CellValue[] {
  if (rowNumber < 1) return Array.from({ length: list.headers.length }, () => "");
  const row = list.rows[rowNumber - 1] ?? [];
  return Array.from({ length: list.headers.length }, (_value, index) => {
    const cell = row[index] ?? "";
    return cell !== null && typeof cell === "object" && !(cell instanceof Date) && "formula" in cell
      ? displayCell(cell)
      : cell;
  });
}

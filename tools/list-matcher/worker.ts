import ExcelJS from "exceljs";
import { MATCH_ROW_LIMIT, matchLists } from "../../lib/match/assign";
import { buildMatchKeys } from "../../lib/match/keys";
import type {
  DuplicateBRow,
  MatchAssignment,
  MatchOptions,
  MatchRow,
} from "../../lib/match/types";
import {
  applyStoredDecisions,
  getMappedFields,
  makeDecisionKey,
  mapRows,
  previewValues,
  validateSharedMappings,
  type ColumnMapping,
  type DecisionStore,
  type ListSide,
  type MatchDisplayRow,
  type MatchSummary,
  type StoredDecision,
} from "./logic";
import { createMatchWorkbook } from "./workbook";
import {
  decodeCsv,
  displayCell,
  findHeaderRow,
  normalizeHeaders,
  parseCsv,
  sheetDataFromWorksheet,
  type CellValue,
  type SheetData,
} from "../excel-formatter/logic";

type WorkerRequest =
  | { type: "inspect"; side: ListSide; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; outreachCsv: string; registrationsCsv: string }
  | { type: "select"; side: ListSide; sheetIndex: number; headerRow: number }
  | {
      type: "match";
      mappingA: ColumnMapping;
      mappingB: ColumnMapping;
      labelA: string;
      labelB: string;
      options: MatchOptions;
      decisions: DecisionStore;
    }
  | { type: "refresh"; decisions: DecisionStore }
  | { type: "export"; decisions: DecisionStore };

type SheetOption = { name: string; rowCount: number; columnCount: number };
type Inspection = {
  sheets: SheetOption[];
  selectedSheetIndex: number;
  sheetName: string;
  fileName: string;
  headerRow: number;
  headers: string[];
  rowCount: number;
  previewRows: string[][];
};

type WorkerResponse =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected"; side: ListSide } & Inspection)
  | ({ type: "result" } & MatchPresentation)
  | { type: "exported"; workbook: ArrayBuffer; fileName: string }
  | { type: "error"; side?: ListSide; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
};

type SheetState = {
  fileName: string;
  sheets: SheetData[];
  selectedSheetIndex: number;
  headerRow: number;
};

type RunState = {
  listA: NonNullable<ReturnType<typeof loadedList>>;
  listB: NonNullable<ReturnType<typeof loadedList>>;
  mappedA: MatchRow[];
  mappedB: MatchRow[];
  assignments: MatchAssignment[];
  duplicateBRows: DuplicateBRow[];
  decisionKeysByA: Map<number, string>;
  options: MatchOptions;
};

type MatchPresentation = {
  summary: MatchSummary;
  matched: MatchDisplayRow[];
  possible: MatchDisplayRow[];
  notFound: MatchDisplayRow[];
  onlyInB: Array<{ rowNumber: number; values: string[] }>;
  duplicatesInB: DuplicateBRow[];
  allA: MatchDisplayRow[];
};

const workerContext = globalThis as unknown as WorkerContext;
const loaded = new Map<ListSide, SheetState>();
let currentRun: RunState | null = null;

function postProgress(progress: number, message: string): void {
  workerContext.postMessage({ type: "progress", progress, message });
}

function makeCsvSheet(text: string, fileName: string): SheetData {
  return {
    name: fileName.replace(/\.[^.]+$/, "") || "List",
    rows: parseCsv(text),
    mergedRanges: [],
  };
}

function sheetOptions(state: SheetState): SheetOption[] {
  return state.sheets.map((sheet) => ({
    name: sheet.name,
    rowCount: sheet.rows.length,
    columnCount: Math.max(0, ...sheet.rows.map((row) => row.length)),
  }));
}

function makeInspection(side: ListSide): Inspection {
  const state = loaded.get(side);
  if (!state) throw new Error(`Load ${side === "A" ? "your list" : "the reference list"} first.`);
  const sheet = state.sheets[state.selectedSheetIndex];
  if (!sheet) throw new Error("We couldn't find that sheet. Choose another sheet and try again.");
  const row = Math.min(Math.max(state.headerRow, 1), Math.max(sheet.rows.length, 1));
  const header = sheet.rows[row - 1] ?? [];
  const columnCount = Math.max(header.length, ...sheet.rows.slice(row).map((cells) => cells.length), 0);
  const headers = normalizeHeaders(Array.from({ length: columnCount }, (_value, index) => header[index] ?? null));
  const dataRows = sheet.rows.slice(row);
  if (dataRows.length > MATCH_ROW_LIMIT) {
    throw new Error(`This file has ${dataRows.length.toLocaleString()} rows. The free limit is 50,000.`);
  }
  return {
    sheets: sheetOptions(state),
    selectedSheetIndex: state.selectedSheetIndex,
    sheetName: sheet.name,
    fileName: state.fileName,
    headerRow: row,
    headers,
    rowCount: dataRows.length,
    previewRows: dataRows.slice(0, 5).map((cells) =>
      Array.from({ length: headers.length }, (_value, index) => displayCell(cells[index] ?? null)),
    ),
  };
}

async function inspectFile(side: ListSide, fileName: string, fileBuffer: ArrayBuffer): Promise<void> {
  postProgress(10, `Reading ${side === "A" ? "your list" : "the reference list"}…`);
  let sheets: SheetData[];
  if (/\.csv$/i.test(fileName)) {
    sheets = [makeCsvSheet(decodeCsv(fileBuffer), fileName)];
  } else {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(fileBuffer);
    sheets = workbook.worksheets.map(sheetDataFromWorksheet);
  }
  if (sheets.length === 0 || sheets.every((sheet) => sheet.rows.length === 0)) {
    throw new Error("This file is empty. Choose a spreadsheet with some rows and try again.");
  }
  const selectedSheetIndex = Math.max(0, sheets.findIndex((sheet) =>
    sheet.rows.some((row) => row.some((value) => displayCell(value).trim() !== "")),
  ));
  const sheet = sheets[selectedSheetIndex];
  if (!sheet) throw new Error("We couldn't find a readable sheet in that file.");
  loaded.set(side, {
    fileName,
    sheets,
    selectedSheetIndex,
    headerRow: findHeaderRow(sheet.rows),
  });
  postProgress(75, "Detecting the header row and columns…");
  workerContext.postMessage({ type: "inspected", side, ...makeInspection(side) });
  postProgress(100, "Your list is ready to map.");
}

function loadedList(side: ListSide, label: string) {
  const state = loaded.get(side);
  if (!state) return undefined;
  const sheet = state.sheets[state.selectedSheetIndex];
  if (!sheet) return undefined;
  const inspection = makeInspection(side);
  const rows = sheet.rows.slice(inspection.headerRow);
  return {
    label,
    headers: inspection.headers,
    rows: rows.map((row) =>
      Array.from({ length: inspection.headers.length }, (_value, index) => row[index] ?? null),
    ),
    fileName: state.fileName,
    sheetName: sheet.name,
    headerRow: inspection.headerRow,
  };
}

function makePresentation(decisions: DecisionStore): MatchPresentation {
  if (!currentRun) throw new Error("Match the two lists before reviewing results.");
  const decisionsByA = new Map<number, { key: string; decision?: StoredDecision }>();
  for (const [aRow, key] of currentRun.decisionKeysByA) {
    decisionsByA.set(aRow, { key, ...(decisions[key] ? { decision: decisions[key] } : {}) });
  }
  const assignments = applyStoredDecisions(currentRun.assignments, decisionsByA);
  const rowFor = (assignment: MatchAssignment): MatchDisplayRow => {
    const key = currentRun?.decisionKeysByA.get(assignment.listARow);
    const bValues = assignment.listBRow === undefined
      ? undefined
      : previewValues(currentRun?.listB.rows ?? [], assignment.listBRow);
    return {
      assignment,
      aValues: previewValues(currentRun?.listA.rows ?? [], assignment.listARow),
      ...(bValues ? { bValues } : {}),
      ...(key ? { decisionKey: key } : {}),
      ...(key && decisions[key] ? { decision: decisions[key] } : {}),
    };
  };
  const matched = assignments.filter((assignment) => assignment.tier === "Matched").map(rowFor);
  const possible = assignments.filter((assignment) => assignment.tier === "Possible").map(rowFor);
  const notFound = assignments.filter((assignment) => assignment.tier === "Not found").map(rowFor);
  const assignedB = new Set(assignments.flatMap((assignment) =>
    assignment.tier === "Matched" || assignment.tier === "Possible"
      ? assignment.listBRow === undefined ? [] : [assignment.listBRow]
      : []
  ));
  const duplicateBSet = new Set(currentRun.duplicateBRows.map((row) => row.rowNumber));
  const onlyInB = currentRun.listB.rows
    .map((_row, index) => index + 1)
    .filter((rowNumber) => !assignedB.has(rowNumber) && !duplicateBSet.has(rowNumber))
    .map((rowNumber) => ({
      rowNumber,
      values: previewValues(currentRun?.listB.rows ?? [], rowNumber),
    }));
  return {
    summary: {
      matched: matched.length,
      possible: possible.length,
      notFound: notFound.length,
      onlyInB: onlyInB.length,
      allA: assignments.length,
      duplicatesInA: assignments.filter((assignment) => assignment.duplicateARows?.length).length,
      duplicatesInB: currentRun.duplicateBRows.length,
    },
    matched: matched.slice(0, 50),
    possible: possible.slice(0, 50),
    notFound: notFound.slice(0, 50),
    onlyInB: onlyInB.slice(0, 50),
    duplicatesInB: currentRun.duplicateBRows,
    allA: assignments.slice(0, 50).map(rowFor),
  };
}

async function runMatch(
  mappingA: ColumnMapping,
  mappingB: ColumnMapping,
  labelA: string,
  labelB: string,
  options: MatchOptions,
  decisions: DecisionStore,
): Promise<void> {
  validateSharedMappings(mappingA, mappingB);
  const listA = loadedList("A", labelA);
  const listB = loadedList("B", labelB);
  if (!listA || !listB) throw new Error("Choose both files before matching.");
  const mappedA = mapRows(listA.rows, mappingA);
  const mappedB = mapRows(listB.rows, mappingB);
  const optionsWithMappings: MatchOptions = {
    ...options,
    mappedFields: {
      listA: getMappedFields(mappingA),
      listB: getMappedFields(mappingB),
    },
  };
  postProgress(15, "Preparing both lists for comparison…");
  await yieldToWorker();
  postProgress(30, "Comparing names, phone numbers, and emails…");
  const result = matchLists(mappedA, mappedB, optionsWithMappings);

  const decisionKeysByA = new Map<number, string>();
  const keyOptions = {
    ...(options.phoneCountry ? { phoneCountry: options.phoneCountry } : {}),
    ...(options.gmailEquivalence !== undefined ? { gmailEquivalence: options.gmailEquivalence } : {}),
  };
  const keysA = mappedA.map((row) => buildMatchKeys(row, keyOptions));
  const keysB = mappedB.map((row) => buildMatchKeys(row, keyOptions));
  for (let index = 0; index < result.assignments.length; index += 1) {
    const assignment = result.assignments[index];
    if (assignment?.tier !== "Possible" || assignment.listBRow === undefined) continue;
    const aKeys = keysA[assignment.listARow - 1];
    const bKeys = keysB[assignment.listBRow - 1];
    if (!aKeys || !bKeys) continue;
    const decisionKey = await hashCanonicalKeys(aKeys, bKeys);
    decisionKeysByA.set(assignment.listARow, decisionKey);
    if (index % 100 === 0) {
      postProgress(35 + Math.floor(35 * index / Math.max(result.assignments.length, 1)), "Preparing private review keys…");
      await yieldToWorker();
    }
  }
  currentRun = {
    listA,
    listB,
    mappedA,
    mappedB,
    assignments: result.assignments,
    duplicateBRows: result.duplicateBRows,
    decisionKeysByA,
    options: optionsWithMappings,
  };
  postProgress(85, "Preparing your review preview…");
  workerContext.postMessage({ type: "result", ...makePresentation(decisions) });
  postProgress(100, "Your match preview is ready.");
}

async function exportWorkbook(decisions: DecisionStore): Promise<void> {
  if (!currentRun) throw new Error("Match the two lists before downloading.");
  postProgress(10, "Preparing your six-sheet workbook…");
  await yieldToWorker();
  const presentation = makePresentation(decisions);
  const processedByA = new Map(
    [...presentation.matched, ...presentation.possible, ...presentation.notFound]
      .map((row) => [row.assignment.listARow, row.assignment] as const),
  );
  const assignments = currentRun.assignments.map((assignment) =>
    processedByA.get(assignment.listARow) ?? assignment
  );
  const decisionsByA = new Map<number, StoredDecision>();
  for (const [aRow, key] of currentRun.decisionKeysByA) {
    if (decisions[key]) decisionsByA.set(aRow, decisions[key]);
  }
  const workbook = await createMatchWorkbook({
    listA: currentRun.listA,
    listB: currentRun.listB,
    assignments,
    duplicateBRows: currentRun.duplicateBRows,
    decisions: decisionsByA,
    options: currentRun.options,
  });
  const base = `${safeFilePart(currentRun.listA.label)}-vs-${safeFilePart(currentRun.listB.label)}-matched`;
  workerContext.postMessage(
    { type: "exported", workbook, fileName: `${base}.xlsx` },
    [workbook],
  );
  postProgress(100, "Your workbook is ready to download.");
}

async function hashCanonicalKeys(
  keyA: ReturnType<typeof buildMatchKeys>,
  keyB: ReturnType<typeof buildMatchKeys>,
): Promise<string> {
  const canonical = JSON.stringify([
    [keyA.canonicalName, [...keyA.phoneKeys].sort(), keyA.emails.map((email) => email.key).sort()],
    [keyB.canonicalName, [...keyB.phoneKeys].sort(), keyB.emails.map((email) => email.key).sort()],
  ]);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeFilePart(value: string): string {
  return value.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").replace(/\s+/g, "-").slice(0, 60) || "list";
}

function yieldToWorker(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

workerContext.onmessage = async ({ data }) => {
  try {
    if (data.type === "inspect") {
      await inspectFile(data.side, data.fileName, data.fileBuffer);
      return;
    }
    if (data.type === "sample") {
      for (const [side, fileName, csvText] of [
        ["A", "set-1-outreach.csv", data.outreachCsv],
        ["B", "set-1-registrations.csv", data.registrationsCsv],
      ] as const) {
        const sheets = [makeCsvSheet(csvText, fileName)];
        loaded.set(side, {
          fileName,
          sheets,
          selectedSheetIndex: 0,
          headerRow: findHeaderRow(sheets[0]?.rows ?? []),
        });
        workerContext.postMessage({ type: "inspected", side, ...makeInspection(side) });
      }
      postProgress(100, "Sample lists are ready to map.");
      return;
    }
    if (data.type === "select") {
      const state = loaded.get(data.side);
      if (!state || !state.sheets[data.sheetIndex]) throw new Error("Choose a sheet from this file.");
      state.selectedSheetIndex = data.sheetIndex;
      state.headerRow = data.headerRow;
      workerContext.postMessage({ type: "inspected", side: data.side, ...makeInspection(data.side) });
      return;
    }
    if (data.type === "match") {
      await runMatch(data.mappingA, data.mappingB, data.labelA, data.labelB, data.options, data.decisions);
      return;
    }
    if (data.type === "refresh") {
      workerContext.postMessage({ type: "result", ...makePresentation(data.decisions) });
      return;
    }
    await exportWorkbook(data.decisions);
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "We couldn't match these lists. Check your files and mappings, then try again.",
    });
  }
};

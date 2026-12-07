import ExcelJS from "exceljs";
import {
  MAX_ROWS,
  decodeCsv,
  findHeaderRow,
  makeFormattedWorkbook,
  parseCsv,
  sheetDataFromWorksheet,
  summarizeSheet,
  type ColumnType,
  type FormatterOptions,
  type SheetData,
} from "./logic";

type WorkerRequest =
  | { type: "inspect"; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; fileName: string; csvText: string }
  | { type: "preview"; sheetIndex: number; headerRow: number; requestId: number }
  | {
      type: "format";
      sheetIndex: number;
      headerRow: number;
      columnTypes: ColumnType[];
      options: FormatterOptions;
    };

type SheetOption = { name: string; rowCount: number; columnCount: number };
type WorkerResponse =
  | { type: "progress"; progress: number; message: string }
  | {
      type: "inspected";
      sheets: SheetOption[];
      selectedSheetIndex: number;
      multipleSheets: boolean;
      summary: ReturnType<typeof summarizeSheet>;
    }
  | {
      type: "preview";
      sheets: SheetOption[];
      selectedSheetIndex: number;
      multipleSheets: boolean;
      requestId: number;
      summary: ReturnType<typeof summarizeSheet>;
    }
  | {
      type: "complete";
      workbook: ArrayBuffer;
      rowCount: number;
      columnCount: number;
      summary: string;
      hasMergedCells: boolean;
      multipleSheets: boolean;
      fileName: string;
    }
  | { type: "error"; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;
let sheets: SheetData[] = [];
let currentFileName = "spreadsheet";
let multipleSheets = false;

function assertRowLimit(sheet: SheetData, headerRow: number): void {
  const rowCount = Math.max(0, sheet.rows.length - headerRow);
  if (rowCount > MAX_ROWS) {
    throw new Error(`This file has ${rowCount.toLocaleString()} rows. The free limit is 50,000.`);
  }
}

function makeCsvSheet(text: string, fileName: string): SheetData {
  const rows = parseCsv(text);
  return {
    name: fileName.replace(/\.[^.]+$/, "") || "Formatted",
    rows,
    mergedRanges: [],
  };
}

function sheetOptions(): SheetOption[] {
  return sheets.map((sheet) => ({
    name: sheet.name,
    rowCount: sheet.rows.length,
    columnCount: Math.max(0, ...sheet.rows.map((row) => row.length)),
  }));
}

function selectedSheetIndex(): number {
  const found = sheets.findIndex((sheet) =>
    sheet.rows.some((row) => row.some((value) => String(value ?? "").trim() !== "")),
  );
  return found < 0 ? 0 : found;
}

function sendInspection(type: "inspected" | "preview", sheetIndex: number, headerRow?: number, requestId?: number): void {
  const sheet = sheets[sheetIndex];
  if (!sheet) throw new Error("We couldn't find that sheet. Choose another sheet and try again.");
  const actualHeader = headerRow ?? findHeaderRow(sheet.rows);
  assertRowLimit(sheet, actualHeader);
  const summary = summarizeSheet(sheet, actualHeader);
  if (type === "preview") {
    workerContext.postMessage({
      type,
      sheets: sheetOptions(),
      selectedSheetIndex: sheetIndex,
      multipleSheets,
      requestId: requestId ?? 0,
      summary,
    });
  } else {
    workerContext.postMessage({
      type,
      sheets: sheetOptions(),
      selectedSheetIndex: sheetIndex,
      multipleSheets,
      summary,
    });
  }
}

workerContext.onmessage = async ({ data }) => {
  try {
    if (data.type === "inspect" || data.type === "sample") {
      workerContext.postMessage({ type: "progress", progress: 10, message: "Reading your file…" });
      currentFileName = data.fileName;
      if (data.type === "sample") {
        sheets = [makeCsvSheet(data.csvText, data.fileName)];
      } else if (/\.csv$/i.test(data.fileName)) {
        sheets = [makeCsvSheet(decodeCsv(data.fileBuffer), data.fileName)];
      } else {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(data.fileBuffer);
        sheets = workbook.worksheets.map(sheetDataFromWorksheet);
      }
      if (sheets.length === 0 || sheets.every((sheet) => sheet.rows.length === 0)) {
        throw new Error("This file is empty. Choose a spreadsheet with some rows and try again.");
      }
      multipleSheets = sheets.length > 1;
      workerContext.postMessage({ type: "progress", progress: 60, message: "Checking headers and columns…" });
      const selected = selectedSheetIndex();
      const headerRow = findHeaderRow(sheets[selected]?.rows ?? []);
      assertRowLimit(sheets[selected] as SheetData, headerRow);
      sendInspection("inspected", selected, headerRow);
      workerContext.postMessage({ type: "progress", progress: 100, message: "Your preview is ready." });
      return;
    }

    if (data.type === "preview") {
      sendInspection("preview", data.sheetIndex, data.headerRow, data.requestId);
      return;
    }

    const sheet = sheets[data.sheetIndex];
    if (!sheet) throw new Error("We couldn't find that sheet. Choose another sheet and try again.");
    assertRowLimit(sheet, data.headerRow);
    workerContext.postMessage({ type: "progress", progress: 15, message: "Applying your formatting…" });
    const result = await makeFormattedWorkbook(sheet, data);
    const summary = summarizeSheet(sheet, data.headerRow);
    const outputName = currentFileName.replace(/\.(xlsx|csv)$/i, "") || "spreadsheet";
    workerContext.postMessage({ type: "progress", progress: 100, message: "Your workbook is ready." });
    workerContext.postMessage(
      {
        type: "complete",
        workbook: result,
        rowCount: summary.rowCount,
        columnCount: summary.columnCount,
        summary: summary.summary,
        hasMergedCells: summary.hasMergedCells,
        multipleSheets,
        fileName: `${outputName}-formatted.xlsx`,
      },
      [result],
    );
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "Something went wrong while formatting this file.",
    });
  }
};

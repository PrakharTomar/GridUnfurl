import ExcelJS from "exceljs";
import {
  MAX_ROWS,
  decodeCsv,
  displayCell,
  findHeaderRow,
  parseCsv,
  sheetDataFromWorksheet,
  type SheetData,
} from "../excel-formatter/logic";
import {
  cleanSheet,
  createCleanWorkbook,
  inspectSheet,
  type CleanSummary,
  type CleanerOptions,
  type CleanerColumn,
} from "./logic";

type WorkerRequest =
  | { type: "inspect"; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; fileName: string; csvText: string }
  | { type: "preview"; sheetIndex: number; headerRow: number; requestId: number }
  | {
      type: "clean";
      sheetIndex: number;
      headerRow: number;
      columns: CleanerColumn[];
      options: CleanerOptions;
    };

type SheetOption = { name: string; rowCount: number; columnCount: number };
type Inspection = {
  sheets: SheetOption[];
  selectedSheetIndex: number;
  multipleSheets: boolean;
  headerRow: number;
  headers: string[];
  columns: CleanerColumn[];
  rowCount: number;
};
type WorkerResponse =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected" } & Inspection)
  | ({ type: "preview"; requestId: number } & Inspection)
  | {
      type: "complete";
      workbook: ArrayBuffer;
      fileName: string;
      summary: CleanSummary;
      beforePreview: ReturnType<typeof cleanSheet>["beforePreview"];
      afterPreview: ReturnType<typeof cleanSheet>["afterPreview"];
      changedCells: ReturnType<typeof cleanSheet>["changedCells"];
      changesTruncated: boolean;
      hasMergedCells: boolean;
      multipleSheets: boolean;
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

function makeCsvSheet(text: string, fileName: string): SheetData {
  return {
    name: fileName.replace(/\.[^.]+$/, "") || "Cleaned",
    rows: parseCsv(text, { keepEmptyLines: true }),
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
  const index = sheets.findIndex((sheet) =>
    sheet.rows.some((row) => row.some((value) => displayCell(value).trim() !== "")),
  );
  return index < 0 ? 0 : index;
}

function inspection(sheetIndex: number, headerRow?: number): Inspection {
  const sheet = sheets[sheetIndex];
  if (!sheet) throw new Error("We couldn't find that sheet. Choose another sheet and try again.");
  const actualHeader = headerRow && headerRow > 0 ? headerRow : findHeaderRow(sheet.rows);
  const rowCount = Math.max(0, sheet.rows.length - actualHeader);
  if (rowCount > MAX_ROWS) {
    throw new Error(`This file has ${rowCount.toLocaleString()} rows. The free limit is 50,000.`);
  }
  return {
    sheets: sheetOptions(),
    selectedSheetIndex: sheetIndex,
    multipleSheets,
    ...inspectSheet(sheet, actualHeader),
  };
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
      workerContext.postMessage({ type: "progress", progress: 55, message: "Checking headers and columns…" });
      const selected = selectedSheetIndex();
      const result = inspection(selected, findHeaderRow(sheets[selected]?.rows ?? []));
      workerContext.postMessage({ type: "inspected", ...result });
      workerContext.postMessage({ type: "progress", progress: 100, message: "Your preview is ready." });
      return;
    }

    if (data.type === "preview") {
      workerContext.postMessage({ type: "preview", requestId: data.requestId, ...inspection(data.sheetIndex, data.headerRow) });
      return;
    }

    const sheet = sheets[data.sheetIndex];
    if (!sheet) throw new Error("We couldn't find that sheet. Choose another sheet and try again.");
    workerContext.postMessage({ type: "progress", progress: 15, message: "Cleaning your rows…" });
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const cleaned = cleanSheet(sheet, data);
    workerContext.postMessage({ type: "progress", progress: 75, message: "Preparing the cleaned workbook…" });
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const workbook = await createCleanWorkbook(cleaned);
    const baseName = currentFileName.replace(/\.(xlsx|csv)$/i, "") || "spreadsheet";
    workerContext.postMessage({ type: "progress", progress: 100, message: "Your cleaned workbook is ready." });
    workerContext.postMessage(
      {
        type: "complete",
        workbook,
        fileName: `${baseName}-cleaned.xlsx`,
        summary: cleaned.summary,
        beforePreview: cleaned.beforePreview,
        afterPreview: cleaned.afterPreview,
        changedCells: cleaned.changedCells,
        changesTruncated: cleaned.changesTruncated,
        hasMergedCells: cleaned.hasMergedCells,
        multipleSheets,
      },
      [workbook],
    );
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "Something went wrong while cleaning this file.",
    });
  }
};

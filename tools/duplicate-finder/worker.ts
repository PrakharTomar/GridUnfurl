import ExcelJS from "exceljs";
import {
  MAX_ROWS,
  findDuplicates,
  makeDuplicateWorkbook,
  tableFromRows,
  type DuplicateMode,
  type DuplicateSummary,
  type DuplicateTable,
  type FuzzySensitivity,
} from "./logic";
import {
  decodeCsv,
  displayCell,
  parseCsv,
  sheetDataFromWorksheet,
  type CellValue,
} from "../excel-formatter/logic";

type Request =
  | { type: "inspect"; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; csvText: string; fileName: string }
  | { type: "find"; mode: DuplicateMode; sensitivity: FuzzySensitivity };

type Inspection = {
  fileName: string;
  sheetName: string;
  headerRow: number;
  headers: string[];
  rowCount: number;
};

type Response =
  | { type: "progress"; progress: number; message: string }
  | ({ type: "inspected" } & Inspection)
  | {
      type: "complete";
      workbook: ArrayBuffer;
      fileName: string;
      headers: string[];
      cleanedPreview: string[][];
      groupPreview: Array<{
        group: number;
        rowsInGroup: number;
        keptRowNumber: number;
        removedRowNumbers: number[];
        example: string;
      }>;
      summary: DuplicateSummary;
    }
  | { type: "error"; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage(message: Response, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;
let table: DuplicateTable | null = null;
let currentFileName = "spreadsheet";

function postProgress(progress: number, message: string): void {
  workerContext.postMessage({ type: "progress", progress, message });
}

function makeInspection(fileName: string, nextTable: DuplicateTable): Inspection {
  return {
    fileName,
    sheetName: nextTable.sheetName,
    headerRow: nextTable.headerRow,
    headers: nextTable.headers,
    rowCount: nextTable.rows.length,
  };
}

async function readFile(fileName: string, fileBuffer: ArrayBuffer): Promise<DuplicateTable> {
  if (/\.csv$/i.test(fileName)) {
    return tableFromRows(parseCsv(decodeCsv(fileBuffer), { keepEmptyLines: true }), "CSV");
  }
  if (!/\.xlsx$/i.test(fileName)) throw new Error("Choose a .csv or .xlsx file.");

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(fileBuffer);
  const sheet = workbook.worksheets.find((worksheet) => {
    let hasContent = false;
    worksheet.eachRow((row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (displayCell(cell.value as CellValue).trim()) hasContent = true;
      });
    });
    return hasContent;
  }) ?? workbook.worksheets[0];
  if (!sheet) throw new Error("This workbook has no worksheets with data.");
  return tableFromRows(sheetDataFromWorksheet(sheet).rows, sheet.name);
}

async function yieldToWorker(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

workerContext.onmessage = async ({ data }) => {
  try {
    if (data.type === "inspect" || data.type === "sample") {
      table = null;
      currentFileName = data.fileName;
      postProgress(10, "Reading your file…");
      table = data.type === "sample"
        ? tableFromRows(parseCsv(data.csvText, { keepEmptyLines: true }), data.fileName.replace(/\.[^.]+$/, ""))
        : await readFile(data.fileName, data.fileBuffer);
      if (table.rows.length > MAX_ROWS) throw new Error("This file can contain up to 50,000 non-empty data rows.");
      workerContext.postMessage({ type: "inspected", ...makeInspection(currentFileName, table) });
      postProgress(100, "Your file is ready.");
      return;
    }

    if (!table) throw new Error("Choose a file before checking for duplicates.");
    postProgress(15, "Comparing rows for duplicates…");
    await yieldToWorker();
    const result = findDuplicates(table, data, (progress) => {
      postProgress(15 + Math.floor(progress * 0.6), "Comparing rows for duplicates…");
    });
    postProgress(78, "Preparing your cleaned workbook…");
    await yieldToWorker();
    const workbook = await makeDuplicateWorkbook(table, result);
    const baseName = currentFileName.replace(/\.(csv|xlsx)$/i, "") || "spreadsheet";
    const safeName = baseName.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 60) || "spreadsheet";
    postProgress(100, "Your duplicate report is ready.");
    workerContext.postMessage(
      {
        type: "complete",
        workbook,
        fileName: `${safeName}-duplicates-cleaned.xlsx`,
        headers: result.headers,
        cleanedPreview: result.cleanedRows.slice(0, 50).map((row) =>
          result.headers.map((_header, index) => displayCell(row[index] ?? null)),
        ),
        groupPreview: result.groups.slice(0, 50),
        summary: result.summary,
      },
      [workbook],
    );
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "We couldn't check this file. Please try another CSV or Excel workbook.",
    });
  }
};

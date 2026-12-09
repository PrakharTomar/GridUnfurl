import ExcelJS from "exceljs";
import {
  displayCell,
  decodeCsv,
  parseCsv,
  sheetDataFromWorksheet,
  type CellValue,
} from "../excel-formatter/logic";
import {
  makeColumnSplitWorkbook,
  splitColumn,
  tableFromRows,
  type ColumnSplitOptions,
  type ColumnSplitTable,
} from "./logic";

type Request =
  | { type: "inspect"; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; csvText: string; fileName: string }
  | ({ type: "split" } & ColumnSplitOptions);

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
      previewRows: string[][];
      rowCount: number;
      newColumnNames: [string, string];
    }
  | { type: "error"; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage(message: Response, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;
let table: ColumnSplitTable | null = null;
let currentFileName = "spreadsheet";

function postProgress(progress: number, message: string): void {
  workerContext.postMessage({ type: "progress", progress, message });
}

async function readFile(fileName: string, fileBuffer: ArrayBuffer): Promise<ColumnSplitTable> {
  if (/\.csv$/i.test(fileName)) {
    return tableFromRows(parseCsv(decodeCsv(fileBuffer), { keepEmptyLines: true }), "CSV");
  }
  if (!/\.xlsx$/i.test(fileName)) throw new Error("Choose a .csv or .xlsx file.");

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(fileBuffer);
  } catch {
    throw new Error("We couldn't open that Excel workbook. Check that it is a valid .xlsx file and try again.");
  }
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
      workerContext.postMessage({
        type: "inspected",
        fileName: currentFileName,
        sheetName: table.sheetName,
        headerRow: table.headerRow,
        headers: table.headers,
        rowCount: table.nonEmptyRowCount,
      });
      postProgress(100, "Your file is ready.");
      return;
    }

    if (!table) throw new Error("Choose a file before splitting a column.");
    postProgress(15, "Splitting the selected column…");
    await yieldToWorker();
    const result = splitColumn(table, data, (progress) => {
      postProgress(15 + Math.floor(progress * 0.55), "Splitting the selected column…");
    });
    postProgress(75, "Preparing your new workbook…");
    await yieldToWorker();
    const workbook = await makeColumnSplitWorkbook(result);
    const baseName = currentFileName.replace(/\.(csv|xlsx)$/i, "") || "spreadsheet";
    const safeName = baseName.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 60) || "spreadsheet";
    postProgress(100, "Your split workbook is ready.");
    workerContext.postMessage(
      {
        type: "complete",
        workbook,
        fileName: `${safeName}-column-split.xlsx`,
        headers: result.headers,
        previewRows: result.previewRows,
        rowCount: result.rowCount,
        newColumnNames: result.newColumnNames,
      },
      [workbook],
    );
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "We couldn't split this file. Please try another CSV or Excel workbook.",
    });
  }
};

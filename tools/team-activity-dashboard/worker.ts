import ExcelJS from "exceljs";
import { decodeCsv, displayCell, parseCsv, sheetDataFromWorksheet, type CellValue } from "../excel-formatter/logic";
import { buildDashboard, makeDashboardWorkbook, tableFromRows, type ActivityTable, type Dashboard, type DashboardOptions } from "./logic";

type Request =
  | { type: "inspect"; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; csvText: string; fileName: string }
  | { type: "build"; options: DashboardOptions };

type Response =
  | { type: "progress"; progress: number; message: string }
  | { type: "inspected"; fileName: string; sheetName: string; headerRow: number; headers: string[]; rowCount: number }
  | { type: "complete"; dashboard: Omit<Dashboard, "rows">; workbook: ArrayBuffer; fileName: string }
  | { type: "error"; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage(message: Response, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;
let table: ActivityTable | null = null;
let currentFileName = "activity";

function postProgress(progress: number, message: string): void {
  workerContext.postMessage({ type: "progress", progress, message });
}

async function readFile(fileName: string, fileBuffer: ArrayBuffer): Promise<ActivityTable> {
  if (/\.csv$/i.test(fileName)) return tableFromRows(parseCsv(decodeCsv(fileBuffer), { keepEmptyLines: true }), fileName.replace(/\.csv$/i, ""));
  if (!/\.xlsx$/i.test(fileName)) throw new Error("Choose a .csv or .xlsx file.");
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(fileBuffer);
  } catch {
    throw new Error("We couldn't open that Excel workbook. Check that it is a valid .xlsx file and try again.");
  }
  const sheet = workbook.worksheets.find((worksheet) => {
    let hasContent = false;
    worksheet.eachRow((row) => row.eachCell({ includeEmpty: false }, (cell) => {
      if (displayCell(cell.value as CellValue).trim()) hasContent = true;
    }));
    return hasContent;
  }) ?? workbook.worksheets[0];
  if (!sheet) throw new Error("This workbook has no worksheets with data.");
  return tableFromRows(sheetDataFromWorksheet(sheet).rows, sheet.name);
}

workerContext.onmessage = async ({ data }) => {
  try {
    if (data.type === "inspect" || data.type === "sample") {
      table = null;
      currentFileName = data.fileName;
      postProgress(15, "Reading your file…");
      table = data.type === "sample"
        ? tableFromRows(parseCsv(data.csvText, { keepEmptyLines: true }), data.fileName.replace(/\.csv$/i, ""))
        : await readFile(data.fileName, data.fileBuffer);
      workerContext.postMessage({ type: "inspected", fileName: currentFileName, sheetName: table.sheetName, headerRow: table.headerRow, headers: table.headers, rowCount: table.rows.length });
      return;
    }
    if (!table) throw new Error("Choose a file before building the dashboard.");
    postProgress(25, "Counting activities…");
    const dashboard = buildDashboard(table, data.options);
    postProgress(65, "Preparing your Excel report…");
    const workbook = await makeDashboardWorkbook(dashboard, data.options.grouping);
    const base = currentFileName.replace(/\.(csv|xlsx)$/i, "").replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 60) || "activity";
    const { rows: _rows, ...summary } = dashboard;
    postProgress(100, "Your dashboard is ready.");
    workerContext.postMessage({ type: "complete", dashboard: summary, workbook, fileName: `${base}-team-dashboard.xlsx` }, [workbook]);
  } catch (error) {
    workerContext.postMessage({ type: "error", message: error instanceof Error ? error.message : "We couldn't build a dashboard from this file. Please try another CSV or Excel workbook." });
  }
};

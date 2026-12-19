import ExcelJS from "exceljs";
import { decodeCsv, displayCell, parseCsv, sheetDataFromWorksheet, type CellValue } from "../excel-formatter/logic";
import { datasetFromRows, filterRows, makeReportWorkbook, profileDataset, type ChartSpec, type ColumnKind, type Dataset, type Filters, type Kpi } from "./logic";

type Request =
  | { type: "inspect"; fileName: string; fileBuffer: ArrayBuffer; monthFirst: boolean }
  | { type: "sample"; csvText: string; fileName: string; monthFirst: boolean }
  | { type: "reparse"; monthFirst: boolean }
  | { type: "report"; typeId: string; overrides: Record<number, ColumnKind>; filters: Filters; kpis: Kpi[]; charts: ChartSpec[] };

type Response =
  | { type: "progress"; progress: number; message: string }
  | { type: "loaded"; fileName: string; dataset: Dataset }
  | { type: "report"; workbook: ArrayBuffer; fileName: string }
  | { type: "error"; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage(message: Response, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;
let rawRows: CellValue[][] | null = null;
let sheetName = "Data";
let currentFileName = "data";
let dataset: Dataset | null = null;

async function readRows(fileName: string, fileBuffer: ArrayBuffer): Promise<{ rows: CellValue[][]; sheet: string }> {
  if (/\.csv$/i.test(fileName)) return { rows: parseCsv(decodeCsv(fileBuffer), { keepEmptyLines: true }), sheet: fileName.replace(/\.csv$/i, "") };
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
  return { rows: sheetDataFromWorksheet(sheet).rows, sheet: sheet.name };
}

function load(monthFirst: boolean): void {
  if (!rawRows) throw new Error("Choose a file first.");
  workerContext.postMessage({ type: "progress", progress: 60, message: "Working out what each column holds…" });
  dataset = datasetFromRows(rawRows, sheetName, monthFirst);
  workerContext.postMessage({ type: "loaded", fileName: currentFileName, dataset });
}

workerContext.onmessage = async ({ data }) => {
  try {
    if (data.type === "inspect" || data.type === "sample") {
      currentFileName = data.fileName;
      workerContext.postMessage({ type: "progress", progress: 20, message: "Reading your file…" });
      const read = data.type === "sample"
        ? { rows: parseCsv(data.csvText, { keepEmptyLines: true }), sheet: data.fileName.replace(/\.csv$/i, "") }
        : await readRows(data.fileName, data.fileBuffer);
      rawRows = read.rows;
      sheetName = read.sheet;
      load(data.monthFirst);
      return;
    }
    if (data.type === "reparse") {
      load(data.monthFirst);
      return;
    }
    if (!dataset) throw new Error("Choose a file first.");
    workerContext.postMessage({ type: "progress", progress: 50, message: "Preparing your Excel report…" });
    const profiles = profileDataset(dataset, data.overrides);
    const rows = filterRows(dataset, data.filters);
    const workbook = await makeReportWorkbook(dataset, profiles, data.typeId, data.kpis, data.charts, rows);
    const base = currentFileName.replace(/\.(csv|xlsx)$/i, "").replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 60) || "data";
    workerContext.postMessage({ type: "report", workbook, fileName: `${base}-dashboard.xlsx` }, [workbook]);
  } catch (error) {
    workerContext.postMessage({ type: "error", message: error instanceof Error ? error.message : "We couldn't read this file. Please try another CSV or Excel workbook." });
  }
};

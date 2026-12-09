import ExcelJS from "exceljs";
import {
  MAX_ROWS,
  makeMergedWorkbook,
  mergeTables,
  tableFromRows,
  type JoinType,
  type FuzzySensitivity,
  type MergeTable,
} from "./logic";
import {
  decodeCsv,
  displayCell,
  parseCsv,
  sheetDataFromWorksheet,
  type CellValue,
} from "../excel-formatter/logic";

type Side = "A" | "B";
type Request =
  | { type: "inspect"; side: Side; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; csvA: string; csvB: string }
  | {
      type: "merge";
      keyA: number;
      keyB: number;
      joinType: JoinType;
      fuzzy: boolean;
      sensitivity: FuzzySensitivity;
    };

type Response =
  | { type: "progress"; progress: number; message: string }
  | {
      type: "inspected";
      side: Side;
      fileName: string;
      sheetName: string;
      headers: string[];
      rowCount: number;
    }
  | {
      type: "result";
      workbook: ArrayBuffer;
      fileName: string;
      headers: string[];
      previewRows: string[][];
      summary: ReturnType<typeof mergeTables>["summary"];
    }
  | { type: "error"; side?: Side; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage(message: Response, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;
const loaded = new Map<Side, { table: MergeTable; fileName: string; sheetName: string }>();

function postProgress(progress: number, message: string): void {
  workerContext.postMessage({ type: "progress", progress, message });
}

function notifyInspected(side: Side, fileName: string, sheetName: string, table: MergeTable): void {
  loaded.set(side, { table, fileName, sheetName });
  workerContext.postMessage({
    type: "inspected",
    side,
    fileName,
    sheetName,
    headers: table.headers,
    rowCount: table.rows.length,
  });
}

async function readFile(fileName: string, fileBuffer: ArrayBuffer): Promise<{ table: MergeTable; sheetName: string }> {
  if (/\.csv$/i.test(fileName)) {
    return {
      table: tableFromRows(parseCsv(decodeCsv(fileBuffer))),
      sheetName: "CSV",
    };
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
  return {
    table: tableFromRows(sheetDataFromWorksheet(sheet).rows),
    sheetName: sheet.name,
  };
}

function makeSampleTable(csv: string): MergeTable {
  return tableFromRows(parseCsv(csv));
}

async function yieldToWorker(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

workerContext.onmessage = async ({ data }) => {
  try {
    if (data.type === "inspect") {
      loaded.delete(data.side);
      postProgress(10, `Reading file ${data.side}…`);
      const { table, sheetName } = await readFile(data.fileName, data.fileBuffer);
      if (table.rows.length > MAX_ROWS) throw new Error("Each file can contain up to 50,000 data rows.");
      notifyInspected(data.side, data.fileName, sheetName, table);
      postProgress(100, `File ${data.side} is ready.`);
      return;
    }

    if (data.type === "sample") {
      loaded.clear();
      notifyInspected("A", "sample-main.csv", "CSV", makeSampleTable(data.csvA));
      notifyInspected("B", "sample-reference.csv", "CSV", makeSampleTable(data.csvB));
      postProgress(100, "Sample files are ready.");
      return;
    }

    const fileA = loaded.get("A");
    const fileB = loaded.get("B");
    if (!fileA || !fileB) throw new Error("Choose both files before merging.");

    postProgress(15, "Matching keys and building merged rows…");
    await yieldToWorker();
    const result = mergeTables(fileA.table, fileB.table, {
      keyA: data.keyA,
      keyB: data.keyB,
      joinType: data.joinType,
      fuzzy: data.fuzzy,
      sensitivity: data.sensitivity,
    }, (progress) => {
      postProgress(15 + Math.floor(progress * 0.55), "Matching keys and building merged rows…");
    });
    postProgress(75, "Creating your Excel preview…");
    await yieldToWorker();
    const workbook = await makeMergedWorkbook(result);
    const baseName = fileA.fileName.replace(/\.(csv|xlsx)$/i, "") || "spreadsheet";
    const safeName = baseName.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 60) || "spreadsheet";
    postProgress(100, "Your merged workbook is ready.");
    workerContext.postMessage(
      {
        type: "result",
        workbook,
        fileName: `${safeName}-merged.xlsx`,
        headers: result.headers,
        previewRows: result.rows.slice(0, 50).map((row) => result.headers.map((_header, index) => displayCell(row[index] ?? null))),
        summary: result.summary,
      },
      [workbook],
    );
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      ...(data.type === "inspect" ? { side: data.side } : {}),
      message: error instanceof Error ? error.message : "We couldn't merge these files. Check them and try again.",
    });
  }
};

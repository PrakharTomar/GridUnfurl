import ExcelJS from "exceljs";
import { decodeCsv, displayCell, parseCsv, sheetDataFromWorksheet, type CellValue, pickWorksheet } from "../excel-formatter/logic";
import { buildDeck, renderPptx, safeBaseName, tableFromRows, type DeckOptions, type DeckStyle, type DeckTable, type SlideModel, guessColumns, guessHighlightColumn, numericColumns } from "./logic";

type Request =
  | { type: "inspect"; fileName: string; fileBuffer: ArrayBuffer }
  | { type: "sample"; csvText: string; fileName: string }
  | ({ type: "build" } & DeckOptions);

type Response =
  | { type: "progress"; progress: number; message: string }
  | { type: "inspected"; fileName: string; sheetName: string; headerRow: number; headers: string[]; rowCount: number; numericColumns: number[]; guess: ReturnType<typeof guessColumns>; suggestedHighlight: number }
  | { type: "complete"; pptx: ArrayBuffer; fileName: string; slideCount: number; previewSlides: SlideModel[]; warnings: string[]; style: DeckStyle }
  | { type: "error"; message: string };

type WorkerContext = {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage(message: Response, transfer?: Transferable[]): void;
};

const workerContext = globalThis as unknown as WorkerContext;
let table: DeckTable | null = null;
let currentFileName = "spreadsheet";

function postProgress(progress: number, message: string): void {
  workerContext.postMessage({ type: "progress", progress, message });
}

async function readFile(fileName: string, fileBuffer: ArrayBuffer): Promise<DeckTable> {
  if (/\.csv$/i.test(fileName)) return tableFromRows(parseCsv(decodeCsv(fileBuffer), { keepEmptyLines: true }), fileName.replace(/\.csv$/i, ""));
  if (!/\.xlsx$/i.test(fileName)) throw new Error("Choose a .csv or .xlsx file.");
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(fileBuffer);
  } catch {
    throw new Error("We couldn't open that Excel workbook. Check that it is a valid .xlsx file and try again.");
  }
  const sheet = pickWorksheet(workbook);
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
      workerContext.postMessage({
        type: "inspected",
        fileName: currentFileName,
        sheetName: table.sheetName,
        headerRow: table.headerRow,
        headers: table.headers,
        rowCount: table.rows.length,
        numericColumns: numericColumns(table),
        guess: guessColumns(table.headers, table.rows),
        suggestedHighlight: guessHighlightColumn(table, [guessColumns(table.headers, table.rows).titleColumn]),
      });
      return;
    }
    if (!table) throw new Error("Choose a file before making slides.");
    postProgress(20, "Laying out your slides…");
    const deck = buildDeck(table, data);
    postProgress(55, `Writing ${deck.slides.length.toLocaleString()} slides…`);
    const pptx = await renderPptx(deck, data.theme);
    postProgress(100, "Your deck is ready.");
    workerContext.postMessage(
      {
        type: "complete",
        pptx,
        fileName: `${safeBaseName(currentFileName)}-slides.pptx`,
        slideCount: deck.slides.length,
        previewSlides: deck.slides.slice(0, 6),
        warnings: deck.warnings,
        style: deck.style,
      },
      [pptx],
    );
  } catch (error) {
    workerContext.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "We couldn't make slides from this file. Please try another CSV or Excel workbook.",
    });
  }
};

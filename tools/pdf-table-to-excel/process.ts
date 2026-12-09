import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import {
  ConversionError,
  MAX_ROWS,
  createDataSheet,
  createPdfSheets,
  makeWorkbook,
  rowsFromTextItems,
  type ExportMode,
  type ExportSheet,
  type PdfPageRows,
  type PdfTextItem,
} from "./logic";
import {
  decodeCsv,
  displayCell,
  parseCsv,
  sheetDataFromWorksheet,
  type CellValue,
} from "../excel-formatter/logic";

export type ConversionRequest =
  | { type: "convert"; fileName: string; fileBuffer: ArrayBuffer; mode: ExportMode }
  | { type: "sample"; mode: ExportMode };

export type ConversionResult = {
  workbook: ArrayBuffer;
  fileName: string;
  inputType: "PDF" | "CSV" | "XLSX";
  pagesRead: number;
  rowsFound: number;
  sheetCount: number;
  firstSheetName: string;
  headers: string[];
  previewRows: string[][];
};

export type ProgressReporter = (progress: number, message: string) => void;

export async function readPdfPages(
  fileBuffer: ArrayBuffer,
  reportProgress: ProgressReporter = () => undefined,
): Promise<PdfPageRows[]> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(fileBuffer),
    isEvalSupported: false,
  });
  let document: Awaited<typeof loadingTask.promise> | null = null;
  try {
    document = await loadingTask.promise;
    const pages: PdfPageRows[] = [];
    let rowsFound = 0;
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const items: PdfTextItem[] = content.items.flatMap((item) => {
        if (!("str" in item) || typeof item.str !== "string" || !Array.isArray(item.transform)) return [];
        return [{
          text: item.str,
          x: item.transform[4] ?? 0,
          y: item.transform[5] ?? 0,
          width: item.width,
          height: item.height,
        }];
      });
      const rows = rowsFromTextItems(items);
      rowsFound += rows.length;
      if (rowsFound > MAX_ROWS) {
        throw new ConversionError("This PDF contains more than 50,000 extracted rows. Try a smaller PDF.");
      }
      pages.push({ pageNumber, rows });
      reportProgress(
        15 + Math.floor((pageNumber / Math.max(document.numPages, 1)) * 55),
        `Reading page ${pageNumber} of ${document.numPages}…`,
      );
    }
    return pages;
  } catch (error) {
    if (error instanceof ConversionError) throw error;
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") {
      throw new ConversionError("This PDF is password-protected. Choose an unlocked PDF and try again.");
    }
    throw new ConversionError(
      "We couldn't read this PDF. Check that it is a valid, text-based PDF and try again.",
    );
  } finally {
    if (document) await document.destroy();
    else await loadingTask.destroy();
  }
}

export async function createSamplePdf(): Promise<ArrayBuffer> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const entries = [
    ["Item", "Quantity", "Status"],
    ["Paper clips", "24", "Ready"],
    ["Notebook", "8", "On hold"],
    ["Desk labels", "120", "Ready"],
  ];
  entries.forEach((row, rowIndex) => {
    const y = 700 - rowIndex * 30;
    page.drawText(row[0] ?? "", { x: 48, y, size: 12, font });
    page.drawText(row[1] ?? "", { x: 220, y, size: 12, font });
    page.drawText(row[2] ?? "", { x: 350, y, size: 12, font });
  });
  const bytes = await pdf.save();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function readXlsx(fileBuffer: ArrayBuffer): Promise<CellValue[][]> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(fileBuffer);
  } catch {
    throw new ConversionError("We couldn't open that Excel workbook. Check that it is a valid .xlsx file.");
  }

  const worksheet = workbook.worksheets.find((sheet) => {
    let hasContent = false;
    sheet.eachRow((row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (displayCell(cell.value as CellValue).trim() !== "") hasContent = true;
      });
    });
    return hasContent;
  });
  if (!worksheet) throw new ConversionError("This Excel workbook has no worksheet with data.");
  return sheetDataFromWorksheet(worksheet).rows;
}

export async function processFile(
  request: ConversionRequest,
  reportProgress: ProgressReporter = () => undefined,
): Promise<ConversionResult> {
  const fileName = request.type === "sample" ? "sample-inventory.pdf" : request.fileName;
  const fileBuffer = request.type === "sample" ? await createSamplePdf() : request.fileBuffer;
  const extension = fileName.toLocaleLowerCase("en").split(".").pop();
  let inputType: ConversionResult["inputType"];
  let sheets: ExportSheet[];
  let pagesRead = 0;

  if (extension === "pdf") {
    inputType = "PDF";
    reportProgress(10, "Opening your PDF…");
    const pages = await readPdfPages(fileBuffer, reportProgress);
    pagesRead = pages.length;
    sheets = createPdfSheets(pages, request.mode);
  } else if (extension === "csv") {
    inputType = "CSV";
    reportProgress(20, "Reading your CSV…");
    let rows: CellValue[][];
    try {
      rows = parseCsv(decodeCsv(fileBuffer));
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("This file is empty")) {
        throw new ConversionError(error.message);
      }
      throw new ConversionError("We couldn't read this CSV. Check the file format and try again.");
    }
    sheets = [createDataSheet(rows)];
  } else if (extension === "xlsx") {
    inputType = "XLSX";
    reportProgress(20, "Reading your Excel workbook…");
    sheets = [createDataSheet(await readXlsx(fileBuffer))];
  } else {
    throw new ConversionError("Choose a PDF, CSV, or .xlsx file.");
  }

  const rowsFound = sheets.reduce((count, sheet) => count + sheet.rows.length, 0);
  if (rowsFound > MAX_ROWS) {
    throw new ConversionError("This file contains more than 50,000 data rows. Try a smaller file.");
  }
  reportProgress(82, "Preparing your Excel workbook…");
  const workbook = await makeWorkbook(sheets);
  const baseName = fileName.replace(/\.(pdf|csv|xlsx)$/i, "") || "spreadsheet";
  const safeName = baseName.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 60) || "spreadsheet";
  const firstSheet = sheets[0];
  if (!firstSheet) throw new ConversionError("No worksheets were created from this file.");
  return {
    workbook,
    fileName: `${safeName}-tables.xlsx`,
    inputType,
    pagesRead,
    rowsFound,
    sheetCount: sheets.length,
    firstSheetName: firstSheet.name,
    headers: firstSheet.headers,
    previewRows: firstSheet.rows.slice(0, 50).map((row) =>
      firstSheet.headers.map((_header, index) => displayCell(row[index] ?? null)),
    ),
  };
}

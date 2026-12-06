import ExcelJS from "exceljs";
import Papa from "papaparse";

export type CsvAnalysis = {
  headers: string[];
  rows: string[][];
  rowCount: number;
};

export function analyzeCsv(csvText: string): CsvAnalysis {
  const parsed = Papa.parse<string[]>(csvText, {
    skipEmptyLines: "greedy",
  });

  if (parsed.errors.length > 0) {
    throw new Error("We couldn't read this CSV. Check the file format and try again.");
  }

  const [headerRow, ...dataRows] = parsed.data;
  const headers = headerRow?.map((header) => header.trim()) ?? [];

  if (headers.length === 0 || headers.every((header) => header.length === 0)) {
    throw new Error("This CSV doesn't appear to have a header row.");
  }

  if (dataRows.some((row) => row.length !== headers.length)) {
    throw new Error("Some rows have a different number of columns. Please check the CSV and try again.");
  }

  return {
    headers,
    rows: dataRows,
    rowCount: dataRows.length,
  };
}

export async function createXlsx(analysis: CsvAnalysis): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("CSV data");
  sheet.addRow(analysis.headers);
  for (const row of analysis.rows) {
    sheet.addRow(row);
  }
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF2563EB" },
  };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.columns = analysis.headers.map((header, index) => ({
    header,
    key: `column-${index}`,
    width: Math.min(42, Math.max(14, header.length + 4)),
  }));

  const output: unknown = await workbook.xlsx.writeBuffer();
  if (output instanceof ArrayBuffer) return output;
  if (ArrayBuffer.isView(output)) {
    const bytes = new Uint8Array(output.byteLength);
    bytes.set(new Uint8Array(output.buffer, output.byteOffset, output.byteLength));
    return bytes.buffer;
  }
  throw new Error("We couldn't create an Excel file from this CSV.");
}

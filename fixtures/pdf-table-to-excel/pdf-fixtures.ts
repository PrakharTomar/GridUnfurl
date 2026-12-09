import { PDFDocument, StandardFonts } from "pdf-lib";

type PdfFixturePage = {
  rows: string[][];
};

async function createPdf(pages: PdfFixturePage[]): Promise<ArrayBuffer> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const positions = [42, 220, 370, 500, 565];
  for (const fixturePage of pages) {
    const page = document.addPage([612, 792]);
    fixturePage.rows.forEach((row, rowIndex) => {
      const y = 720 - rowIndex * 28;
      row.forEach((value, columnIndex) => {
        const x = positions[columnIndex];
        if (x !== undefined) page.drawText(value, { x, y, size: 11, font });
      });
    });
  }
  const bytes = await document.save();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export function createMultiplePagePdf(): Promise<ArrayBuffer> {
  return createPdf([
    { rows: [["Item", "Quantity", "Status"], ["Paper clips", "24", "Ready"]] },
    { rows: [["Notebook", "8", "On hold"]] },
  ]);
}

export function createUnevenRowsPdf(): Promise<ArrayBuffer> {
  return createPdf([
    { rows: [["Item", "Quantity", "Status"], ["Desk labels", "120"], ["Storage box", "6", "Ready"]] },
  ]);
}

export function createWideColumnsPdf(): Promise<ArrayBuffer> {
  return createPdf([
    {
      rows: [
        ["Code", "Description", "Amount"],
        ["A-100", "Box, small", "1,250.50"],
        ["B-2", "Waiting for review", "0"],
      ],
    },
  ]);
}

export function createBlankPdf(): Promise<ArrayBuffer> {
  return createPdf([{ rows: [] }]);
}

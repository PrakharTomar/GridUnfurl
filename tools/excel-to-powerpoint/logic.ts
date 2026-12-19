import pptxgen from "pptxgenjs";
import {
  displayCell,
  findHeaderRow,
  normalizeHeaders,
  type CellValue,
  dropTrailingTotalRows,
} from "../excel-formatter/logic";

export const MAX_ROWS = 50_000;
export const MAX_SLIDES = 300;
export const MAX_CARD_FIELDS = 8;
export const MAX_TABLE_COLUMNS = 8;
export const MAX_VALUE_LENGTH = 280;

export type DeckMode = "cards" | "table";
export type DeckTheme = "Clean blue" | "Dark" | "Minimal";

export type DeckTable = {
  sheetName: string;
  headerRow: number;
  headers: string[];
  rows: string[][];
};

export type DeckOptions = {
  mode: DeckMode;
  theme: DeckTheme;
  includeTitleSlide: boolean;
  deckTitle: string;
  deckSubtitle: string;
  /** Cards mode: column used as each slide's heading. */
  titleColumn: number;
  /** Cards mode: optional second line under the heading (-1 for none). */
  subtitleColumn: number;
  /** Cards mode: label/value fields shown on each slide. */
  detailColumns: number[];
  /** Table mode: columns shown in the table. */
  tableColumns: number[];
  /** Table mode: data rows per slide. */
  rowsPerSlide: number;
};

export type SlideModel =
  | { kind: "title"; title: string; subtitle: string }
  | { kind: "card"; title: string; subtitle: string; fields: { label: string; value: string }[] }
  | { kind: "table"; title: string; pageLabel: string; headers: string[]; rows: string[][] };

export type Deck = { slides: SlideModel[]; warnings: string[] };

type Palette = { background: string; accent: string; text: string; muted: string; tableHeaderText: string; band: string; line: string };

export const THEMES: Record<DeckTheme, Palette> = {
  "Clean blue": { background: "FFFFFF", accent: "2563EB", text: "0F172A", muted: "64748B", tableHeaderText: "FFFFFF", band: "F1F5F9", line: "E2E8F0" },
  Dark: { background: "0F172A", accent: "60A5FA", text: "F8FAFC", muted: "CBD5E1", tableHeaderText: "0F172A", band: "1E293B", line: "334155" },
  Minimal: { background: "FFFFFF", accent: "0F172A", text: "0F172A", muted: "6B7280", tableHeaderText: "FFFFFF", band: "F9FAFB", line: "E5E7EB" },
};

export function tableFromRows(rows: CellValue[][], sheetName: string): DeckTable {
  if (rows.length === 0 || rows.every((row) => row.every((cell) => displayCell(cell).trim() === ""))) {
    throw new Error("This file is empty. Choose a spreadsheet with a header row and some data.");
  }
  const headerRow = findHeaderRow(rows);
  const rawHeaders = rows[headerRow - 1] ?? [];
  // Trailing "Total" rows would be counted twice, so they are left out.
  const dataRows = dropTrailingTotalRows(rows.slice(headerRow).filter((row) => row.some((cell) => displayCell(cell).trim() !== "")), displayCell).rows;
  if (dataRows.length > MAX_ROWS) {
    throw new Error(`This file has ${dataRows.length.toLocaleString()} data rows. The limit is 50,000.`);
  }
  if (dataRows.length === 0) {
    throw new Error("We found a header row but no data under it. Add some rows and try again.");
  }
  const columnCount = dataRows.reduce((count, row) => Math.max(count, row.length), rawHeaders.length);
  const headers = normalizeHeaders(Array.from({ length: columnCount }, (_value, index) => rawHeaders[index] ?? null));
  return {
    sheetName,
    headerRow,
    headers,
    rows: dataRows.map((row) => Array.from({ length: columnCount }, (_value, index) => displayCell(row[index] ?? null).replace(/\s+/g, " ").trim())),
  };
}

const TITLE_PATTERN = /^(full\s*)?name$|name|title|product|item|company|organi[sz]ation|project|topic/i;
const SUBTITLE_PATTERN = /designation|role|position|job|category|type|company|organi[sz]ation|department|team|city|session/i;

export function guessColumns(headers: string[]): { titleColumn: number; subtitleColumn: number; detailColumns: number[] } {
  const titleColumn = Math.max(0, headers.findIndex((header) => TITLE_PATTERN.test(header.trim())));
  const subtitleColumn = headers.findIndex((header, index) => index !== titleColumn && SUBTITLE_PATTERN.test(header));
  const detailColumns = headers
    .map((_header, index) => index)
    .filter((index) => index !== titleColumn && index !== subtitleColumn)
    .slice(0, 6);
  return { titleColumn, subtitleColumn, detailColumns };
}

function clip(value: string, warnings: Set<string>): string {
  if (value.length <= MAX_VALUE_LENGTH) return value;
  warnings.add(`Some long values were shortened to ${MAX_VALUE_LENGTH} characters so they fit on a slide.`);
  return `${value.slice(0, MAX_VALUE_LENGTH - 1).trimEnd()}…`;
}

function validColumns(columns: number[], headers: string[]): number[] {
  return [...new Set(columns)].filter((column) => Number.isInteger(column) && column >= 0 && column < headers.length);
}

export function countSlides(table: DeckTable, options: DeckOptions): number {
  const body = options.mode === "cards"
    ? table.rows.length
    : Math.ceil(table.rows.length / clampRowsPerSlide(options.rowsPerSlide));
  return body + (options.includeTitleSlide ? 1 : 0);
}

function clampRowsPerSlide(value: number): number {
  return Math.min(20, Math.max(5, Math.round(Number.isFinite(value) ? value : 12)));
}

export function buildDeck(table: DeckTable, options: DeckOptions): Deck {
  const warnings = new Set<string>();
  const slides: SlideModel[] = [];
  const total = countSlides(table, options);
  if (total > MAX_SLIDES) {
    throw new Error(
      options.mode === "cards"
        ? `One slide per row would make ${total.toLocaleString()} slides. The limit is ${MAX_SLIDES}. Filter your sheet first, or switch to Table slides.`
        : `This would make ${total.toLocaleString()} slides. The limit is ${MAX_SLIDES}. Show more rows per slide or filter your sheet first.`,
    );
  }

  const deckTitle = options.deckTitle.trim() || table.sheetName.trim() || "Presentation";
  if (options.includeTitleSlide) {
    slides.push({ kind: "title", title: clip(deckTitle, warnings), subtitle: clip(options.deckSubtitle.trim(), warnings) });
  }

  if (options.mode === "cards") {
    if (options.titleColumn < 0 || options.titleColumn >= table.headers.length) {
      throw new Error("Choose the column to use as each slide's heading.");
    }
    const details = validColumns(options.detailColumns, table.headers)
      .filter((column) => column !== options.titleColumn && column !== options.subtitleColumn);
    if (details.length > MAX_CARD_FIELDS) {
      throw new Error(`Choose up to ${MAX_CARD_FIELDS} detail columns so each slide stays readable.`);
    }
    let untitled = 0;
    table.rows.forEach((row, index) => {
      let title = row[options.titleColumn] ?? "";
      if (!title) {
        untitled += 1;
        title = `Row ${index + 1}`;
      }
      const subtitle = options.subtitleColumn >= 0 ? row[options.subtitleColumn] ?? "" : "";
      const fields = details
        .map((column) => ({ label: table.headers[column], value: row[column] ?? "" }))
        .filter((field) => field.value !== "")
        .map((field) => ({ label: field.label, value: clip(field.value, warnings) }));
      slides.push({ kind: "card", title: clip(title, warnings), subtitle: clip(subtitle, warnings), fields });
    });
    if (untitled > 0) {
      warnings.add(`${untitled.toLocaleString()} ${untitled === 1 ? "row has" : "rows have"} an empty heading, so ${untitled === 1 ? "it was" : "they were"} titled by row number.`);
    }
  } else {
    const columns = validColumns(options.tableColumns, table.headers);
    if (columns.length === 0) throw new Error("Choose at least one column to show in the table.");
    if (columns.length > MAX_TABLE_COLUMNS) {
      throw new Error(`Choose up to ${MAX_TABLE_COLUMNS} columns so the table stays readable.`);
    }
    const perSlide = clampRowsPerSlide(options.rowsPerSlide);
    const pages = Math.ceil(table.rows.length / perSlide);
    for (let page = 0; page < pages; page += 1) {
      const rows = table.rows
        .slice(page * perSlide, (page + 1) * perSlide)
        .map((row) => columns.map((column) => clip(row[column] ?? "", warnings)));
      slides.push({
        kind: "table",
        title: deckTitle,
        pageLabel: pages > 1 ? `${page + 1} of ${pages}` : "",
        headers: columns.map((column) => table.headers[column]),
        rows,
      });
    }
  }

  return { slides, warnings: [...warnings] };
}

const FONT = "Arial";
const SLIDE_W = 13.333;
const SLIDE_H = 7.5;

export async function renderPptx(deck: Deck, theme: DeckTheme): Promise<ArrayBuffer> {
  const palette = THEMES[theme];
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = deck.slides.find((slide) => slide.kind !== "table")?.title ?? "Presentation";
  pptx.author = "GridUnfurl";
  const bodyCount = deck.slides.filter((slide) => slide.kind !== "title").length;
  let bodyIndex = 0;

  for (const model of deck.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: palette.background };

    if (model.kind === "title") {
      slide.addShape(pptx.ShapeType.rect, { x: 0, y: SLIDE_H - 0.35, w: SLIDE_W, h: 0.35, fill: { color: palette.accent }, line: { color: palette.accent } });
      slide.addText(model.title, { x: 0.9, y: 2.3, w: SLIDE_W - 1.8, h: 1.6, fontFace: FONT, fontSize: 44, bold: true, color: palette.text, valign: "bottom", fit: "shrink" });
      if (model.subtitle) {
        slide.addText(model.subtitle, { x: 0.9, y: 4.0, w: SLIDE_W - 1.8, h: 0.9, fontFace: FONT, fontSize: 22, color: palette.muted, valign: "top", fit: "shrink" });
      }
      continue;
    }

    bodyIndex += 1;
    slide.addText(`${bodyIndex} / ${bodyCount}`, { x: SLIDE_W - 2.1, y: SLIDE_H - 0.55, w: 1.6, h: 0.35, fontFace: FONT, fontSize: 10, color: palette.muted, align: "right" });

    if (model.kind === "card") {
      slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.16, h: SLIDE_H, fill: { color: palette.accent }, line: { color: palette.accent } });
      slide.addText(model.title, { x: 0.7, y: 0.55, w: SLIDE_W - 1.4, h: 1.0, fontFace: FONT, fontSize: 34, bold: true, color: palette.text, valign: "middle", fit: "shrink" });
      if (model.subtitle) {
        slide.addText(model.subtitle, { x: 0.7, y: 1.5, w: SLIDE_W - 1.4, h: 0.6, fontFace: FONT, fontSize: 20, color: palette.accent, valign: "top", fit: "shrink" });
      }
      const twoColumns = model.fields.length > 4;
      const columnWidth = twoColumns ? 5.8 : SLIDE_W - 1.4;
      const rowsPerColumn = twoColumns ? Math.ceil(model.fields.length / 2) : model.fields.length;
      const top = 2.45;
      const rowHeight = Math.min(1.05, (SLIDE_H - top - 0.8) / Math.max(rowsPerColumn, 1));
      model.fields.forEach((field, index) => {
        const column = twoColumns ? Math.floor(index / rowsPerColumn) : 0;
        const row = twoColumns ? index % rowsPerColumn : index;
        const x = 0.7 + column * (columnWidth + 0.5);
        const y = top + row * rowHeight;
        slide.addText(
          [
            { text: field.label.toUpperCase(), options: { fontSize: 11, bold: true, color: palette.muted, breakLine: true } },
            { text: field.value, options: { fontSize: 17, color: palette.text } },
          ],
          { x, y, w: columnWidth, h: rowHeight - 0.08, fontFace: FONT, valign: "top", fit: "shrink", margin: 0 },
        );
      });
      continue;
    }

    slide.addText(model.title, { x: 0.6, y: 0.35, w: SLIDE_W - 3.2, h: 0.8, fontFace: FONT, fontSize: 26, bold: true, color: palette.text, valign: "middle", fit: "shrink" });
    if (model.pageLabel) {
      slide.addText(model.pageLabel, { x: SLIDE_W - 2.6, y: 0.45, w: 2.0, h: 0.6, fontFace: FONT, fontSize: 12, color: palette.muted, align: "right" });
    }
    const header = model.headers.map((text) => ({
      text,
      options: { bold: true, color: palette.tableHeaderText, fill: { color: palette.accent }, fontSize: 12 },
    }));
    const body = model.rows.map((row, rowIndex) =>
      row.map((text) => ({
        text,
        options: { color: palette.text, fill: { color: rowIndex % 2 ? palette.band : palette.background }, fontSize: 11 },
      })),
    );
    const width = SLIDE_W - 1.2;
    slide.addTable([header, ...body], {
      x: 0.6,
      y: 1.3,
      w: width,
      colW: model.headers.map(() => width / model.headers.length),
      fontFace: FONT,
      border: { type: "solid", pt: 0.5, color: palette.line },
      valign: "middle",
      margin: 0.06,
      autoPage: false,
    });
  }

  return (await pptx.write({ outputType: "arraybuffer" })) as ArrayBuffer;
}

export function safeBaseName(fileName: string): string {
  const base = fileName.replace(/\.(csv|xlsx)$/i, "") || "slides";
  return base.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").slice(0, 60) || "slides";
}

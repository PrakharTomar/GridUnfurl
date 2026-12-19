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

export type DeckMode = "cards" | "grid" | "table";
export type TextAlign = "left" | "center" | "right";
/** How the details on a card are laid out. */
export type FieldStyle = "list" | "boxes" | "side-by-side";
export const CARDS_PER_SLIDE = [2, 3, 4, 6, 8] as const;
export type CardsPerSlide = (typeof CARDS_PER_SLIDE)[number];
export const BIG_DECK = 40;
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
  /** Cards and grid: text alignment. */
  align?: TextAlign;
  /** Cards and grid: how details are shown. */
  fieldStyle?: FieldStyle;
  /** Grid mode: cards on each slide. */
  cardsPerSlide?: CardsPerSlide;
  /** Column shown as a big featured number (-1 for none). */
  highlightColumn?: number;
  /** Sort rows by the featured number, highest first. */
  sortByHighlight?: boolean;
  /** Only use the first N rows (0 = all). Applied after sorting. */
  rowLimit?: number;
  /** Add a bar chart of the top 10 by the featured number. */
  includeChart?: boolean;
};

export type CardModel = { title: string; subtitle: string; highlight?: { label: string; value: string }; fields: { label: string; value: string }[] };

export type SlideModel =
  | { kind: "title"; title: string; subtitle: string }
  | ({ kind: "card" } & CardModel)
  | { kind: "grid"; title: string; pageLabel: string; perSlide: CardsPerSlide; cards: CardModel[] }
  | { kind: "chart"; title: string; valueLabel: string; labels: string[]; values: number[] }
  | { kind: "table"; title: string; pageLabel: string; headers: string[]; rows: string[][] };

export type DeckStyle = { align: TextAlign; fieldStyle: FieldStyle };
export type Deck = { slides: SlideModel[]; warnings: string[]; style: DeckStyle };

/** Reads "1,417,492,000", "₹4.2", "17.2%" as numbers. */
export function numberFrom(value: string): number | null {
  const cleaned = value.replace(/[₹$€£,\s%]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!cleaned || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(cleaned)) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

/** Big plain numbers get thousands separators: 1417492000 -> 1,417,492,000. */
export function formatFeatured(value: string): string {
  if (!/^-?\d{4,}(?:\.\d+)?$/.test(value.trim())) return value;
  return Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** Columns where at least 80% of filled cells are numbers. */
export function numericColumns(table: DeckTable): number[] {
  return table.headers.map((_header, column) => column).filter((column) => {
    let filled = 0;
    let numbers = 0;
    for (const row of table.rows) {
      const value = row[column] ?? "";
      if (!value) continue;
      filled += 1;
      if (numberFrom(value) !== null) numbers += 1;
    }
    return filled > 0 && numbers / filled >= 0.8;
  });
}

const HIGHLIGHT_HINT = /population|revenue|sales|amount|total|price|cost|value|score|marks|count|budget|salary|profit|units|qty|quantity|views|followers/i;
const NOT_A_HIGHLIGHT = /\b(id|no|number|phone|mobile|pin|zip|year|rank|code|s\.?no)\b/i;

/** Best column to feature as a big number, or -1. */
export function guessHighlightColumn(table: DeckTable, exclude: number[] = []): number {
  const candidates = numericColumns(table).filter((column) => !exclude.includes(column) && !NOT_A_HIGHLIGHT.test(table.headers[column] ?? ""));
  return candidates.find((column) => HIGHLIGHT_HINT.test(table.headers[column] ?? "")) ?? candidates[0] ?? -1;
}

function fieldsPerGridCard(cardsPerSlide: CardsPerSlide): number {
  return cardsPerSlide >= 6 ? (cardsPerSlide >= 8 ? 2 : 3) : cardsPerSlide >= 3 ? 4 : 6;
}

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
const SUBTITLE_PATTERN = /designation|role|position|job|category|type|company|organi[sz]ation|department|team|city|session|region|segment|group|state/i;

/**
 * Pick the heading, second line and details. Header names decide first; when no
 * header looks like a name, the text column with the most distinct values wins
 * (so "Country" beats "Region"), and a grouping column like Region becomes the
 * second line.
 */
export function guessColumns(headers: string[], rows: string[][] = []): { titleColumn: number; subtitleColumn: number; detailColumns: number[] } {
  let titleColumn = headers.findIndex((header) => TITLE_PATTERN.test(header.trim()));
  let subtitleColumn = -1;
  if (titleColumn < 0 && rows.length > 0) {
    const sample = rows.slice(0, 500);
    const stats = headers.map((_header, column) => {
      const values = sample.map((row) => row[column] ?? "").filter((value) => value !== "");
      const textual = values.filter((value) => numberFrom(value) === null).length;
      return { column, filled: values.length, textual, distinct: new Set(values).size };
    });
    const text = stats.filter((stat) => stat.filled > 0 && stat.textual / stat.filled >= 0.8);
    const best = [...text].sort((a, b) => b.distinct / b.filled - a.distinct / a.filled || a.column - b.column)[0];
    if (best) {
      titleColumn = best.column;
      const group = text.find((stat) => stat.column !== best.column && stat.distinct > 1 && stat.distinct <= Math.max(2, stat.filled / 2));
      if (group) subtitleColumn = group.column;
    }
  }
  titleColumn = Math.max(0, titleColumn);
  if (subtitleColumn < 0) subtitleColumn = headers.findIndex((header, index) => index !== titleColumn && SUBTITLE_PATTERN.test(header));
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

function selectRows(table: DeckTable, options: DeckOptions): string[][] {
  let rows = table.rows;
  const highlight = options.highlightColumn ?? -1;
  if (options.sortByHighlight && highlight >= 0) {
    rows = [...rows].sort((a, b) => (numberFrom(b[highlight] ?? "") ?? -Infinity) - (numberFrom(a[highlight] ?? "") ?? -Infinity));
  }
  const limit = Math.max(0, Math.floor(options.rowLimit ?? 0));
  return limit > 0 ? rows.slice(0, limit) : rows;
}

function cardsPerSlide(options: DeckOptions): CardsPerSlide {
  return CARDS_PER_SLIDE.includes(options.cardsPerSlide as CardsPerSlide) ? (options.cardsPerSlide as CardsPerSlide) : 6;
}

function chartable(table: DeckTable, options: DeckOptions): boolean {
  const highlight = options.highlightColumn ?? -1;
  return Boolean(options.includeChart) && options.mode !== "table" && highlight >= 0 && numericColumns(table).includes(highlight);
}

export function countSlides(table: DeckTable, options: DeckOptions): number {
  const rows = selectRows(table, options).length;
  const body = options.mode === "cards"
    ? rows
    : options.mode === "grid"
      ? Math.ceil(rows / cardsPerSlide(options))
      : Math.ceil(rows / clampRowsPerSlide(options.rowsPerSlide));
  return body + (options.includeTitleSlide ? 1 : 0) + (chartable(table, options) ? 1 : 0);
}

function clampRowsPerSlide(value: number): number {
  return Math.min(20, Math.max(5, Math.round(Number.isFinite(value) ? value : 12)));
}

export function buildDeck(table: DeckTable, options: DeckOptions): Deck {
  const warnings = new Set<string>();
  const slides: SlideModel[] = [];
  const style: DeckStyle = { align: options.align ?? "left", fieldStyle: options.fieldStyle ?? "list" };
  const total = countSlides(table, options);
  if (total > MAX_SLIDES) {
    throw new Error(
      options.mode === "table"
        ? `This would make ${total.toLocaleString()} slides. The limit is ${MAX_SLIDES}. Show more rows per slide or use fewer rows.`
        : `This would make ${total.toLocaleString()} slides. The limit is ${MAX_SLIDES}. Use the card grid, or limit the number of rows.`,
    );
  }
  const rows = selectRows(table, options);
  const highlight = options.highlightColumn !== undefined && options.highlightColumn >= 0 && options.highlightColumn < table.headers.length ? options.highlightColumn : -1;

  const deckTitle = options.deckTitle.trim() || table.sheetName.trim() || "Presentation";
  if (options.includeTitleSlide) {
    slides.push({ kind: "title", title: clip(deckTitle, warnings), subtitle: clip(options.deckSubtitle.trim(), warnings) });
  }

  if (chartable(table, options)) {
    const top = [...rows]
      .map((row, index) => ({ label: row[options.titleColumn] || `Row ${index + 1}`, value: numberFrom(row[highlight] ?? "") }))
      .filter((item): item is { label: string; value: number } => item.value !== null)
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
    if (top.length >= 2) {
      slides.push({ kind: "chart", title: `Top ${top.length} by ${table.headers[highlight]}`, valueLabel: table.headers[highlight] ?? "", labels: top.map((item) => clip(item.label, warnings).slice(0, 40)), values: top.map((item) => item.value) });
    } else {
      warnings.add("The chart slide was skipped because fewer than two rows have a number to chart.");
    }
  }

  if (options.mode === "cards" || options.mode === "grid") {
    if (options.titleColumn < 0 || options.titleColumn >= table.headers.length) {
      throw new Error("Choose the column to use as each slide's heading.");
    }
    const details = validColumns(options.detailColumns, table.headers)
      .filter((column) => column !== options.titleColumn && column !== options.subtitleColumn && column !== highlight);
    if (details.length > MAX_CARD_FIELDS) {
      throw new Error(`Choose up to ${MAX_CARD_FIELDS} detail columns so each slide stays readable.`);
    }
    const perCard = options.mode === "grid" ? fieldsPerGridCard(cardsPerSlide(options)) : MAX_CARD_FIELDS;
    let untitled = 0;
    let trimmedFields = false;
    const cards: CardModel[] = rows.map((row, index) => {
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
      if (fields.length > perCard) trimmedFields = true;
      const card: CardModel = { title: clip(title, warnings), subtitle: clip(subtitle, warnings), fields: fields.slice(0, perCard) };
      if (highlight >= 0 && row[highlight]) card.highlight = { label: table.headers[highlight], value: formatFeatured(clip(row[highlight], warnings)) };
      return card;
    });
    if (options.mode === "cards") {
      for (const card of cards) slides.push({ kind: "card", ...card });
    } else {
      const per = cardsPerSlide(options);
      const pages = Math.ceil(cards.length / per);
      for (let page = 0; page < pages; page += 1) {
        slides.push({ kind: "grid", title: deckTitle, pageLabel: pages > 1 ? `${page + 1} of ${pages}` : "", perSlide: per, cards: cards.slice(page * per, (page + 1) * per) });
      }
      if (trimmedFields) warnings.add(`With ${per} cards per slide, each card shows up to ${perCard} details. Use fewer cards per slide to show more.`);
    }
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
    const pages = Math.ceil(rows.length / perSlide);
    for (let page = 0; page < pages; page += 1) {
      const pageRows = rows
        .slice(page * perSlide, (page + 1) * perSlide)
        .map((row) => columns.map((column) => clip(row[column] ?? "", warnings)));
      slides.push({
        kind: "table",
        title: deckTitle,
        pageLabel: pages > 1 ? `${page + 1} of ${pages}` : "",
        headers: columns.map((column) => table.headers[column]),
        rows: pageRows,
      });
    }
  }

  return { slides, warnings: [...warnings], style };
}

const FONT = "Arial";
const SLIDE_W = 13.333;
const SLIDE_H = 7.5;

type Pptx = InstanceType<typeof pptxgen>;
type Slide = ReturnType<Pptx["addSlide"]>;
type Box = { x: number; y: number; w: number; h: number };
type Sizes = { label: number; value: number };
type Field = { label: string; value: string };

/** Lay out label/value details inside a box in the chosen style. */
function drawFields(pptx: Pptx, slide: Slide, fields: Field[], box: Box, style: DeckStyle, palette: Palette, sizes: Sizes): void {
  if (fields.length === 0 || box.h <= 0.2) return;
  const align = style.align;

  if (style.fieldStyle === "boxes") {
    const n = fields.length;
    const cols = n <= 2 ? n : n <= 4 ? 2 : n <= 6 ? 3 : 4;
    const rows = Math.ceil(n / cols);
    const gap = Math.min(0.2, box.w * 0.02, box.h * 0.08);
    const w = (box.w - gap * (cols - 1)) / cols;
    const h = Math.min(1.25, (box.h - gap * (rows - 1)) / rows);
    const valueSize = Math.max(7, Math.min(sizes.value, Math.floor(h * 72 * 0.34)));
    const labelSize = Math.max(5, Math.min(sizes.label, Math.floor(h * 72 * 0.2)));
    fields.forEach((field, index) => {
      const x = box.x + (index % cols) * (w + gap);
      const y = box.y + Math.floor(index / cols) * (h + gap);
      slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.08, fill: { color: palette.band }, line: { color: palette.line, width: 0.75 } });
      slide.addText(
        [
          { text: field.label.toUpperCase(), options: { fontSize: labelSize, bold: true, color: palette.muted, breakLine: true } },
          { text: field.value, options: { fontSize: valueSize, color: palette.text } },
        ],
        { x: x + 0.08, y: y + 0.03, w: w - 0.16, h: h - 0.06, fontFace: FONT, align, valign: "middle", fit: "shrink", margin: 0 },
      );
    });
    return;
  }

  if (style.fieldStyle === "side-by-side") {
    const rowH = Math.min(sizes.value / 28 + 0.22, box.h / fields.length);
    const valueSize = Math.max(7, Math.min(sizes.value, Math.floor(rowH * 72 * 0.5)));
    const labelSize = Math.max(6, Math.min(sizes.label + 1, valueSize));
    const labelW = box.w * 0.38;
    const labelAlign = align === "center" ? "right" : "left";
    const valueAlign = align === "right" ? "right" : "left";
    fields.forEach((field, index) => {
      const y = box.y + index * rowH;
      slide.addText(field.label, { x: box.x, y, w: labelW - 0.1, h: rowH, fontFace: FONT, fontSize: labelSize, bold: true, color: palette.muted, align: labelAlign, valign: "middle", fit: "shrink", margin: 0 });
      slide.addText(field.value, { x: box.x + labelW + 0.1, y, w: box.w - labelW - 0.1, h: rowH, fontFace: FONT, fontSize: valueSize, color: palette.text, align: valueAlign, valign: "middle", fit: "shrink", margin: 0 });
      if (index < fields.length - 1) {
        slide.addShape(pptx.ShapeType.line, { x: box.x, y: y + rowH, w: box.w, h: 0, line: { color: palette.line, width: 0.75 } });
      }
    });
    return;
  }

  // list: label above value, in one or two columns (two sooner when space is short)
  const roomy = box.h >= fields.length * (sizes.value / 17 + 0.1);
  const twoColumns = fields.length > 1 && box.w > 3 && (fields.length > 4 || !roomy);
  const gap = 0.4;
  const columnWidth = twoColumns ? (box.w - gap) / 2 : box.w;
  const perColumn = twoColumns ? Math.ceil(fields.length / 2) : fields.length;
  const rowHeight = Math.min(sizes.value / 17 + 0.45, box.h / Math.max(perColumn, 1));
  const valueSize = Math.max(7, Math.min(sizes.value, Math.floor(rowHeight * 72 * 0.42)));
  const labelSize = Math.max(5, Math.min(sizes.label, Math.floor(rowHeight * 72 * 0.24)));
  fields.forEach((field, index) => {
    const column = twoColumns ? Math.floor(index / perColumn) : 0;
    const row = twoColumns ? index % perColumn : index;
    slide.addText(
      [
        { text: field.label.toUpperCase(), options: { fontSize: labelSize, bold: true, color: palette.muted, breakLine: true } },
        { text: field.value, options: { fontSize: valueSize, color: palette.text } },
      ],
      { x: box.x + column * (columnWidth + gap), y: box.y + row * rowHeight, w: columnWidth, h: rowHeight - 0.06, fontFace: FONT, align, valign: "top", fit: "shrink", margin: 0 },
    );
  });
}

function accentBar(pptx: Pptx, slide: Slide, align: TextAlign, palette: Palette): void {
  const fill = { fill: { color: palette.accent }, line: { color: palette.accent } };
  if (align === "center") slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: SLIDE_W, h: 0.14, ...fill });
  else if (align === "right") slide.addShape(pptx.ShapeType.rect, { x: SLIDE_W - 0.16, y: 0, w: 0.16, h: SLIDE_H, ...fill });
  else slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.16, h: SLIDE_H, ...fill });
}

const GRID_SHAPE: Record<CardsPerSlide, [number, number]> = { 2: [2, 1], 3: [3, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2] };

export async function renderPptx(deck: Deck, theme: DeckTheme): Promise<ArrayBuffer> {
  const palette = THEMES[theme];
  const style = deck.style ?? { align: "left", fieldStyle: "list" };
  const align = style.align;
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = deck.slides.find((slide) => slide.kind === "title")?.title ?? deck.slides[0]?.title ?? "Presentation";
  pptx.author = "GridUnfurl";
  const bodyCount = deck.slides.filter((slide) => slide.kind !== "title").length;
  let bodyIndex = 0;

  for (const model of deck.slides) {
    const slide = pptx.addSlide();
    slide.background = { color: palette.background };

    if (model.kind === "title") {
      slide.addShape(pptx.ShapeType.rect, { x: 0, y: SLIDE_H - 0.35, w: SLIDE_W, h: 0.35, fill: { color: palette.accent }, line: { color: palette.accent } });
      slide.addText(model.title, { x: 0.9, y: 2.3, w: SLIDE_W - 1.8, h: 1.6, fontFace: FONT, fontSize: 44, bold: true, color: palette.text, align, valign: "bottom", fit: "shrink" });
      if (model.subtitle) {
        slide.addText(model.subtitle, { x: 0.9, y: 4.0, w: SLIDE_W - 1.8, h: 0.9, fontFace: FONT, fontSize: 22, color: palette.muted, align, valign: "top", fit: "shrink" });
      }
      continue;
    }

    bodyIndex += 1;
    slide.addText(`${bodyIndex} / ${bodyCount}`, { x: SLIDE_W - 2.1, y: SLIDE_H - 0.55, w: 1.6, h: 0.35, fontFace: FONT, fontSize: 10, color: palette.muted, align: "right" });

    if (model.kind === "card") {
      accentBar(pptx, slide, align, palette);
      const x = 0.75;
      const w = SLIDE_W - 1.5;
      slide.addText(model.title, { x, y: 0.55, w, h: 1.0, fontFace: FONT, fontSize: 34, bold: true, color: palette.text, align, valign: "middle", fit: "shrink" });
      let top = 1.55;
      if (model.subtitle) {
        slide.addText(model.subtitle, { x, y: top, w, h: 0.6, fontFace: FONT, fontSize: 20, color: palette.accent, align, valign: "top", fit: "shrink" });
        top += 0.65;
      }
      if (model.highlight) {
        slide.addText(model.highlight.value, { x, y: top + 0.1, w, h: 1.1, fontFace: FONT, fontSize: 54, bold: true, color: palette.accent, align, valign: "middle", fit: "shrink" });
        slide.addText(model.highlight.label.toUpperCase(), { x, y: top + 1.2, w, h: 0.35, fontFace: FONT, fontSize: 12, bold: true, color: palette.muted, align });
        top += 1.75;
      } else {
        top += 0.3;
      }
      const fieldW = style.fieldStyle === "list" && model.fields.length <= 4 && align === "center" ? 7 : w;
      drawFields(pptx, slide, model.fields, { x: x + (w - fieldW) / 2, y: top, w: fieldW, h: SLIDE_H - top - 0.8 }, style, palette, { label: 11, value: 17 });
      continue;
    }

    if (model.kind === "grid") {
      slide.addText(model.title, { x: 0.6, y: 0.3, w: SLIDE_W - 3.2, h: 0.7, fontFace: FONT, fontSize: 24, bold: true, color: palette.text, valign: "middle", fit: "shrink" });
      if (model.pageLabel) slide.addText(model.pageLabel, { x: SLIDE_W - 2.6, y: 0.4, w: 2.0, h: 0.5, fontFace: FONT, fontSize: 12, color: palette.muted, align: "right" });
      // Same grid on every slide, so a short last page keeps the card size.
      const [cols, rows] = GRID_SHAPE[model.perSlide] ?? GRID_SHAPE[6];
      const area = { x: 0.6, y: 1.2, w: SLIDE_W - 1.2, h: SLIDE_H - 1.2 - 0.75 };
      const gap = 0.25;
      const cw = (area.w - gap * (cols - 1)) / cols;
      const ch = (area.h - gap * (rows - 1)) / rows;
      const scale = Math.min(1, ch / 2.6, cw / 3.4);
      model.cards.forEach((card, index) => {
        const cx = area.x + (index % cols) * (cw + gap);
        const cy = area.y + Math.floor(index / cols) * (ch + gap);
        slide.addShape(pptx.ShapeType.roundRect, { x: cx, y: cy, w: cw, h: ch, rectRadius: 0.1, fill: { color: palette.band }, line: { color: palette.line, width: 0.75 } });
        slide.addShape(pptx.ShapeType.rect, { x: cx + 0.15, y: cy, w: cw - 0.3, h: 0.06, fill: { color: palette.accent }, line: { color: palette.accent } });
        const ix = cx + 0.22;
        const iw = cw - 0.44;
        let y = cy + 0.18;
        const titleH = 0.3 + 0.15 * scale;
        slide.addText(card.title, { x: ix, y, w: iw, h: titleH, fontFace: FONT, fontSize: Math.round(14 * scale + 4), bold: true, color: palette.text, align, valign: "middle", fit: "shrink", margin: 0 });
        y += titleH;
        if (card.subtitle) {
          slide.addText(card.subtitle, { x: ix, y, w: iw, h: 0.26, fontFace: FONT, fontSize: Math.round(8 * scale + 3), color: palette.accent, align, valign: "top", fit: "shrink", margin: 0 });
          y += 0.28;
        }
        if (card.highlight) {
          slide.addText(card.highlight.value, { x: ix, y: y + 0.02, w: iw, h: 0.42, fontFace: FONT, fontSize: Math.round(18 * scale + 4), bold: true, color: palette.accent, align, valign: "middle", fit: "shrink", margin: 0 });
          slide.addText(card.highlight.label.toUpperCase(), { x: ix, y: y + 0.44, w: iw, h: 0.18, fontFace: FONT, fontSize: Math.round(5 * scale + 3), bold: true, color: palette.muted, align, valign: "top", margin: 0 });
          y += 0.7;
        } else {
          y += 0.08;
        }
        drawFields(pptx, slide, card.fields, { x: ix, y, w: iw, h: cy + ch - 0.14 - y }, style, palette, { label: Math.round(4 * scale + 4), value: Math.round(6 * scale + 6) });
      });
      continue;
    }

    if (model.kind === "chart") {
      slide.addText(model.title, { x: 0.6, y: 0.35, w: SLIDE_W - 1.2, h: 0.8, fontFace: FONT, fontSize: 26, bold: true, color: palette.text, align, valign: "middle", fit: "shrink" });
      slide.addChart(
        pptx.ChartType.bar,
        // Bar charts draw the first item at the bottom, so reverse to put the largest on top.
        [{ name: model.valueLabel || "Value", labels: [...model.labels].reverse(), values: [...model.values].reverse() }],
        {
          x: 0.6, y: 1.3, w: SLIDE_W - 1.2, h: SLIDE_H - 2.1,
          barDir: "bar",
          chartColors: [palette.accent],
          showValue: true,
          dataLabelFormatCode: "#,##0",
          dataLabelColor: palette.text,
          dataLabelFontSize: 11,
          catAxisLabelColor: palette.text,
          catAxisLabelFontSize: 12,
          catAxisLabelFontFace: FONT,
          valAxisHidden: true,
          valGridLine: { style: "none" },
          showLegend: false,
          barGapWidthPct: 45,
        },
      );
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

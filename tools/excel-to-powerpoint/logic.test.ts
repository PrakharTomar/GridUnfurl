import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { decodeCsv, parseCsv, sheetDataFromWorksheet } from "../excel-formatter/logic";
import {
  MAX_SLIDES,
  buildDeck,
  countSlides,
  guessColumns,
  renderPptx,
  tableFromRows,
  type DeckOptions,
  type DeckTable,
} from "./logic";

const fixtures = join(process.cwd(), "fixtures", "excel-to-powerpoint");

function bytes(name: string): ArrayBuffer {
  const buffer = readFileSync(join(fixtures, name));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

function csv(name: string): DeckTable {
  return tableFromRows(parseCsv(decodeCsv(bytes(name)), { keepEmptyLines: true }), name);
}

async function xlsx(name: string): Promise<DeckTable> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes(name));
  const sheet = workbook.worksheets[0];
  return tableFromRows(sheetDataFromWorksheet(sheet).rows, sheet.name);
}

function options(table: DeckTable, overrides: Partial<DeckOptions> = {}): DeckOptions {
  const guess = guessColumns(table.headers);
  return {
    mode: "cards",
    theme: "Clean blue",
    includeTitleSlide: true,
    deckTitle: "",
    deckSubtitle: "",
    titleColumn: guess.titleColumn,
    subtitleColumn: guess.subtitleColumn,
    detailColumns: guess.detailColumns,
    tableColumns: table.headers.map((_header, index) => index).slice(0, 8),
    rowsPerSlide: 12,
    ...overrides,
  };
}

async function slideXml(buffer: ArrayBuffer): Promise<string[]> {
  const zip = await JSZip.loadAsync(buffer);
  const names = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)![1]) - Number(/(\d+)\.xml$/.exec(b)![1]));
  return Promise.all(names.map((name) => zip.file(name)!.async("string")));
}

describe("excel to powerpoint: reading", () => {
  it("reads a CSV with quoted commas and guesses heading and subtitle columns", () => {
    const table = csv("speakers.csv");
    expect(table.headers).toEqual(["Name", "Designation", "Organisation", "Session", "Time", "Bio"]);
    expect(table.rows).toHaveLength(7);
    expect(guessColumns(table.headers)).toEqual({ titleColumn: 0, subtitleColumn: 1, detailColumns: [2, 3, 4, 5] });
    expect(table.rows[1][0]).toBe("priya NAIR");
  });

  it("finds the header below a merged title, skips blank rows and keeps leading zeros", async () => {
    const table = await xlsx("products.xlsx");
    expect(table.headerRow).toBe(3);
    expect(table.headers[0]).toBe("SKU");
    expect(table.rows).toHaveLength(5);
    expect(table.rows[0][0]).toBe("00123");
    expect(guessColumns(table.headers).titleColumn).toBe(1);
  });

  it("reads a semicolon CSV", () => {
    const table = csv("monthly-report.csv");
    expect(table.headers).toHaveLength(10);
    expect(table.rows).toHaveLength(130);
  });

  it("rejects an empty file and a header with no data in plain language", () => {
    expect(() => tableFromRows([], "Empty")).toThrow(/empty/);
    expect(() => tableFromRows([["Name", "Email"]], "Headers")).toThrow(/no data/);
  });
});

describe("excel to powerpoint: deck building", () => {
  it("makes a title slide plus one card slide per row", () => {
    const table = csv("speakers.csv");
    const deck = buildDeck(table, options(table, { deckTitle: "Speaker line-up", deckSubtitle: "Sample event" }));
    expect(deck.slides).toHaveLength(8);
    expect(deck.slides[0]).toEqual({ kind: "title", title: "Speaker line-up", subtitle: "Sample event" });
    const first = deck.slides[1];
    expect(first.kind === "card" && first.title).toBe("Aarav Mehta");
    expect(first.kind === "card" && first.subtitle).toBe("Head of Data");
    expect(first.kind === "card" && first.fields.map((field) => field.label)).toEqual(["Organisation", "Session", "Time", "Bio"]);
  });

  it("skips empty fields, titles empty headings by row number and shortens long values", () => {
    const table = csv("speakers.csv");
    const deck = buildDeck(table, options(table));
    const priya = deck.slides[2];
    expect(priya.kind === "card" && priya.fields.map((field) => field.label)).not.toContain("Bio");
    const untitled = deck.slides[4];
    expect(untitled.kind === "card" && untitled.title).toBe("Row 4");
    const kavya = deck.slides[3];
    const bio = kavya.kind === "card" ? kavya.fields.find((field) => field.label === "Bio")!.value : "";
    expect(bio.length).toBe(280);
    expect(bio.endsWith("…")).toBe(true);
    expect(deck.warnings.join(" ")).toMatch(/1 row has an empty heading/);
    expect(deck.warnings.join(" ")).toMatch(/shortened/);
  });

  it("uses the sheet name as the deck title when none is given", () => {
    const table = csv("speakers.csv");
    const deck = buildDeck(table, options(table));
    expect(deck.slides[0].kind === "title" && deck.slides[0].title).toBe("speakers.csv");
  });

  it("splits a table across slides with the header repeated and page labels", () => {
    const table = csv("monthly-report.csv");
    const deck = buildDeck(table, options(table, { mode: "table", includeTitleSlide: false, rowsPerSlide: 12, deckTitle: "Monthly report" }));
    expect(deck.slides).toHaveLength(11);
    expect(deck.slides.every((slide) => slide.kind === "table" && slide.headers[0] === "Month")).toBe(true);
    const last = deck.slides[10];
    expect(last.kind === "table" && last.rows).toHaveLength(10);
    expect(last.kind === "table" && last.pageLabel).toBe("11 of 11");
  });

  it("limits table columns and detail fields with clear messages", () => {
    const table = csv("monthly-report.csv");
    expect(() => buildDeck(table, options(table, { mode: "table", tableColumns: [0, 1, 2, 3, 4, 5, 6, 7, 8] }))).toThrow(/up to 8 columns/);
    expect(() => buildDeck(table, options(table, { mode: "table", tableColumns: [] }))).toThrow(/at least one column/);
    expect(() => buildDeck(table, options(table, { subtitleColumn: -1, detailColumns: [1, 2, 3, 4, 5, 6, 7, 8, 9] }))).toThrow(/up to 8 detail/);
  });

  it("refuses decks above the slide limit before building anything", () => {
    const rows = Array.from({ length: 50_000 }, (_value, index) => [`Person ${index}`, `${index}`]);
    const table = tableFromRows([["Name", "Number"], ...rows], "Big");
    const started = Date.now();
    expect(countSlides(table, options(table))).toBe(50_001);
    expect(() => buildDeck(table, options(table))).toThrow(new RegExp(`limit is ${MAX_SLIDES}`));
    expect(() => buildDeck(table, options(table, { mode: "table", rowsPerSlide: 20 }))).toThrow(/more rows per slide/);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe("excel to powerpoint: pptx output", () => {
  it("writes one slide per model with the text in place", async () => {
    const table = csv("speakers.csv");
    const deck = buildDeck(table, options(table, { deckTitle: "Speaker line-up" }));
    const slides = await slideXml(await renderPptx(deck, "Clean blue"));
    expect(slides).toHaveLength(8);
    expect(slides[0]).toContain("Speaker line-up");
    expect(slides[1]).toContain("Aarav Mehta");
    expect(slides[1]).toContain("ORGANISATION");
    expect(slides[1]).toContain("1 / 7");
  });

  it("writes real tables in every theme", async () => {
    const table = await xlsx("products.xlsx");
    for (const theme of ["Clean blue", "Dark", "Minimal"] as const) {
      const deck = buildDeck(table, options(table, { mode: "table", includeTitleSlide: false, rowsPerSlide: 5 }));
      const slides = await slideXml(await renderPptx(deck, theme));
      expect(slides).toHaveLength(1);
      expect(slides[0]).toContain("<a:tbl>");
      expect(slides[0]).toContain("00123");
      expect(slides[0]).toContain("Price (₹)");
    }
  });

  it("never changes the original file", async () => {
    const original = bytes("products.xlsx");
    const copy = new Uint8Array(original).slice();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(original);
    const table = tableFromRows(sheetDataFromWorksheet(workbook.worksheets[0]).rows, "Catalogue");
    await renderPptx(buildDeck(table, options(table)), "Dark");
    expect(new Uint8Array(original)).toEqual(copy);
  });
});

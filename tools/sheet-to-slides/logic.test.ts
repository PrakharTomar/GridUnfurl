import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

type Api = {
  findPlaceholderTokens(texts: string[]): string[];
  mapTokens(tokens: string[], headers: string[]): { map?: Record<string, number>; error?: string };
  replacementsFor(map: Record<string, number>, row: unknown[]): [string, string][];
  fileNameFrom(pattern: string, headers: string[], row: unknown[], fallback: string): string;
  presentationIdFrom(value: string): string;
  rowsToProcess(headers: string[], rows: unknown[][], redo: boolean): number[];
};

const dir = join(process.cwd(), "apps-script", "sheet-to-slides");
const context = vm.createContext({});
vm.runInContext(readFileSync(join(dir, "Fill.gs"), "utf8"), context);
const api = context as unknown as Api;
const code = readFileSync(join(dir, "Code.gs"), "utf8");
new vm.Script(code);

const headers = ["Name", "Designation", "Organisation", "Score", "Date", "Slides status"];

describe("sheet to slides: placeholders", () => {
  it("collects exact tokens once, as written in the template", () => {
    expect(api.findPlaceholderTokens(["{{Name}}", "{{ designation }}, {{Organisation}}", "Hello {{Name}}"])).toEqual(["{{Name}}", "{{ designation }}", "{{Organisation}}"]);
  });

  it("maps tokens to columns ignoring case and spaces, and names missing ones", () => {
    expect(api.mapTokens(["{{Name}}", "{{ designation }}"], headers).map).toEqual({ "{{Name}}": 0, "{{ designation }}": 1 });
    expect(api.mapTokens(["{{Nmae}}", "{{City}}"], headers).error).toMatch(/\{\{Nmae\}\}, \{\{City\}\}/);
  });

  it("builds replacements with readable dates and numbers", () => {
    const pairs = api.replacementsFor({ "{{Name}}": 0, "{{Score}}": 3, "{{Date}}": 4 }, ["Asha", "", "", 87.456, new Date(2026, 1, 9), ""]);
    expect(pairs).toEqual([["{{Name}}", "Asha"], ["{{Score}}", "87.46"], ["{{Date}}", "9 Feb 2026"]]);
  });
});

describe("sheet to slides: files and rows", () => {
  it("makes safe file names and falls back when empty", () => {
    expect(api.fileNameFrom("Certificate - {{Name}} / {{organisation}}", headers, ["Asha: Rao", "", "Sample Co"], "x")).toBe("Certificate - Asha Rao Sample Co");
    expect(api.fileNameFrom("{{Missing}}", headers, ["A"], "Slides row 2")).toBe("Slides row 2");
  });

  it("reads presentation IDs from links or bare IDs", () => {
    const id = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";
    expect(api.presentationIdFrom(`https://docs.google.com/presentation/d/${id}/edit#slide=id.p`)).toBe(id);
    expect(api.presentationIdFrom(id)).toBe(id);
    expect(api.presentationIdFrom("https://docs.google.com/spreadsheets/d/x")).toBe("");
  });

  it("skips blank and Done rows unless redoing", () => {
    const rows = [
      ["Asha", "", "", "", "", "Done"],
      ["", "", "", "", "", ""],
      ["", "", "", "", "", "Failed: x"],
      ["Ravi", "", "", "", "", "Failed: quota"],
      ["Meera", "", "", "", "", ""],
    ];
    expect(api.rowsToProcess(headers, rows, false)).toEqual([3, 4]);
    expect(api.rowsToProcess(headers, rows, true)).toEqual([0, 3, 4]);
  });
});

describe("sheet to slides: manifest", () => {
  const manifest = JSON.parse(readFileSync(join(dir, "appsscript.json"), "utf8")) as { oauthScopes: string[] };
  it("declares a scope for every Google service the script calls", () => {
    const needs: [RegExp, string][] = [
      [/SlidesApp\./, "https://www.googleapis.com/auth/presentations"],
      [/DriveApp\./, "https://www.googleapis.com/auth/drive"],
      [/SpreadsheetApp\./, "https://www.googleapis.com/auth/spreadsheets.currentonly"],
      [/getUi\b/, "https://www.googleapis.com/auth/script.container.ui"],
    ];
    for (const [pattern, scope] of needs) if (pattern.test(code)) expect(manifest.oauthScopes).toContain(scope);
  });

  it("never edits or deletes the user's template", () => {
    expect(code).not.toMatch(/openTemplate\([^)]*\)\.(replaceAllText|appendSlide|getSlides\(\)\[\d\]\.remove)/);
    expect(code).not.toMatch(/setTrashed|\.removeFile\(/);
  });
});

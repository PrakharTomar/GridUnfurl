import { describe, expect, it } from "vitest";
import { sheetIdFrom } from "./sheets-templates";

describe("sheet template links", () => {
  const id = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_ab";
  it("accepts a full Sheet URL or a bare ID", () => {
    expect(sheetIdFrom(`https://docs.google.com/spreadsheets/d/${id}/edit#gid=0`)).toBe(id);
    expect(sheetIdFrom(` ${id} `)).toBe(id);
  });
  it("rejects empty or unrelated values", () => {
    expect(sheetIdFrom(undefined)).toBeNull();
    expect(sheetIdFrom("")).toBeNull();
    expect(sheetIdFrom("https://example.com/not-a-sheet")).toBeNull();
  });
});

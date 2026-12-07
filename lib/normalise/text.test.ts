import { describe, expect, it } from "vitest";
import { normaliseTextCase, tidyText } from "./text";

describe("text normalisers", () => {
  it("trims and collapses ordinary and invisible whitespace", () => {
    expect(tidyText(" \u00a0 Rahul\u200b  Kumar \r\n ")).toMatchObject({
      value: "Rahul Kumar",
      changed: true,
    });
  });

  it("supports optional text casing", () => {
    expect(normaliseTextCase("  Mixed   CASE ", "As is").value).toBe("Mixed CASE");
    expect(normaliseTextCase("mixed case", "UPPER").value).toBe("MIXED CASE");
    expect(normaliseTextCase("MIXED CASE", "lower").value).toBe("mixed case");
    expect(normaliseTextCase("mixed case", "Proper").value).toBe("Mixed Case");
  });
});

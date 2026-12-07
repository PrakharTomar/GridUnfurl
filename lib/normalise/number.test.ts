import { describe, expect, it } from "vitest";
import { normaliseNumber } from "./number";

describe("number normaliser", () => {
  it.each([
    ["1,23,456", 123456],
    ["1,234,567", 1234567],
    ["₹ 2,500", 2500],
  ])("converts grouped value %s", (input, expected) => {
    expect(normaliseNumber(input)).toMatchObject({ value: expected, changed: true });
  });

  it("leaves unrecognised values unchanged", () => {
    expect(normaliseNumber("not a number")).toMatchObject({ value: "not a number", changed: false });
  });
});

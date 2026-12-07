import { describe, expect, it } from "vitest";
import { normalisePhone, normalisePhoneCell } from "./phone";

describe("phone normalisers", () => {
  it.each([
    ["098765 43210", "+91 98765 43210"],
    ["91-98765-43210", "+91 98765 43210"],
    [9.876543210e9, "+91 98765 43210"],
  ] as const)("formats Indian input %s", (input, expected) => {
    expect(normalisePhone(input).value).toBe(expected);
  });

  it("splits extra numbers from a phone cell", () => {
    expect(normalisePhoneCell("98765 43210 / 91234 56789")).toMatchObject({
      value: "+91 98765 43210",
      otherNumbers: ["+91 91234 56789"],
      standardisedCount: 2,
      invalidCount: 0,
    });
  });

  it("leaves invalid numbers unchanged and flags them", () => {
    expect(normalisePhone("12345")).toMatchObject({
      value: "12345",
      changed: false,
      note: "Invalid phone number",
    });
  });

  it("keeps a valid foreign number in international format", () => {
    expect(normalisePhone("+44 20 7946 0958").value).toBe("+44 20 7946 0958");
  });

  it("supports national and E.164 output styles", () => {
    expect(normalisePhone("98765 43210", "IN", "national").value).toBe("9876543210");
    expect(normalisePhone("98765 43210", "IN", "E.164").value).toBe("+919876543210");
  });
});

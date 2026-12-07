import type { NormaliseResult } from "./text";

const groupedDigits = String.raw`(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})`;

export function normaliseNumber(input: string | number): NormaliseResult<number | string> {
  if (typeof input === "number") {
    return Number.isFinite(input)
      ? { value: input, changed: false }
      : { value: String(input), changed: false, note: "Invalid number" };
  }

  const trimmed = input.trim().replace(/^₹\s*/, "");
  const match = new RegExp(`^([+-]?)(${groupedDigits})(?:\\.(\\d+))?$`).exec(trimmed);
  if (!match) return { value: input, changed: false };

  const value = Number(`${match[1]}${match[2]?.replace(/,/g, "") ?? ""}${match[3] ? `.${match[3]}` : ""}`);
  if (!Number.isFinite(value)) return { value: input, changed: false, note: "Invalid number" };
  return {
    value,
    changed: true,
    note: "Number converted",
  };
}

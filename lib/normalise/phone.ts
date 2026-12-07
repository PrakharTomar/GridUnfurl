import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import type { NormaliseResult } from "./text";

export type PhoneOutputStyle = "international" | "national" | "E.164";

export type PhoneCellResult = NormaliseResult<string> & {
  otherNumbers: string[];
  standardisedCount: number;
  invalidCount: number;
};

export function normalisePhone(
  input: string | number,
  country: CountryCode = "IN",
  outputStyle: PhoneOutputStyle = "international",
): NormaliseResult {
  const original = String(input);
  const value = expandScientificNumber(original);
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  const international = trimmed.startsWith("+")
    ? trimmed
    : country === "IN" && digits.length === 12 && digits.startsWith("91")
      ? `+${digits}`
      : country === "IN" && digits.length === 14 && digits.startsWith("0091")
        ? `+${digits.slice(2)}`
        : country === "IN" && digits.length === 11 && digits.startsWith("0")
          ? digits.slice(1)
          : trimmed;

  const phone = parsePhoneNumberFromString(international, country);
  if (!phone?.isValid()) {
    return { value: original, changed: false, note: "Invalid phone number" };
  }

  const formatted =
    outputStyle === "E.164"
      ? phone.format("E.164")
      : outputStyle === "national"
        ? phone.country === "IN"
          ? phone.nationalNumber
          : phone.formatNational()
        : phone.formatInternational();
  return {
    value: formatted,
    changed: formatted !== original,
    ...(formatted !== original ? { note: "Phone number standardised" } : {}),
  };
}

export function normalisePhoneCell(
  input: string | number,
  country: CountryCode = "IN",
  outputStyle: PhoneOutputStyle = "international",
): PhoneCellResult {
  const original = String(input);
  const values = original
    .split(/\s*(?:\/|;|,|\bor\b)\s*/i)
    .map((value) => value.trim())
    .filter(Boolean);
  const results = values.map((value) => normalisePhone(value, country, outputStyle));
  const primary = results[0] ?? normalisePhone(original, country, outputStyle);
  const otherNumbers = results.slice(1).map((result) => result.value);
  const invalidCount = results.filter((result) => result.note === "Invalid phone number").length;
  const standardisedCount = results.filter((result) => result.changed && !result.note?.startsWith("Invalid")).length;
  return {
    value: primary.value,
    changed: primary.value !== original || otherNumbers.length > 0,
    ...(invalidCount > 0
      ? { note: invalidCount === 1 ? "Invalid phone number" : `Invalid phone numbers (${invalidCount})` }
      : otherNumbers.length > 0
        ? { note: "Additional phone numbers moved to another column" }
        : primary.note
          ? { note: primary.note }
          : {}),
    otherNumbers,
    standardisedCount,
    invalidCount,
  };
}

function expandScientificNumber(input: string): string {
  if (!/[eE][+-]?\d+$/.test(input.trim())) return input;
  const number = Number(input);
  return Number.isFinite(number) && Number.isSafeInteger(number) ? String(number) : input;
}

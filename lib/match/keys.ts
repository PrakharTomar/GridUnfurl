import { normaliseEmail } from "../normalise/email";
import { normaliseName } from "../normalise/name";
import { normalisePhoneCell } from "../normalise/phone";
import type { CountryCode } from "libphonenumber-js";
import { applyNameAlias, describeNameAlias } from "./name-aliases";
import type {
  CanonicalEmail,
  CanonicalMatchKeys,
  KeyOptions,
  MatchField,
  MatchRow,
} from "./types";

const nameTitles = new Set(["mr", "mrs", "ms", "dr", "prof", "shri", "smt", "kumari"]);
const orderedFields: readonly MatchField[] = ["name", "phone", "email"];

export function buildMatchKeys(
  row: MatchRow,
  options: KeyOptions = {},
  defaultRowNumber = 1,
): CanonicalMatchKeys {
  const activeFields = new Set(options.activeFields ?? orderedFields);
  const name = activeFields.has("name") ? resolveName(row) : "";
  const originalNameTokens = tokenizeName(name);
  const aliasNotes = new Set<string>();
  const nameTokens = originalNameTokens.map((token) => {
    const alias = applyNameAlias(token);
    if (alias !== token) aliasNotes.add(describeNameAlias(token, alias));
    return alias;
  });
  const nameBlockKeys = [...new Set(nameTokens.filter(hasThreeLetters).map((token) => `name:${prefix(token, 4)}`))];
  const initials = nameTokens.map(firstCodePoint).sort().join("");
  const lastToken = nameTokens[nameTokens.length - 1] ?? "";
  const initialsLastKey = nameTokens.length > 0
    ? `initials:${JSON.stringify([initials, lastToken])}`
    : "";
  const canonicalName = nameTokens.join(" ");

  const phoneKeys = activeFields.has("phone")
    ? canonicalPhones(row.phone, options.phoneCountry ?? "IN")
    : [];
  const emails = activeFields.has("email")
    ? canonicalEmails(row.email, options.gmailEquivalence ?? true)
    : [];

  return {
    rowNumber: row.rowNumber ?? defaultRowNumber,
    canonicalName,
    originalNameTokens,
    nameTokens,
    nameBlockKeys,
    initialsLastKey,
    hasNonLatinName: nameTokens.some(hasNonLatinLetters),
    aliasNotes: [...aliasNotes],
    phoneKeys,
    emails,
  };
}

export function getSharedMappedFields(
  fieldsA: readonly MatchField[],
  fieldsB: readonly MatchField[],
): MatchField[] {
  const fields = orderedFields.filter((field) => fieldsA.includes(field) && fieldsB.includes(field));
  if (fields.length === 0) {
    throw new Error("Map at least one column that both lists share.");
  }
  return fields;
}

function resolveName(row: MatchRow): string {
  const fullName = row.name?.trim();
  if (fullName) return fullName;
  return [row.firstName, row.lastName].filter((part) => part?.trim()).join(" ");
}

function tokenizeName(input: string): string[] {
  const tidied = normaliseName(input).value.toLocaleLowerCase("en").trim();
  const titleEnd = /^([a-z]+)\.?(?=\s|$)\s*/.exec(tidied);
  const withoutTitle = titleEnd && nameTitles.has(titleEnd[1] ?? "")
    ? tidied.slice(titleEnd[0].length)
    : tidied;
  return withoutTitle
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function canonicalPhones(value: string | number | null | undefined, country: CountryCode): string[] {
  if (value === undefined || value === null || String(value).trim() === "") return [];
  const cell = normalisePhoneCell(value, country, "E.164");
  const values = [cell.value, ...cell.otherNumbers];
  const phones = new Set<string>();
  for (const candidate of values) {
    const normalized = normalisePhoneCell(candidate, country, "E.164");
    if (normalized.invalidCount > 0 || normalized.otherNumbers.length > 0) continue;
    if (/^\+\d{7,15}$/.test(normalized.value)) phones.add(normalized.value);
  }
  return [...phones];
}

function canonicalEmails(value: string | null | undefined, gmailEquivalence: boolean): CanonicalEmail[] {
  if (!value?.trim()) return [];
  const emails = new Map<string, CanonicalEmail>();
  for (const part of value.split(/[\s,;/]+/).filter(Boolean)) {
    const normalized = normaliseEmail(part);
    if (normalized.note === "Invalid email address") continue;
    const at = normalized.value.lastIndexOf("@");
    if (at <= 0 || at === normalized.value.length - 1) continue;
    const local = normalized.value.slice(0, at);
    const sourceDomain = normalized.value.slice(at + 1).toLocaleLowerCase("en");
    const isGmail = gmailEquivalence && (sourceDomain === "gmail.com" || sourceDomain === "googlemail.com");
    const canonicalLocal = isGmail ? (local.split("+", 1)[0] ?? "").replace(/\./g, "") : local;
    const domain = isGmail ? "gmail.com" : sourceDomain;
    const key = `${canonicalLocal}@${domain}`;
    emails.set(key, {
      key,
      local: canonicalLocal,
      domain,
      sourceDomain,
      gmailAliasesApplied: isGmail && (sourceDomain !== domain || canonicalLocal !== local),
    });
  }
  return [...emails.values()];
}

function hasThreeLetters(token: string): boolean {
  return (token.match(/\p{L}/gu) ?? []).length >= 3;
}

function hasNonLatinLetters(token: string): boolean {
  return /\p{L}/u.test(token) && /[^\p{Script=Latin}\p{M}\p{N}]/u.test(token);
}

function firstCodePoint(value: string): string {
  return Array.from(value)[0] ?? "";
}

function prefix(value: string, count: number): string {
  return Array.from(value).slice(0, count).join("");
}

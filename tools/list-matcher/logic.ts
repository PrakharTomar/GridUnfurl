import { buildMatchKeys, getSharedMappedFields } from "../../lib/match/keys";
import type { MatchField, MatchOptions, MatchRow, MatchAssignment } from "../../lib/match/types";
import { displayCell, type CellValue } from "../excel-formatter/logic";

export type ListSide = "A" | "B";

export type ColumnMapping = {
  fullName: number | null;
  firstName: number | null;
  lastName: number | null;
  phone: number | null;
  email: number | null;
};

export type LoadedList = {
  label: string;
  headers: string[];
  rows: CellValue[][];
  fileName: string;
  sheetName: string;
  headerRow: number;
};

export type StoredDecision = {
  status: "accepted" | "rejected";
  date: string;
};

export type DecisionStore = Record<string, StoredDecision>;

export type MatchDisplayRow = {
  assignment: MatchAssignment;
  aValues?: string[];
  bValues?: string[];
  decisionKey?: string;
  decision?: StoredDecision;
};

export type MatchSummary = {
  matched: number;
  possible: number;
  notFound: number;
  onlyInB: number;
  allA: number;
  duplicatesInA: number;
  duplicatesInB: number;
};

export const DEFAULT_COLUMN_MAPPING: ColumnMapping = {
  fullName: null,
  firstName: null,
  lastName: null,
  phone: null,
  email: null,
};

export function guessColumnMapping(headers: readonly string[]): ColumnMapping {
  const normalised = headers.map((header) => header.toLocaleLowerCase("en").replace(/[_-]+/g, " ").trim());
  const find = (pattern: RegExp) => normalised.findIndex((header) => pattern.test(header));
  const firstName = find(/\b(first|given)\s*name\b/);
  const lastName = find(/\b(last|family|surname)\s*name?\b/);
  const fullName = normalised.findIndex((header) =>
    /^(full|complete|contact|attendee|person|student)\s*name$/.test(header) || header === "name"
  );
  return {
    fullName: fullName < 0 ? null : fullName,
    firstName: firstName < 0 ? null : firstName,
    lastName: lastName < 0 ? null : lastName,
    phone: nullableIndex(find(/\b(phone|mobile|telephone|tel|whatsapp|cell)\b/)),
    email: nullableIndex(find(/\b(email|e mail|mail)\b/)),
  };
}

export function getMappedFields(mapping: ColumnMapping): MatchField[] {
  const fields: MatchField[] = [];
  if (
    mapping.fullName !== null ||
    (mapping.firstName !== null && mapping.lastName !== null)
  ) fields.push("name");
  if (mapping.phone !== null) fields.push("phone");
  if (mapping.email !== null) fields.push("email");
  return fields;
}

export function validateSharedMappings(mappingA: ColumnMapping, mappingB: ColumnMapping): MatchField[] {
  return getSharedMappedFields(getMappedFields(mappingA), getMappedFields(mappingB));
}

export function mapRows(rows: readonly CellValue[][], mapping: ColumnMapping): MatchRow[] {
  return rows.map((row, index) => {
    const name = textAt(row, mapping.fullName);
    const firstName = mapping.fullName === null ? textAt(row, mapping.firstName) : undefined;
    const lastName = mapping.fullName === null ? textAt(row, mapping.lastName) : undefined;
    return {
      rowNumber: index + 1,
      ...(name !== undefined ? { name } : {}),
      ...(firstName !== undefined ? { firstName } : {}),
      ...(lastName !== undefined ? { lastName } : {}),
      ...(valueAt(row, mapping.phone) !== undefined ? { phone: valueAt(row, mapping.phone) } : {}),
      ...(textAt(row, mapping.email) !== undefined ? { email: textAt(row, mapping.email) } : {}),
    };
  });
}

export function previewValues(rows: readonly CellValue[][], rowNumber: number): string[] {
  return (rows[rowNumber - 1] ?? []).map(displayCell);
}

export function parseDecisionStore(json: string): DecisionStore {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("That decisions file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || !("decisions" in parsed)) {
    throw new Error("Choose a GridUnfurl List Matcher decisions file.");
  }
  const decisions = (parsed as { decisions: unknown }).decisions;
  if (!decisions || typeof decisions !== "object" || Array.isArray(decisions)) {
    throw new Error("The decisions file has an invalid format.");
  }
  const validated: DecisionStore = {};
  for (const [key, value] of Object.entries(decisions)) {
    if (!/^[a-f0-9]{64}$/i.test(key) || !isStoredDecision(value)) {
      throw new Error("The decisions file contains an invalid entry.");
    }
    validated[key] = value;
  }
  return validated;
}

export function serializeDecisionStore(decisions: DecisionStore): string {
  return JSON.stringify({ format: "gridunfurl-list-matcher-decisions-v1", decisions }, null, 2);
}

export async function makeDecisionKey(
  rowA: MatchRow,
  rowB: MatchRow,
  options: Pick<MatchOptions, "phoneCountry" | "gmailEquivalence"> = {},
): Promise<string> {
  const keyA = buildMatchKeys(rowA, options);
  const keyB = buildMatchKeys(rowB, options);
  const canonical = JSON.stringify([
    [keyA.canonicalName, [...keyA.phoneKeys].sort(), keyA.emails.map((email) => email.key).sort()],
    [keyB.canonicalName, [...keyB.phoneKeys].sort(), keyB.emails.map((email) => email.key).sort()],
  ]);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function applyStoredDecisions(
  assignments: readonly MatchAssignment[],
  decisionsByA: ReadonlyMap<number, { key: string; decision?: StoredDecision }>,
): MatchAssignment[] {
  return assignments.map((assignment) => {
    const pair = decisionsByA.get(assignment.listARow);
    if (assignment.tier !== "Possible" || !pair?.decision) return { ...assignment, reasons: [...assignment.reasons] };
    if (pair.decision.status === "accepted") {
      return {
        ...assignment,
        tier: "Matched",
        reasons: [...assignment.reasons, `Remembered: accepted on ${pair.decision.date}`],
      };
    }
    return {
      ...assignment,
      tier: "Not found",
      reasons: [...assignment.reasons, `Remembered: rejected on ${pair.decision.date}`],
    };
  });
}

function valueAt(row: readonly CellValue[], index: number | null): string | number | undefined {
  if (index === null) return undefined;
  const value = row[index];
  if (value === null || value === undefined) return undefined;
  return typeof value === "number" ? value : displayCell(value);
}

function textAt(row: readonly CellValue[], index: number | null): string | undefined {
  const value = valueAt(row, index);
  return value === undefined ? undefined : String(value);
}

function nullableIndex(index: number): number | null {
  return index < 0 ? null : index;
}

function isStoredDecision(value: unknown): value is StoredDecision {
  return Boolean(
    value &&
    typeof value === "object" &&
    "status" in value &&
    (value.status === "accepted" || value.status === "rejected") &&
    "date" in value &&
    typeof value.date === "string" &&
    !Number.isNaN(Date.parse(value.date)),
  );
}

import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { matchLists } from "./assign";
import type { MatchRow } from "./types";

type CsvRow = Record<string, string>;
type Accuracy = {
  set: number;
  matchedPrecision: number;
  matchedRecall: number;
  matchedPossibleRecall: number;
  possiblePercent: number;
  possibleByReason: Map<string, number>;
  missedA: Array<{ row: number; reason: string }>;
  wrongMatched: Array<{ aRow: number; bRow: number; why: string }>;
};

const requestedSets = process.env.MATCH_ACCURACY_SETS
  ?.split(",")
  .map(Number)
  .filter((set) => [1, 2, 3].includes(set)) ?? [1, 2, 3];

describe("List Matcher fixture accuracy", () => {
  const results: Accuracy[] = [];

  for (const set of requestedSets) {
    it(`measures fixture accuracy for set ${set}`, () => {
      const base = `../../fixtures/list-matcher/set_${set}/`;
      const outreach = parseCsv(readFileSync(new URL(`${base}outreach.csv`, import.meta.url), "utf8"))
        .map(toMatchRow);
      const registrations = parseCsv(readFileSync(new URL(`${base}registrations.csv`, import.meta.url), "utf8"))
        .map(toMatchRow);
      const answerKey = parseCsv(readFileSync(new URL(`${base}answer-key.csv`, import.meta.url), "utf8"));
      const expectedByA = new Map<number, Set<number>>();
      for (const row of answerKey) {
        const aRow = Number(row.outreach_row);
        const bRow = Number(row.registrations_row);
        const expected = expectedByA.get(aRow) ?? new Set<number>();
        expected.add(bRow);
        expectedByA.set(aRow, expected);
      }

      const { assignments } = matchLists(outreach, registrations);
      const matched = assignments.filter((assignment) => assignment.tier === "Matched");
      const possible = assignments.filter((assignment) => assignment.tier === "Possible");
      const isCorrect = (assignment: (typeof assignments)[number]) =>
        assignment.listBRow !== undefined &&
        expectedByA.get(assignment.listARow)?.has(assignment.listBRow) === true;
      const found = assignments.filter((assignment) =>
        (assignment.tier === "Matched" || assignment.tier === "Possible") && isCorrect(assignment)
      );
      const correctlyMatched = matched.filter(isCorrect);
      const assignmentByA = new Map(assignments.map((assignment) => [assignment.listARow, assignment]));
      const possibleByReason = new Map<string, number>();
      for (const assignment of possible) {
        const reason = possibleReason(assignment.reasons);
        possibleByReason.set(reason, (possibleByReason.get(reason) ?? 0) + 1);
      }
      const missedA = [...expectedByA.entries()]
        .filter(([aRow, expected]) => {
          const assignment = assignmentByA.get(aRow);
          return !assignment || assignment.listBRow === undefined || !expected.has(assignment.listBRow);
        })
        .map(([row, _expected]) => ({
          row,
          reason: assignmentByA.get(row)?.reasons.join(" · ") || "No candidate qualified",
        }));
      const wrongMatched = matched
        .filter((assignment) => !isCorrect(assignment))
        .map((assignment) => ({
          aRow: assignment.listARow,
          bRow: assignment.listBRow ?? 0,
          why: assignment.reasons.join(" · ") || "No reason recorded",
        }));
      const accuracy: Accuracy = {
        set,
        matchedPrecision: percent(correctlyMatched.length, matched.length),
        matchedRecall: percent(correctlyMatched.length, expectedByA.size),
        matchedPossibleRecall: percent(found.length, expectedByA.size),
        possiblePercent: percent(possible.length, outreach.length),
        possibleByReason,
        missedA,
        wrongMatched,
      };
      results.push(accuracy);

      expect(assignments).toHaveLength(outreach.length);
      expect(accuracy.matchedPrecision, "Matched precision").toBeGreaterThanOrEqual(98);
      expect(accuracy.matchedRecall, "Matched recall").toBeGreaterThanOrEqual(85);
      expect(accuracy.matchedPossibleRecall, "Matched + Possible recall").toBeGreaterThanOrEqual(95);
      expect(accuracy.possiblePercent, "Possible rows").toBeLessThanOrEqual(15);
    });
  }

  it("reports all four metrics for each evaluated set", () => {
    expect(results).toHaveLength(requestedSets.length);
    const columns = ["Set", "Matched precision", "Matched recall", "Matched + Possible recall", "Possible %"];
    console.log("\nList Matcher accuracy");
    console.log(columns.join(" | "));
    for (const result of results) {
      console.log([
        result.set,
        `${result.matchedPrecision.toFixed(2)}%`,
        `${result.matchedRecall.toFixed(2)}%`,
        `${result.matchedPossibleRecall.toFixed(2)}%`,
        `${result.possiblePercent.toFixed(2)}%`,
      ].join(" | "));
      console.log(`Set ${result.set} Possible rows by reason: ${JSON.stringify(Object.fromEntries(result.possibleByReason))}`);
      console.log(`Set ${result.set} missed answer-key A rows: ${result.missedA.map(({ row, reason }) => `A${row}: ${reason}`).join(" | ") || "none"}`);
      console.log(`Set ${result.set} wrong Matched rows: ${result.wrongMatched.map(({ aRow, bRow, why }) => `A${aRow} → B${bRow}: ${why}`).join(" | ") || "none"}`);
    }
  });
});

describe("List Matcher performance", () => {
  it("matches 20,000 x 20,000 rows in under 30 seconds", () => {
    const rowsA: MatchRow[] = [];
    const rowsB: MatchRow[] = [];
    for (let index = 0; index < 20_000; index += 1) {
      const id = String(index + 1).padStart(5, "0");
      const row = { name: `Person ${id} Common`, email: `person${id}@example.org` };
      rowsA.push(row);
      rowsB.push(row);
    }

    const start = performance.now();
    const result = matchLists(rowsA, rowsB);
    const elapsedMs = performance.now() - start;
    expect(result.assignments).toHaveLength(20_000);
    expect(result.assignments.every((assignment) => assignment.tier === "Matched")).toBe(true);
    expect(elapsedMs).toBeLessThan(30_000);
    console.log(`20,000 x 20,000: ${Math.round(elapsedMs)} ms`);
  }, 35_000);
});

function parseCsv(contents: string): CsvRow[] {
  const result = Papa.parse<CsvRow>(contents, { header: true, skipEmptyLines: true });
  if (result.errors.length > 0) throw new Error(result.errors[0]?.message ?? "Could not read fixture CSV.");
  return result.data;
}

function toMatchRow(row: CsvRow): MatchRow {
  return {
    name: row.full_name ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
  };
}

function percent(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : (numerator / denominator) * 100;
}

function possibleReason(reasons: readonly string[]): string {
  if (reasons.some((reason) =>
    reason.startsWith("Same name as A row ") &&
    reason.endsWith(", which also matches by contact details")
  )) {
    return "Name-only duplicate, contact confirmed by another A row";
  }
  const priority = [
    "2 close candidates",
    "Same contact details, different name",
    "Name matches but a contact detail differs",
    "Name similarity requires review",
  ];
  return priority.find((reason) => reasons.includes(reason)) ?? "Other";
}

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
      // Recall uses answer-key pair rows; the engine emits at most one B row for each A row.
      const expectedPairs = answerKey.map((row) => `${row.outreach_row}:${row.registrations_row}`);
      const expectedSet = new Set(expectedPairs);

      const { assignments } = matchLists(outreach, registrations);
      const matched = assignments.filter((assignment) => assignment.tier === "Matched");
      const possible = assignments.filter((assignment) => assignment.tier === "Possible");
      const found = assignments.filter((assignment) =>
        assignment.listBRow !== undefined && expectedSet.has(`${assignment.listARow}:${assignment.listBRow}`)
      );
      const correctlyMatched = matched.filter((assignment) =>
        assignment.listBRow !== undefined && expectedSet.has(`${assignment.listARow}:${assignment.listBRow}`)
      );
      const accuracy: Accuracy = {
        set,
        matchedPrecision: percent(correctlyMatched.length, matched.length),
        matchedRecall: percent(correctlyMatched.length, expectedPairs.length),
        matchedPossibleRecall: percent(found.length, expectedPairs.length),
        possiblePercent: percent(possible.length, outreach.length),
      };
      results.push(accuracy);

      expect(assignments).toHaveLength(outreach.length);
      expect(accuracy.matchedPrecision, "Matched precision").toBeGreaterThanOrEqual(98);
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

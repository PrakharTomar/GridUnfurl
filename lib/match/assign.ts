import { generateCandidates } from "./blocking";
import { buildMatchKeys, getSharedMappedFields } from "./keys";
import { scorePair } from "./score";
import type {
  CanonicalMatchKeys,
  MatchAssignment,
  MatchOptions,
  MatchRow,
  MatchRunResult,
} from "./types";

export const MATCH_ROW_LIMIT = 50000;

type ScoredCandidate = {
  bIndex: number;
  assessment: ReturnType<typeof scorePair>;
};

export function matchLists(
  rowsA: readonly MatchRow[],
  rowsB: readonly MatchRow[],
  options: MatchOptions = {},
): MatchRunResult {
  validateRowLimit(rowsA, "Your list");
  validateRowLimit(rowsB, "Reference list");

  const activeFields = options.mappedFields
    ? getSharedMappedFields(options.mappedFields.listA, options.mappedFields.listB)
    : undefined;
  const keyOptions = {
    ...(options.phoneCountry ? { phoneCountry: options.phoneCountry } : {}),
    ...(options.gmailEquivalence !== undefined ? { gmailEquivalence: options.gmailEquivalence } : {}),
  };
  const keysA = rowsA.map((row, index) => buildMatchKeys(
    row,
    { ...keyOptions, ...(activeFields ? { activeFields } : {}) },
    index + 1,
  ));
  const keysB = rowsB.map((row, index) => buildMatchKeys(
    row,
    { ...keyOptions, ...(activeFields ? { activeFields } : {}) },
    index + 1,
  ));

  const candidatesByA = Array.from({ length: rowsA.length }, () => [] as ScoredCandidate[]);
  for (const pair of generateCandidates(keysA, keysB)) {
    const a = keysA[pair.aIndex];
    const b = keysB[pair.bIndex];
    if (!a || !b) continue;
    const assessment = scorePair(a, b, options.strictness);
    if (assessment.tier) candidatesByA[pair.aIndex]?.push({ bIndex: pair.bIndex, assessment });
  }

  const assignments = candidatesByA.map((candidates, aIndex): MatchAssignment => {
    const ordered = candidates.sort((left, right) =>
      right.assessment.displayScore - left.assessment.displayScore ||
      right.assessment.nameScore - left.assessment.nameScore ||
      left.bIndex - right.bIndex
    );
    const best = ordered[0];
    if (!best) return { listARow: keysA[aIndex]?.rowNumber ?? aIndex + 1, tier: "Not found", reasons: [] };

    const second = ordered[1];
    const closeCandidateRows = second &&
      best.assessment.displayScore - second.assessment.displayScore <= 5
      ? [keysB[second.bIndex]?.rowNumber ?? second.bIndex + 1]
      : undefined;
    const reasons = [...best.assessment.reasons];
    if (closeCandidateRows) reasons.push("2 close candidates");
    const demoted = best.assessment.tier === "Matched" && closeCandidateRows !== undefined;
    if (demoted) reasons.push("Demoted to Possible");

    return {
      listARow: keysA[aIndex]?.rowNumber ?? aIndex + 1,
      listBRow: keysB[best.bIndex]?.rowNumber ?? best.bIndex + 1,
      tier: demoted ? "Possible" : best.assessment.tier ?? "Possible",
      displayScore: best.assessment.displayScore,
      nameScore: best.assessment.nameScore,
      reasons,
      ...(closeCandidateRows ? { closeCandidateRows } : {}),
    };
  });

  flagDuplicateAssignments(assignments);
  const assignedB = new Set(assignments.flatMap((assignment) =>
    assignment.listBRow === undefined ? [] : [assignment.listBRow]
  ));
  const unmatchedBRows = keysB
    .filter((row) => !assignedB.has(row.rowNumber))
    .map((row) => row.rowNumber);

  return { assignments, unmatchedBRows };
}

function validateRowLimit(rows: readonly MatchRow[], label: string): void {
  if (rows.length > MATCH_ROW_LIMIT) {
    throw new Error(`${label} exceeds the ${MATCH_ROW_LIMIT.toLocaleString()}-row limit.`);
  }
}

function flagDuplicateAssignments(assignments: MatchAssignment[]): void {
  const byBRow = new Map<number, MatchAssignment[]>();
  for (const assignment of assignments) {
    if (assignment.listBRow === undefined) continue;
    const group = byBRow.get(assignment.listBRow);
    if (group) group.push(assignment);
    else byBRow.set(assignment.listBRow, [assignment]);
  }

  for (const group of byBRow.values()) {
    if (group.length < 2) continue;
    const otherRows = group.map((assignment) => assignment.listARow);
    for (const assignment of group) {
      assignment.tier = "Possible";
      assignment.reasons.push("Possible duplicate in A");
      assignment.duplicateARows = otherRows.filter((row) => row !== assignment.listARow);
    }
  }
}

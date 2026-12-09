import { generateCandidates } from "./blocking";
import { buildMatchKeys, getSharedMappedFields } from "./keys";
import { getMatchThresholds, scorePair } from "./score";
import type {
  CanonicalMatchKeys,
  DuplicateBRow,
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
  const contradictedByA = Array.from({ length: rowsA.length }, () => [] as ScoredCandidate[]);
  for (const pair of generateCandidates(keysA, keysB)) {
    const a = keysA[pair.aIndex];
    const b = keysB[pair.bIndex];
    if (!a || !b) continue;
    const assessment = scorePair(a, b, options.strictness);
    if (assessment.tier) candidatesByA[pair.aIndex]?.push({ bIndex: pair.bIndex, assessment });
    else if (
      assessment.nameScore >= getStrongNameThreshold(options.strictness) &&
      assessment.phoneEvidence === "contradict" &&
      assessment.emailEvidence === "contradict"
    ) {
      contradictedByA[pair.aIndex]?.push({ bIndex: pair.bIndex, assessment });
    }
  }

  const duplicateBByRow = new Map<number, number>();
  const selectedAssessments: Array<ReturnType<typeof scorePair> | undefined> = [];
  const assignments = candidatesByA.map((candidates, aIndex): MatchAssignment => {
    const ordered = orderCandidates(candidates);
    const best = ordered[0];
    selectedAssessments[aIndex] = best?.assessment;
    if (!best) {
      const contradicted = orderCandidates(contradictedByA[aIndex] ?? [])[0];
      const bRow = contradicted ? keysB[contradicted.bIndex]?.rowNumber ?? contradicted.bIndex + 1 : undefined;
      return {
        listARow: keysA[aIndex]?.rowNumber ?? aIndex + 1,
        tier: "Not found",
        reasons: bRow === undefined
          ? []
          : [`Same name as B row ${bRow}, but phone and email differ`],
      };
    }

    const aKeys = keysA[aIndex];
    const closeCandidates = ordered.slice(1).filter((candidate) =>
      best.assessment.displayScore - candidate.assessment.displayScore <= 5
    );
    const duplicateCandidates = closeCandidates.filter((candidate) => {
      const bestKeys = keysB[best.bIndex];
      const candidateKeys = keysB[candidate.bIndex];
      if (!bestKeys || !candidateKeys || !areDuplicateBRows(bestKeys, candidateKeys, options.strictness)) return false;
      const bestRow = bestKeys.rowNumber;
      const candidateRow = candidateKeys.rowNumber;
      if (candidateRow !== bestRow && !duplicateBByRow.has(candidateRow)) {
        duplicateBByRow.set(candidateRow, bestRow);
      }
      return true;
    });
    const duplicateBRows = duplicateCandidates
      .map((candidate) => keysB[candidate.bIndex]?.rowNumber ?? candidate.bIndex + 1);
    const ambiguousCandidates = closeCandidates.filter((candidate) => !duplicateCandidates.includes(candidate));
    const closeCandidateRows = ambiguousCandidates.map((candidate) =>
      keysB[candidate.bIndex]?.rowNumber ?? candidate.bIndex + 1
    );
    const reasons = [...best.assessment.reasons];
    for (const row of duplicateBRows) reasons.push(`Also matches B row ${row}`);
    if (closeCandidateRows.length > 0) reasons.push("2 close candidates");
    const demoted = best.assessment.tier === "Matched" && closeCandidateRows.length > 0;
    if (demoted) reasons.push("Demoted to Possible");

    return {
      listARow: aKeys?.rowNumber ?? aIndex + 1,
      listBRow: keysB[best.bIndex]?.rowNumber ?? best.bIndex + 1,
      tier: demoted ? "Possible" : best.assessment.tier ?? "Possible",
      displayScore: best.assessment.displayScore,
      nameScore: best.assessment.nameScore,
      reasons,
      ...(closeCandidateRows.length > 0 ? { closeCandidateRows } : {}),
      ...(duplicateBRows.length > 0 ? { duplicateBRows } : {}),
    };
  });

  demoteUnconfirmedDuplicateAssignments(assignments, selectedAssessments);
  flagDuplicateAssignments(assignments);
  const assignedB = new Set(assignments.flatMap((assignment) =>
    assignment.listBRow === undefined ? [] : [assignment.listBRow]
  ));
  const duplicateBRows: DuplicateBRow[] = [...duplicateBByRow.entries()]
    .map(([rowNumber, duplicateOfRow]) => ({
      rowNumber,
      duplicateOfRow,
      reason: `Duplicate in B of row ${duplicateOfRow}`,
    }))
    .sort((left, right) => left.rowNumber - right.rowNumber);
  const excludedB = new Set([...assignedB, ...duplicateBByRow.keys()]);
  const unmatchedBRows = keysB
    .filter((row) => !excludedB.has(row.rowNumber))
    .map((row) => row.rowNumber);

  return { assignments, unmatchedBRows, duplicateBRows };
}

function demoteUnconfirmedDuplicateAssignments(
  assignments: MatchAssignment[],
  assessments: readonly (ReturnType<typeof scorePair> | undefined)[],
): void {
  const byBRow = new Map<number, number[]>();
  assignments.forEach((assignment, index) => {
    if (assignment.listBRow === undefined) return;
    const group = byBRow.get(assignment.listBRow);
    if (group) group.push(index);
    else byBRow.set(assignment.listBRow, [index]);
  });

  for (const group of byBRow.values()) {
    const confirmingIndex = group.find((index) => {
      const assessment = assessments[index];
      return assessment?.phoneEvidence === "confirm" || assessment?.emailEvidence === "confirm";
    });
    if (confirmingIndex === undefined) continue;

    const confirmingAssignment = assignments[confirmingIndex];
    if (!confirmingAssignment) continue;
    for (const index of group) {
      const assignment = assignments[index];
      const assessment = assessments[index];
      if (!assignment || !assessment || index === confirmingIndex) continue;
      if (assessment.phoneEvidence === "confirm" || assessment.emailEvidence === "confirm") continue;
      assignment.tier = "Possible";
      assignment.reasons.push(
        `Same name as A row ${confirmingAssignment.listARow}, which also matches by contact details`,
      );
    }
  }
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
      assignment.reasons.push("Possible duplicate in A");
      assignment.duplicateARows = otherRows.filter((row) => row !== assignment.listARow);
      for (const otherRow of assignment.duplicateARows) {
        assignment.reasons.push(`Also matched by A row ${otherRow}`);
      }
    }
  }
}

function orderCandidates(candidates: readonly ScoredCandidate[]): ScoredCandidate[] {
  return [...candidates].sort((left, right) =>
    right.assessment.displayScore - left.assessment.displayScore ||
    right.assessment.nameScore - left.assessment.nameScore ||
    left.bIndex - right.bIndex
  );
}

function areDuplicateBRows(
  left: CanonicalMatchKeys,
  right: CanonicalMatchKeys,
  strictness: MatchOptions["strictness"],
): boolean {
  if (intersects(left.phoneKeys, right.phoneKeys) || intersects(
    left.emails.map((email) => email.key),
    right.emails.map((email) => email.key),
  )) {
    return true;
  }
  const assessment = scorePair(left, right, strictness);
  return assessment.nameScore >= 0.92 &&
    assessment.phoneEvidence !== "contradict" &&
    assessment.emailEvidence !== "contradict";
}

function intersects(left: readonly string[], right: readonly string[]): boolean {
  return left.some((value) => right.includes(value));
}

function getStrongNameThreshold(strictness: MatchOptions["strictness"]): number {
  return getMatchThresholds(strictness).strongName;
}

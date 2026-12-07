import { levenshteinDistance, jaroWinklerSimilarity, tokenJaccardSimilarity } from "./similarity";
import type {
  CanonicalMatchKeys,
  Evidence,
  MatchStrictness,
  MatchTier,
  PairAssessment,
} from "./types";

export type MatchThresholds = {
  contact: number;
  supportedName: number;
  strongName: number;
};

const thresholds: Readonly<Record<MatchStrictness, MatchThresholds>> = {
  strict: { contact: 0.55, supportedName: 0.97, strongName: 0.97 },
  balanced: { contact: 0.5, supportedName: 0.92, strongName: 0.92 },
  loose: { contact: 0.45, supportedName: 0.87, strongName: 0.87 },
};

export function getMatchThresholds(strictness: MatchStrictness = "balanced"): MatchThresholds {
  return { ...thresholds[strictness] };
}

export function determineTier(
  nameScore: number,
  phoneEvidence: Evidence,
  emailEvidence: Evidence,
  strictness: MatchStrictness = "balanced",
): MatchTier | undefined {
  const limits = getMatchThresholds(strictness);
  const confirms = phoneEvidence === "confirm" || emailEvidence === "confirm";
  if (confirms) return nameScore >= limits.contact ? "Matched" : "Possible";

  const contradictions = Number(phoneEvidence === "contradict") + Number(emailEvidence === "contradict");
  if (nameScore >= limits.strongName && contradictions === 2) return undefined;
  if (nameScore >= limits.strongName) return contradictions === 0 ? "Matched" : "Possible";
  if (nameScore >= limits.supportedName) return "Possible";
  return undefined;
}

export function scorePair(
  a: CanonicalMatchKeys,
  b: CanonicalMatchKeys,
  strictness: MatchStrictness = "balanced",
): PairAssessment {
  const nameResult = scoreNames(a, b);
  const phoneEvidence = compareSets(a.phoneKeys, b.phoneKeys);
  const emailEvidence = compareEmails(a.emails, b.emails);
  const displayScore = Math.max(0, Math.min(100,
    60 * nameResult.score +
    evidencePoints(phoneEvidence, 25, -10) +
    evidencePoints(emailEvidence, 25, -10, 10),
  ));
  const tier = determineTier(nameResult.score, phoneEvidence, emailEvidence, strictness);
  const reasons = makeReasons(a, b, nameResult, phoneEvidence, emailEvidence);
  if (tier === "Possible" && nameResult.score < getMatchThresholds(strictness).contact &&
      (phoneEvidence === "confirm" || emailEvidence === "confirm")) {
    reasons.push("Same contact details, different name");
  } else if (tier === "Possible" && nameResult.score >= getMatchThresholds(strictness).strongName) {
    reasons.push("Name matches but a contact detail differs");
  } else if (tier === "Possible" && nameResult.score >= getMatchThresholds(strictness).supportedName &&
      phoneEvidence !== "confirm" && emailEvidence !== "confirm") {
    reasons.push("Name similarity requires review");
  }

  return {
    nameScore: nameResult.score,
    displayScore: Math.round(displayScore * 100) / 100,
    phoneEvidence,
    emailEvidence,
    ...(tier ? { tier } : {}),
    reasons,
  };
}

function scoreNames(a: CanonicalMatchKeys, b: CanonicalMatchKeys): { score: number; usedInitial: boolean } {
  const aTokens = [...new Set(a.nameTokens)];
  const bTokens = [...new Set(b.nameTokens)];
  if (aTokens.length === 0 || bTokens.length === 0) return { score: 0, usedInitial: false };

  const exactJaccard = tokenJaccardSimilarity(aTokens, bTokens);
  if (a.hasNonLatinName || b.hasNonLatinName) return { score: exactJaccard, usedInitial: false };

  const tokenResult = tokenSetSimilarity(aTokens, bTokens);
  const sortedA = [...aTokens].sort().join(" ");
  const sortedB = [...bTokens].sort().join(" ");
  const sortedSimilarity = jaroWinklerSimilarity(sortedA, sortedB);
  return {
    score: Math.max(tokenResult.score, sortedSimilarity, exactJaccard),
    usedInitial: tokenResult.usedInitial,
  };
}

function tokenSetSimilarity(
  a: readonly string[],
  b: readonly string[],
): { score: number; usedInitial: boolean } {
  const pairs: { aIndex: number; bIndex: number; weight: number; initial: boolean }[] = [];
  for (let aIndex = 0; aIndex < a.length; aIndex += 1) {
    for (let bIndex = 0; bIndex < b.length; bIndex += 1) {
      const left = a[aIndex] ?? "";
      const right = b[bIndex] ?? "";
      if (left === right) {
        pairs.push({ aIndex, bIndex, weight: 1, initial: false });
        continue;
      }
      if (isInitialMatch(left, right)) {
        pairs.push({ aIndex, bIndex, weight: 0.5, initial: true });
        continue;
      }
      const jaro = jaroWinklerSimilarity(left, right);
      if (jaro >= 0.92) {
        pairs.push({ aIndex, bIndex, weight: jaro, initial: false });
      } else if (letterCount(left) >= 5 && letterCount(right) >= 5) {
        const distance = levenshteinDistance(left, right);
        if (distance <= 1) pairs.push({ aIndex, bIndex, weight: 1, initial: false });
      }
    }
  }

  pairs.sort((left, right) => right.weight - left.weight);
  const matchedA = new Set<number>();
  const matchedB = new Set<number>();
  let total = 0;
  let usedInitial = false;
  for (const pair of pairs) {
    if (matchedA.has(pair.aIndex) || matchedB.has(pair.bIndex)) continue;
    matchedA.add(pair.aIndex);
    matchedB.add(pair.bIndex);
    total += pair.weight;
    usedInitial ||= pair.initial;
  }
  return { score: total / Math.max(a.length, b.length), usedInitial };
}

function isInitialMatch(left: string, right: string): boolean {
  if (Array.from(left).length === 1) return right.startsWith(left);
  if (Array.from(right).length === 1) return left.startsWith(right);
  return false;
}

function letterCount(value: string): number {
  return (value.match(/\p{L}/gu) ?? []).length;
}

function compareSets(a: readonly string[], b: readonly string[]): Evidence {
  if (a.some((value) => b.includes(value))) return "confirm";
  if (a.length > 0 && b.length > 0) return "contradict";
  return "neutral";
}

function compareEmails(
  a: CanonicalMatchKeys["emails"],
  b: CanonicalMatchKeys["emails"],
): Evidence {
  if (a.some((left) => b.some((right) => left.key === right.key))) return "confirm";
  if (a.some((left) => b.some((right) => left.local === right.local && left.domain !== right.domain))) {
    return "partial";
  }
  if (a.length > 0 && b.length > 0) return "contradict";
  return "neutral";
}

function evidencePoints(evidence: Evidence, confirm: number, contradict: number, partial = 0): number {
  if (evidence === "confirm") return confirm;
  if (evidence === "contradict") return contradict;
  if (evidence === "partial") return partial;
  return 0;
}

function makeReasons(
  a: CanonicalMatchKeys,
  b: CanonicalMatchKeys,
  nameResult: { score: number; usedInitial: boolean },
  phoneEvidence: Evidence,
  emailEvidence: Evidence,
): string[] {
  const reasons: string[] = [];
  if (a.nameTokens.length > 0 && b.nameTokens.length > 0) {
    const notes = new Set([...a.aliasNotes, ...b.aliasNotes]);
    if (
      a.originalNameTokens.length === b.originalNameTokens.length &&
      a.originalNameTokens.join(" ") !== b.originalNameTokens.join(" ") &&
      [...a.originalNameTokens].sort().join(" ") === [...b.originalNameTokens].sort().join(" ")
    ) {
      notes.add("order swapped");
    }
    if (nameResult.usedInitial) notes.add("initial/full name");
    const noteText = notes.size > 0 ? ` (${[...notes].join(", ")})` : "";
    reasons.push(`Name ${Math.round(nameResult.score * 100)}%${noteText}`);
  }

  if (phoneEvidence === "confirm") reasons.push("Phone same");
  else if (phoneEvidence === "contradict") reasons.push("Phone differs");

  if (emailEvidence === "confirm") {
    reasons.push(`Email same${emailMatchNote(a.emails, b.emails)}`);
  } else if (emailEvidence === "partial") {
    reasons.push("Email local part same, domain differs");
  } else if (emailEvidence === "contradict") {
    reasons.push("Email differs");
  }
  return reasons;
}

function emailMatchNote(
  a: CanonicalMatchKeys["emails"],
  b: CanonicalMatchKeys["emails"],
): string {
  const exactPairs = a.flatMap((left) => b.filter((right) => left.key === right.key).map((right) => [left, right] as const));
  if (exactPairs.some(([left, right]) =>
    (left.sourceDomain === "googlemail.com" && right.sourceDomain === "gmail.com") ||
    (left.sourceDomain === "gmail.com" && right.sourceDomain === "googlemail.com")
  )) {
    return " (googlemail = gmail)";
  }
  if (exactPairs.some(([left, right]) => left.gmailAliasesApplied || right.gmailAliasesApplied)) {
    return " (Gmail dots/plus tags ignored)";
  }
  return "";
}

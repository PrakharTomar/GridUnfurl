import { describe, expect, it } from "vitest";
import { generateCandidates, MAX_NAME_BLOCK_SIZE } from "./blocking";
import { MATCH_ROW_LIMIT, matchLists } from "./assign";
import { buildMatchKeys, getSharedMappedFields } from "./keys";
import { determineTier, getMatchThresholds, scorePair } from "./score";
import {
  jaroWinklerSimilarity,
  levenshteinDistance,
  tokenJaccardSimilarity,
} from "./similarity";
import type { CanonicalMatchKeys, MatchRow } from "./types";

function keys(row: MatchRow, rowNumber = 1): CanonicalMatchKeys {
  return buildMatchKeys(row, {}, rowNumber);
}

describe("similarity functions", () => {
  it("calculates Jaro-Winkler similarities including empty and prefix cases", () => {
    expect(jaroWinklerSimilarity("", "")).toBe(1);
    expect(jaroWinklerSimilarity("a", "")).toBe(0);
    expect(jaroWinklerSimilarity("martha", "marhta")).toBeCloseTo(0.961, 2);
    expect(jaroWinklerSimilarity("abcd", "abce")).toBeGreaterThan(0.8);
  });

  it("calculates Levenshtein distance over Unicode code points", () => {
    expect(levenshteinDistance("", "abc")).toBe(3);
    expect(levenshteinDistance("kitten", "sitting")).toBe(3);
    expect(levenshteinDistance("😀a", "😀b")).toBe(1);
  });

  it("calculates token Jaccard similarity without double-counting", () => {
    expect(tokenJaccardSimilarity("a b a", "b c")).toBeCloseTo(1 / 3);
    expect(tokenJaccardSimilarity([], [])).toBe(1);
    expect(tokenJaccardSimilarity(["a"], [])).toBe(0);
  });
});

describe("canonical match keys", () => {
  it("removes titles, punctuation, and normalises name aliases", () => {
    const result = keys({ name: "Dr. Md. Tariq-Sharma" });
    expect(result.canonicalName).toBe("mohammad tariq sharma");
    expect(result.aliasNotes).toEqual(["Md → Mohammad"]);
  });

  it("matches Mohd and Mohammed name variants", () => {
    const result = scorePair(
      keys({ name: "Mohd Tariq Sharma" }),
      keys({ name: "Mohammed Tariq Sharma" }),
    );
    expect(result.nameScore).toBe(1);
    expect(result.reasons[0]).toContain("Mohd → Mohammad");
    expect(result.reasons[0]).toContain("Mohammed → Mohammad");
  });

  it("joins first and last names and handles swapped name order", () => {
    const firstLast = keys({ firstName: "Aarav", lastName: "Chatterjee" });
    const fullName = keys({ name: "Chatterjee Aarav" });
    expect(firstLast.nameTokens).toEqual(["aarav", "chatterjee"]);
    expect(scorePair(firstLast, fullName).nameScore).toBe(1);
    expect(scorePair(firstLast, fullName).reasons[0]).toContain("order swapped");
  });

  it("matches initials to full names at half token weight", () => {
    const initial = keys({ name: "A. Chatterjee" });
    const fullName = keys({ name: "Aarav Chatterjee" });
    expect(scorePair(initial, fullName).nameScore).toBeGreaterThanOrEqual(0.75);
    expect(scorePair(initial, fullName).reasons[0]).toContain("initial/full name");
  });

  it("canonicalises Gmail dots, plus tags, and googlemail domains", () => {
    const first = keys({ email: "First.Last+tag@googlemail.com" });
    const second = keys({ email: "firstlast@gmail.com" });
    expect(first.emails[0]?.key).toBe("firstlast@gmail.com");
    expect(scorePair(first, second).emailEvidence).toBe("confirm");
    expect(scorePair(first, second).reasons.join(" ")).toContain("googlemail = gmail");
  });

  it("collects multiple valid phone numbers and emails", () => {
    const result = keys({
      phone: "+91 9876543210; +91 9123456780",
      email: "one@example.org; two@example.net",
    });
    expect(result.phoneKeys).toEqual(["+919876543210", "+919123456780"]);
    expect(result.emails.map((email) => email.key)).toEqual(["one@example.org", "two@example.net"]);
  });

  it("normalises numeric Excel phone cells", () => {
    const result = keys({ phone: 9876543210 });
    expect(result.phoneKeys).toContain("+919876543210");
  });

  it("uses exact token equality for non-Latin names", () => {
    const exact = scorePair(keys({ name: "Иван Петров" }), keys({ name: "Иван Петров" }));
    const changed = scorePair(keys({ name: "Иван Петров" }), keys({ name: "Иван Петро́в" }));
    expect(exact.nameScore).toBe(1);
    expect(changed.nameScore).toBeCloseTo(1 / 3);
  });
});

describe("tier rules", () => {
  it("applies every Balanced tier rule", () => {
    expect(determineTier(0.6, "confirm", "neutral")).toBe("Matched");
    expect(determineTier(0.49, "confirm", "neutral")).toBe("Possible");
    expect(determineTier(0.92, "neutral", "neutral")).toBe("Matched");
    expect(determineTier(0.92, "contradict", "contradict")).toBe("Possible");
    expect(determineTier(0.8, "neutral", "confirm")).toBe("Matched");
    expect(determineTier(0.91, "neutral", "neutral")).toBe("Matched");
    expect(determineTier(0.89, "neutral", "neutral")).toBeUndefined();
  });

  it("moves each name threshold by 0.05 for Strict and Loose", () => {
    expect(getMatchThresholds("strict")).toEqual({
      contact: 0.55,
      supportedName: 0.95,
      strongName: 0.95,
    });
    expect(getMatchThresholds("loose")).toEqual({
      contact: 0.45,
      supportedName: 0.85,
      strongName: 0.85,
    });
    expect(determineTier(0.54, "confirm", "neutral", "strict")).toBe("Possible");
    expect(determineTier(0.55, "confirm", "neutral", "strict")).toBe("Matched");
  });

  it("does not label the same name with two contradictory contacts Matched", () => {
    const result = scorePair(
      keys({ name: "Aarav Shah", phone: "+91 9876543210", email: "a@example.org" }),
      keys({ name: "Aarav Shah", phone: "+91 9123456780", email: "other@example.net" }),
    );
    expect(result.tier).toBe("Possible");
    expect(result.phoneEvidence).toBe("contradict");
    expect(result.emailEvidence).toBe("contradict");
  });

  it("marks matching contact details with no name as Possible", () => {
    const result = scorePair(
      keys({ phone: "+91 9876543210" }),
      keys({ phone: "+91 9876543210" }),
    );
    expect(result.tier).toBe("Possible");
  });

  it("marks equal email local parts on different domains as partial evidence", () => {
    const result = scorePair(
      keys({ email: "person@example.org" }),
      keys({ email: "person@example.net" }),
    );
    expect(result.emailEvidence).toBe("partial");
  });
});

describe("candidate blocking and assignment", () => {
  it("skips a 10,000-row common surname block", () => {
    const rows = Array.from({ length: 10_000 }, (_value, index) =>
      keys({ name: `Person ${String(index + 1).padStart(5, "0")} Surname` }, index + 1)
    );
    expect(MAX_NAME_BLOCK_SIZE).toBe(2000);
    expect(generateCandidates(rows.slice(0, 1), rows.slice(1))).toEqual([]);
  });

  it("handles one empty list and reports every B row as unmatched", () => {
    const result = matchLists([], [{ name: "Person One" }, { name: "Person Two" }]);
    expect(result.assignments).toEqual([]);
    expect(result.unmatchedBRows).toEqual([1, 2]);
    expect(matchLists([{ name: "Person One" }], []).assignments[0]?.tier).toBe("Not found");
  });

  it("requires at least one shared mapped field", () => {
    expect(() => getSharedMappedFields(["name"], ["email"])).toThrow(
      "Map at least one column that both lists share.",
    );
    expect(() => matchLists(
      [{ name: "Person One" }],
      [{ email: "person@example.org" }],
      { mappedFields: { listA: ["name"], listB: ["email"] } },
    )).toThrow("Map at least one column that both lists share.");
  });

  it("flags multiple A rows assigned to the same B row as possible duplicates", () => {
    const result = matchLists(
      [
        { name: "Aarav Shah", phone: "+91 9876543210" },
        { name: "Aarav Shah", phone: "+91 9876543210" },
      ],
      [{ name: "Aarav Shah", phone: "+91 9876543210" }],
    );
    expect(result.assignments.map((assignment) => assignment.tier)).toEqual(["Possible", "Possible"]);
    expect(result.assignments[0]?.duplicateARows).toEqual([2]);
    expect(result.assignments[1]?.duplicateARows).toEqual([1]);
  });

  it("demotes a match when another qualifying candidate is within five points", () => {
    const result = matchLists(
      [{ name: "Aarav Shah", phone: "+91 9876543210" }],
      [
        { name: "Aarav Shah", phone: "+91 9876543210" },
        { name: "Aarav Shah", phone: "+91 9876543210" },
      ],
    );
    expect(result.assignments[0]?.tier).toBe("Possible");
    expect(result.assignments[0]?.closeCandidateRows).toEqual([2]);
    expect(result.unmatchedBRows).toEqual([2]);
  });

  it("enforces the documented per-list row limit", () => {
    expect(MATCH_ROW_LIMIT).toBe(50_000);
    const tooMany: MatchRow[] = new Array(MATCH_ROW_LIMIT + 1);
    expect(() => matchLists(tooMany, [])).toThrow("Your list exceeds the 50,000-row limit.");
  });
});

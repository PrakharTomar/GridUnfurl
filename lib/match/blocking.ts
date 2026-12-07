import type { CanonicalMatchKeys } from "./types";

export const MAX_NAME_BLOCK_SIZE = 2000;

export type CandidatePair = {
  aIndex: number;
  bIndex: number;
};

export function generateCandidates(
  listA: readonly CanonicalMatchKeys[],
  listB: readonly CanonicalMatchKeys[],
): CandidatePair[] {
  const emailIndex = indexBy(listB, (row) => row.emails.map((email) => `email:${email.key}`));
  const phoneIndex = indexBy(listB, (row) => row.phoneKeys.map((phone) => `phone:${phone}`));
  const nameIndex = indexBy(listB, (row) => row.nameBlockKeys);
  const initialsIndex = indexBy(listB, (row) => row.initialsLastKey ? [row.initialsLastKey] : []);
  const pairs: CandidatePair[] = [];

  for (let aIndex = 0; aIndex < listA.length; aIndex += 1) {
    const row = listA[aIndex];
    if (!row) continue;
    const candidates = new Set<number>();
    addMatches(candidates, emailIndex, row.emails.map((email) => `email:${email.key}`));
    addMatches(candidates, phoneIndex, row.phoneKeys.map((phone) => `phone:${phone}`));

    for (const key of row.nameBlockKeys) {
      const block = nameIndex.get(key);
      if (block && block.length <= MAX_NAME_BLOCK_SIZE) {
        for (const bIndex of block) candidates.add(bIndex);
      }
    }

    const initialsBlock = row.initialsLastKey ? initialsIndex.get(row.initialsLastKey) : undefined;
    if (initialsBlock && initialsBlock.length <= MAX_NAME_BLOCK_SIZE) {
      for (const bIndex of initialsBlock) candidates.add(bIndex);
    }
    for (const bIndex of candidates) pairs.push({ aIndex, bIndex });
  }
  return pairs;
}

function indexBy(
  rows: readonly CanonicalMatchKeys[],
  getKeys: (row: CanonicalMatchKeys) => readonly string[],
): Map<string, number[]> {
  const index = new Map<string, number[]>();
  rows.forEach((row, rowIndex) => {
    for (const key of new Set(getKeys(row))) {
      const bucket = index.get(key);
      if (bucket) bucket.push(rowIndex);
      else index.set(key, [rowIndex]);
    }
  });
  return index;
}

function addMatches(indexes: Set<number>, index: Map<string, number[]>, keys: readonly string[]): void {
  for (const key of keys) {
    for (const rowIndex of index.get(key) ?? []) indexes.add(rowIndex);
  }
}

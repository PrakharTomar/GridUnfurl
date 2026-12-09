export function jaroWinklerSimilarity(left: string, right: string): number {
  const a = Array.from(left);
  const b = Array.from(right);
  if (a.length === 0 || b.length === 0) return a.length === b.length ? 1 : 0;
  if (left === right) return 1;

  const matchDistance = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aMatches = new Array<boolean>(a.length).fill(false);
  const bMatches = new Array<boolean>(b.length).fill(false);
  let matches = 0;

  for (let aIndex = 0; aIndex < a.length; aIndex += 1) {
    const start = Math.max(0, aIndex - matchDistance);
    const end = Math.min(aIndex + matchDistance + 1, b.length);
    for (let bIndex = start; bIndex < end; bIndex += 1) {
      if (bMatches[bIndex] || a[aIndex] !== b[bIndex]) continue;
      aMatches[aIndex] = true;
      bMatches[bIndex] = true;
      matches += 1;
      break;
    }
  }
  if (matches === 0) return 0;

  let transpositions = 0;
  let bIndex = 0;
  for (let aIndex = 0; aIndex < a.length; aIndex += 1) {
    if (!aMatches[aIndex]) continue;
    while (!bMatches[bIndex]) bIndex += 1;
    if (a[aIndex] !== b[bIndex]) transpositions += 1;
    bIndex += 1;
  }

  const halfTranspositions = transpositions / 2;
  const jaro = (
    matches / a.length +
    matches / b.length +
    (matches - halfTranspositions) / matches
  ) / 3;
  if (jaro <= 0.7) return jaro;

  let prefix = 0;
  while (prefix < Math.min(4, a.length, b.length) && a[prefix] === b[prefix]) prefix += 1;
  return jaro + prefix * 0.1 * (1 - jaro);
}

export function levenshteinDistance(left: string, right: string): number {
  const a = Array.from(left);
  const b = Array.from(right);
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_value, index) => index);
  for (let aIndex = 1; aIndex <= a.length; aIndex += 1) {
    const current = [aIndex];
    for (let bIndex = 1; bIndex <= b.length; bIndex += 1) {
      const substitutionCost = a[aIndex - 1] === b[bIndex - 1] ? 0 : 1;
      current[bIndex] = Math.min(
        (previous[bIndex] ?? 0) + 1,
        (current[bIndex - 1] ?? 0) + 1,
        (previous[bIndex - 1] ?? 0) + substitutionCost,
      );
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

export function levenshteinDistanceAtMost(
  left: string,
  right: string,
  limit: number,
): number | undefined {
  const a = Array.from(left);
  const b = Array.from(right);
  if (!Number.isInteger(limit) || limit < 0 || Math.abs(a.length - b.length) > limit) return undefined;
  const outsideBand = limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_value, index) =>
    index <= limit ? index : outsideBand,
  );

  for (let aIndex = 1; aIndex <= a.length; aIndex += 1) {
    const current = Array.from({ length: b.length + 1 }, () => outsideBand);
    if (aIndex <= limit) current[0] = aIndex;
    const start = Math.max(1, aIndex - limit);
    const end = Math.min(b.length, aIndex + limit);
    let rowMinimum = aIndex <= limit ? aIndex : outsideBand;
    for (let bIndex = start; bIndex <= end; bIndex += 1) {
      const substitutionCost = a[aIndex - 1] === b[bIndex - 1] ? 0 : 1;
      current[bIndex] = Math.min(
        (current[bIndex - 1] ?? outsideBand) + 1,
        (previous[bIndex] ?? outsideBand) + 1,
        (previous[bIndex - 1] ?? outsideBand) + substitutionCost,
      );
      rowMinimum = Math.min(rowMinimum, current[bIndex] ?? outsideBand);
    }
    if (rowMinimum > limit) return undefined;
    previous = current;
  }

  const distance = previous[b.length];
  return distance !== undefined && distance <= limit ? distance : undefined;
}

export function tokenJaccardSimilarity(
  left: string | readonly string[],
  right: string | readonly string[],
): number {
  const a = new Set(typeof left === "string" ? splitTokens(left) : left);
  const b = new Set(typeof right === "string" ? splitTokens(right) : right);
  if (a.size === 0 || b.size === 0) return a.size === b.size ? 1 : 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  return intersection / (a.size + b.size - intersection);
}

function splitTokens(value: string): string[] {
  return value.trim().split(/\s+/).filter(Boolean);
}

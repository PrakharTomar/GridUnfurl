export { generateCandidates, MAX_NAME_BLOCK_SIZE } from "./blocking";
export { MATCH_ROW_LIMIT, matchLists } from "./assign";
export { buildMatchKeys, getSharedMappedFields } from "./keys";
export { applyNameAlias, describeNameAlias, NAME_ALIASES } from "./name-aliases";
export {
  getMatchThresholds,
  determineTier,
  scorePair,
  type MatchThresholds,
} from "./score";
export {
  jaroWinklerSimilarity,
  levenshteinDistance,
  tokenJaccardSimilarity,
} from "./similarity";
export type {
  CanonicalEmail,
  CanonicalMatchKeys,
  Evidence,
  MatchAssignment,
  MatchField,
  MatchOptions,
  MatchRow,
  MatchRunResult,
  MatchStrictness,
  MatchTier,
  DuplicateBRow,
  PairAssessment,
} from "./types";

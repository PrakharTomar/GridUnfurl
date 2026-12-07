import type { CountryCode } from "libphonenumber-js";

export type MatchField = "name" | "phone" | "email";
export type MatchStrictness = "strict" | "balanced" | "loose";
export type MatchTier = "Matched" | "Possible";
export type AssignmentTier = MatchTier | "Not found";
export type Evidence = "confirm" | "partial" | "contradict" | "neutral";

export type MatchRow = {
  rowNumber?: number;
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | number | null;
  email?: string | null;
};

export type MatchOptions = {
  strictness?: MatchStrictness;
  phoneCountry?: CountryCode;
  gmailEquivalence?: boolean;
  mappedFields?: {
    listA: readonly MatchField[];
    listB: readonly MatchField[];
  };
};

export type KeyOptions = Pick<MatchOptions, "phoneCountry" | "gmailEquivalence"> & {
  activeFields?: readonly MatchField[];
};

export type CanonicalEmail = {
  key: string;
  local: string;
  domain: string;
  sourceDomain: string;
  gmailAliasesApplied: boolean;
};

export type CanonicalMatchKeys = {
  rowNumber: number;
  canonicalName: string;
  originalNameTokens: string[];
  nameTokens: string[];
  nameBlockKeys: string[];
  initialsLastKey: string;
  hasNonLatinName: boolean;
  aliasNotes: string[];
  phoneKeys: string[];
  emails: CanonicalEmail[];
};

export type PairAssessment = {
  nameScore: number;
  displayScore: number;
  phoneEvidence: Evidence;
  emailEvidence: Evidence;
  tier?: MatchTier;
  reasons: string[];
};

export type MatchAssignment = {
  listARow: number;
  listBRow?: number;
  tier: AssignmentTier;
  displayScore?: number;
  nameScore?: number;
  reasons: string[];
  closeCandidateRows?: number[];
  duplicateARows?: number[];
  duplicateBRows?: number[];
};

export type DuplicateBRow = {
  rowNumber: number;
  duplicateOfRow: number;
  reason: string;
};

export type MatchRunResult = {
  assignments: MatchAssignment[];
  unmatchedBRows: number[];
  duplicateBRows: DuplicateBRow[];
};

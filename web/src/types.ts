export type EligibilityOutcome =
  | 'POTENTIALLY_ELIGIBLE'
  | 'POTENTIAL_RESTRICTION'
  | 'VERIFICATION_REQUIRED'
  | 'INSUFFICIENT_INFO'
  | 'UNRESOLVED';

export interface EligibilityResult {
  id: string;
  ruleId?: string;
  category: string;
  outcome: EligibilityOutcome;
  explanation: string;
  conditions?: string | null;
  exceptions?: string | null;
  accountType?: string | null;
  documentation?: string | null;
  repatriation?: string | null;
  taxConsiderations?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  effectiveDate?: string | null;
  lastVerified?: string | null;
  reviewStatus: string;
  version: number;
  isIllustrative: boolean;
}

export interface EligibilityCheck {
  id: string;
  categoryId?: string | null;
  countryOfResidence: string;
  residencyStatus: string;
  investmentAmount?: string | null;
  repatriationPreference?: string | null;
  overallOutcome: string;
  summary?: string | null;
  createdAt: string;
  results?: EligibilityResult[];
}

export interface InvestmentCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  riskLevel?: string | null;
  liquidity?: string | null;
  repatriation?: string | null;
  taxComplexity?: string | null;
  accountRequirements?: string | null;
  officialSources: string[];
  isActive: boolean;
}

export interface UserProfile {
  countryOfResidence: string;
  residencyStatus: string;
  investmentObjectives: string[];
  riskPreference: string;
  investmentAmountRange: string;
  repatriationPreference: string;
  existingBanking: string[];
  completedOnboarding: boolean;
}

/** A conflict between matched rules that disagree on the outcome. */
export interface EligibilityConflict {
  outcome: EligibilityOutcome;
  ruleIds: string[];
}

/** Explainability metadata returned with an eligibility check. */
export interface VerdictDetails {
  conflicts?: EligibilityConflict[];
  missingInputs?: string[];
  rulesConsidered?: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  ruleId?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface WatchlistSubscription {
  id: string;
  userId: string;
  country: string;
  residencyStatus: string;
  emailAlerts: boolean;
  createdAt: string;
}

export interface RuleExplorerEntry {
  id: string;
  ruleId: string;
  categoryId: string;
  categoryName: string;
  jurisdiction: string;
  investorCategory: string;
  outcome: string;
  explanation: string;
  conditionsDetail?: string | null;
  exceptions?: string | null;
  accountType?: string | null;
  documentation?: string | null;
  repatriation?: string | null;
  taxConsiderations?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  lastVerified?: string | null;
  status: string;
  version: number;
}

export interface RuleReport {
  id: string;
  ruleId: string;
  ruleInternalId?: string | null;
  userId: string;
  reason: string;
  details?: string | null;
  status: string;
  createdAt: string;
  resolvedAt?: string | null;
  resolvedBy?: string | null;
}

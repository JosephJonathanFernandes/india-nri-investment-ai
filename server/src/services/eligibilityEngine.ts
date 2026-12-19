/**
 * Deterministic eligibility rules engine.
 *
 * Evaluates stored EligibilityRule records against a user's profile and an
 * investment category. Rules are versioned, carry explicit conditions, and
 * never silently override one another: conflicting outcomes for the same
 * input produce an unresolved result flagged for manual review.
 *
 * All logic is deterministic and separate from AI-generated text and tax
 * calculations.
 */

import { db, type StoreEligibilityRule, type StoreInvestmentCategory } from '../db';
import {
  engineSummary,
  hindiRuleExplanation,
  hindiCategoryFields,
  outcomeLabels,
  type ServerLang,
} from './serverI18n';

export { outcomeLabels };

export type EligibilityOutcome =
  | 'POTENTIALLY_ELIGIBLE'
  | 'POTENTIAL_RESTRICTION'
  | 'VERIFICATION_REQUIRED'
  | 'INSUFFICIENT_INFO'
  | 'UNRESOLVED';

export interface EligibilityInput {
  countryOfResidence: string;
  residencyStatus: string; // NRI | OCI | OTHER
  category: string; // category name or slug
  investmentAmount?: number | string;
  repatriationPreference?: string;
  existingBanking?: string[];
}

export interface MatchedRule {
  ruleId: string;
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
  effectiveFrom?: Date | null;
  effectiveTo?: Date | null;
  lastVerified?: Date | null;
  status: string;
  version: number;
  isIllustrative: boolean;
  matched: boolean;
  matchReasons: string[];
}

/** A group of matched rules that disagree on the outcome for the same input. */
export interface EligibilityConflict {
  outcome: EligibilityOutcome;
  ruleIds: string[];
}

/** Result of evaluating the rules engine for one input. */
export interface EligibilityEvaluation {
  overallOutcome: EligibilityOutcome;
  summary: string;
  rules: MatchedRule[];
  unresolved: boolean;
  /** Conflicting outcome groups (populated only when rules disagree). */
  conflicts: EligibilityConflict[];
  /** Input fields that would have allowed more rules to be evaluated. */
  missingInputs: string[];
  /** Number of candidate rules considered for this input. */
  rulesConsidered: number;
  /** Time-machine mode: null for a current evaluation, else the as-of date. */
  asOf: string | null;
  mode: 'current' | 'historical' | 'projected';
}

/**
 * Normalize a raw stored outcome into one of our public outcome categories.
 */
function normalizeOutcome(raw: string): EligibilityOutcome {
  const r = String(raw).toUpperCase();
  if (r.includes('ELIGIBLE') && !r.includes('RESTRICT')) return 'POTENTIALLY_ELIGIBLE';
  if (r.includes('RESTRICT') || r.includes('PROHIBIT')) return 'POTENTIAL_RESTRICTION';
  if (r.includes('VERIFICATION') || r.includes('REQUIRED')) return 'VERIFICATION_REQUIRED';
  if (r.includes('INSUFFICIENT') || r.includes('UNKNOWN')) return 'INSUFFICIENT_INFO';
  return 'INSUFFICIENT_INFO';
}

/**
 * Check whether a single condition clause is satisfied by the input.
 * Also reports when the clause could not be evaluated because the user
 * did not supply the relevant input, so we can prompt for it.
 */
function conditionMet(
  condition: any,
  input: EligibilityInput
): { met: boolean; reason: string; missing?: string } {
  const key = String(condition.key ?? condition.field ?? '');
  const op = String(condition.operator ?? 'eq');
  const value = condition.value;
  const negated = condition.not === true;

  let met = false;
  let missing: string | undefined;
  let reason = `${key} ${op} ${JSON.stringify(value)}`;

  switch (key) {
    case 'jurisdiction':
    case 'countryOfResidence':
      met = matchList(input.countryOfResidence, value, op);
      reason = `country of residence is "${input.countryOfResidence}"`;
      break;
    case 'residencyStatus':
    case 'investorCategory':
      met = matchList(input.residencyStatus, value, op);
      reason = `residency status is "${input.residencyStatus}"`;
      break;
    case 'category':
    case 'investmentCategory':
      met = matchList(input.category, value, op);
      reason = `investment category is "${input.category}"`;
      break;
    case 'repatriationPreference':
      if (!input.repatriationPreference) missing = 'repatriationPreference';
      met = matchList(input.repatriationPreference ?? '', value, op);
      reason = `repatriation preference is "${input.repatriationPreference ?? 'unspecified'}"`;
      break;
    case 'investmentAmount': {
      const amt = parseAmount(input.investmentAmount);
      const val = parseAmount(value);
      if (amt === null) missing = 'investmentAmount';
      if (amt === null || val === null) {
        met = false;
        reason = 'investment amount could not be compared';
      } else {
        met = compareNumbers(amt, op, val);
        reason = `investment amount ${formatAmount(amt)} ${op} ${formatAmount(val)}`;
      }
      break;
    }
    case 'requiresAccount':
    case 'accountTypes':
    case 'existingBanking': {
      const banking = input.existingBanking ?? [];
      const required = Array.isArray(value) ? value : [value];
      if (banking.length === 0) missing = 'existingBanking';
      met = required.some((v: any) => banking.includes(String(v)));
      reason = `existing banking includes ${JSON.stringify(required)}`;
      break;
    }
    case 'excludedCountries':
    case 'restrictedCountries': {
      const excluded = Array.isArray(value) ? value : [value];
      met = !excluded.includes(input.countryOfResidence);
      reason = `country not in restricted list`;
      break;
    }
    case 'repatriationAllowed':
      if (!input.repatriationPreference) missing = 'repatriationPreference';
      met = Boolean(value) === (input.repatriationPreference ? true : false);
      reason = `repatriation preference stated`;
      break;
    case 'minHoldingPeriod':
    case 'maxHoldingPeriod':
      // No holding period in input; treat as not determinable.
      met = false;
      missing = 'holdingPeriod';
      reason = 'holding period not provided';
      break;
    default:
      // Unknown condition key: cannot evaluate deterministically.
      met = false;
      reason = `condition "${key}" could not be evaluated`;
      break;
  }

  if (negated) met = !met;
  return { met, reason, missing };
}

function matchList(inputValue: string, conditionValue: any, op: string): boolean {
  const list = Array.isArray(conditionValue) ? conditionValue : [conditionValue];
  const normalized = list.map((v) => String(v).toLowerCase().trim());
  const input = inputValue.toLowerCase().trim();
  if (op === 'not_in' || op === '!=') return !normalized.includes(input);
  return normalized.includes(input);
}

function compareNumbers(a: number, op: string, b: number): boolean {
  switch (op) {
    case 'eq':
    case '=':
      return a === b;
    case 'ne':
    case '!=':
      return a !== b;
    case 'gt':
    case '>':
      return a > b;
    case 'gte':
    case '>=':
      return a >= b;
    case 'lt':
    case '<':
      return a < b;
    case 'lte':
    case '<=':
      return a <= b;
    case 'between':
      return a >= b && a <= b; // b treated as lower; upper not supported here
    default:
      return false;
  }
}

function parseAmount(value: any): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(String(value).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function formatAmount(n: number): string {
  return n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/**
 * Evaluate rules for an input. Returns matched rules and an overall outcome.
 * Also reports conflicts between matched rules and which inputs were missing,
 * so the UI can explain the verdict and ask for the right additional details.
 */
export async function evaluateEligibility(
  input: EligibilityInput,
  lang: ServerLang = 'en',
  asOf: Date | null = null
): Promise<EligibilityEvaluation> {
  const categories = await db.listInvestmentCategories(true);
  let category = categories.find(
    (c: StoreInvestmentCategory) =>
      c.name.toLowerCase() === input.category.toLowerCase() || c.slug === input.category
  );
  if (!category) {
    category = categories.find(
      (c: StoreInvestmentCategory) => c.slug === input.category.toLowerCase()
    );
  }

  const now = new Date();
  const referenceDate = asOf ?? now;
  const timeMachine = asOf !== null;
  const allRules = timeMachine
    ? await db.listEligibilityRules({ isActive: true })
    : await db.listEligibilityRules({ isActive: true, status: 'PUBLISHED' });

  // Filter rules relevant to this category + jurisdiction + investor category.
  const relevant = allRules.filter((r: StoreEligibilityRule) => {
    if (category && r.categoryId !== category.id) return false;
    // jurisdiction match: exact or wildcard '*'
    if (
      r.jurisdiction &&
      r.jurisdiction !== '*' &&
      r.jurisdiction.toLowerCase() !== input.countryOfResidence.toLowerCase()
    ) {
      return false;
    }
    // investor category match: exact or wildcard 'ANY'
    if (
      r.investorCategory &&
      r.investorCategory !== 'ANY' &&
      r.investorCategory.toLowerCase() !== input.residencyStatus.toLowerCase()
    ) {
      return false;
    }
    // effective date range check (against the reference/as-of date)
    if (r.effectiveFrom && r.effectiveFrom > referenceDate) return false;
    if (r.effectiveTo && r.effectiveTo < referenceDate) return false;
    // Time machine: drafts join once their effectiveFrom has arrived
    // (marked illustrative); archived rules never apply.
    if (timeMachine) {
      if (r.status === 'ARCHIVED') return false;
      if (r.status === 'DRAFT' && !r.effectiveFrom) return false;
    }
    return true;
  });

  const matched: MatchedRule[] = [];
  const missingInputs = new Set<string>();

  for (const rule of relevant) {
    const conditions: any[] = Array.isArray(rule.conditions) ? rule.conditions : [rule.conditions];
    const matchReasons: string[] = [];
    let allMet = true;
    let anyMet = false;

    if (conditions.length === 0) {
      // No conditions: rule applies broadly.
      allMet = true;
      anyMet = true;
    } else {
      for (const cond of conditions) {
        const r = conditionMet(cond, input);
        if (r.missing) missingInputs.add(r.missing);
        matchReasons.push(`${r.met ? 'MATCH' : 'NO-MATCH'}: ${r.reason}`);
        if (r.met) anyMet = true;
        else allMet = false;
      }
    }

    // A rule matches if all its conditions are met (AND semantics within a rule).
    if (allMet && (conditions.length > 0 || anyMet)) {
      const categoryName = category ? category.name : input.category;
      const catHi = lang === 'hi' ? hindiCategoryFields(categoryName) : undefined;
      matched.push({
        ruleId: rule.ruleId,
        category: categoryName,
        outcome: normalizeOutcome(rule.outcome),
        explanation:
          lang === 'hi' ? (hindiRuleExplanation(rule.ruleId) ?? rule.explanation) : rule.explanation,
        conditions: catHi?.conditionsDetail ?? rule.conditionsDetail ?? null,
        exceptions: rule.exceptions ?? null,
        accountType: catHi?.accountType ?? rule.accountType ?? null,
        documentation: catHi?.documentation ?? rule.documentation ?? null,
        repatriation: catHi?.repatriation ?? rule.repatriation ?? null,
        taxConsiderations: catHi?.taxConsiderations ?? rule.taxConsiderations ?? null,
        sourceUrl: rule.sourceUrl ?? null,
        sourceName: rule.sourceName ?? null,
        effectiveFrom: rule.effectiveFrom ?? null,
        effectiveTo: rule.effectiveTo ?? null,
        lastVerified: rule.lastVerified ?? null,
        status: rule.status,
        version: rule.version,
        isIllustrative: rule.status === 'DRAFT',
        matched: true,
        matchReasons,
      });
    }
  }

  const overall = computeOverallOutcome(matched, lang);

  // Group matched rules by outcome so conflicts are explicit and traceable.
  const byOutcome = new Map<EligibilityOutcome, string[]>();
  for (const r of matched) {
    if (!byOutcome.has(r.outcome)) byOutcome.set(r.outcome, []);
    byOutcome.get(r.outcome)!.push(r.ruleId);
  }
  const conflicts: EligibilityConflict[] =
    byOutcome.size > 1
      ? [...byOutcome.entries()].map(([outcome, ruleIds]) => ({ outcome, ruleIds }))
      : [];

  return {
    overallOutcome: overall.outcome,
    summary: overall.summary,
    rules: matched,
    unresolved: overall.unresolved,
    conflicts,
    missingInputs: [...missingInputs],
    rulesConsidered: relevant.length,
    asOf: asOf ? asOf.toISOString() : null,
    mode: !asOf ? 'current' : asOf.getTime() < now.getTime() ? 'historical' : 'projected',
  };
}

/**
 * Combine multiple matched rule outcomes into a single overall outcome.
 *
 * Conflict policy: if matching rules disagree on the outcome category, the
 * result is UNRESOLVED (manual review) rather than arbitrarily picking one.
 */
function computeOverallOutcome(rules: MatchedRule[], lang: ServerLang = 'en'): {
  outcome: EligibilityOutcome;
  summary: string;
  unresolved: boolean;
} {
  if (rules.length === 0) {
    return {
      outcome: 'INSUFFICIENT_INFO',
      summary: engineSummary(lang, {
        outcome: 'INSUFFICIENT_INFO',
        unresolved: false,
        hasRestriction: false,
        hasVerification: false,
        noRules: true,
      }),
      unresolved: false,
    };
  }

  const outcomes = [...new Set(rules.map((r) => r.outcome))];
  const hasRestriction = rules.some((r) => r.outcome === 'POTENTIAL_RESTRICTION');
  const hasVerification = rules.some((r) => r.outcome === 'VERIFICATION_REQUIRED');
  let outcome: EligibilityOutcome;
  let unresolved = false;

  if (outcomes.length === 1) {
    outcome = outcomes[0];
    unresolved = false;
  } else {
    // Conflicting outcomes -> unresolved for manual review.
    unresolved = true;
    outcome = 'UNRESOLVED';
  }

  const summary = engineSummary(lang, {
    outcome,
    unresolved,
    hasRestriction,
    hasVerification,
    noRules: false,
  });

  return { outcome, summary, unresolved: unresolved };
}

export const OUTCOME_LABELS: Record<EligibilityOutcome, string> = {
  POTENTIALLY_ELIGIBLE: 'Potentially eligible',
  POTENTIAL_RESTRICTION: 'Potential restriction',
  VERIFICATION_REQUIRED: 'Additional verification required',
  INSUFFICIENT_INFO: 'Insufficient information',
  UNRESOLVED: 'Unresolved — manual review',
};

export const OUTCOME_VARIANT: Record<EligibilityOutcome, string> = {
  POTENTIALLY_ELIGIBLE: 'eligible',
  POTENTIAL_RESTRICTION: 'restriction',
  VERIFICATION_REQUIRED: 'verification',
  INSUFFICIENT_INFO: 'insufficient',
  UNRESOLVED: 'unresolved',
};

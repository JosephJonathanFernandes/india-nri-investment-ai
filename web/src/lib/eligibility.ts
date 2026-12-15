import type { EligibilityOutcome } from '@/types';

export const OUTCOME_LABEL: Record<string, string> = {
  POTENTIALLY_ELIGIBLE: 'Potentially eligible',
  POTENTIAL_RESTRICTION: 'Potential restriction',
  VERIFICATION_REQUIRED: 'Verification required',
  INSUFFICIENT_INFO: 'Insufficient information',
  UNRESOLVED: 'Unresolved',
};

export type BadgeVariant =
  | 'eligible'
  | 'restriction'
  | 'verification'
  | 'insufficient'
  | 'illustrative';

export const OUTCOME_VARIANT: Record<EligibilityOutcome | string, BadgeVariant> = {
  POTENTIALLY_ELIGIBLE: 'eligible',
  POTENTIAL_RESTRICTION: 'restriction',
  VERIFICATION_REQUIRED: 'verification',
  INSUFFICIENT_INFO: 'insufficient',
  UNRESOLVED: 'illustrative',
};

export const MISSING_INPUT_INFO: Record<string, { label: string; hint: string }> = {
  investmentAmount: {
    label: 'Investment amount',
    hint: 'Some rules have amount thresholds and could not be evaluated without an amount.',
  },
  repatriationPreference: {
    label: 'Repatriation preference',
    hint: 'Some rules depend on whether you plan to repatriate proceeds.',
  },
  existingBanking: {
    label: 'Existing banking (NRE/NRO)',
    hint: 'Account-related rules need to know which account types you already hold.',
  },
  holdingPeriod: {
    label: 'Holding period',
    hint: 'Some rules depend on how long you plan to hold the investment.',
  },
};

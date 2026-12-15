/**
 * Shared option lists for profile-style forms.
 * Keep in sync with the jurisdictions used by the eligibility rules data.
 */

export const COUNTRIES = [
  'United States',
  'United Kingdom',
  'United Arab Emirates',
  'Canada',
  'Australia',
  'Singapore',
  'Other',
] as const;

export const RESIDENCY_STATUSES = ['NRI', 'OCI', 'Other / unsure'] as const;

export const REPATRIATION_OPTIONS = [
  'Prefer full repatriation where legally permitted',
  'Partial repatriation',
  'No immediate repatriation requirement',
  'Unsure',
] as const;

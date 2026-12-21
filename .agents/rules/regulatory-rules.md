---
trigger: model_decision
description: Regulatory content rules — apply whenever editing eligibility rules, rule data, the rules engine, or server-generated regulatory text (tax, calendar, remittance figures).
globs:
  - server/src/data/**
  - server/src/services/eligibilityEngine.ts
  - server/src/services/serverI18n.ts
  - server/src/services/taxEstimator.ts
  - server/src/services/capitalGains.ts
  - server/src/services/remittance.ts
---

# Regulatory rules

Settled rules for regulatory content — step-by-step procedure is in the `add-regulatory-rule` skill.

- **Deterministic engine only:** verdicts come from `eligibilityEngine.ts` over stored rules. No AI-generated determinations, no hardcoded frontend verdicts, no silent precedence — conflicts return `UNRESOLVED` with explainability data (`conflicts`, `missingInputs`, `rulesConsidered`).
- **Only `PUBLISHED` rules are served** normally; drafts appear only in time-machine `asOf` evaluation, badged illustrative. Lifecycle: `DRAFT → PUBLISHED → ARCHIVED`; bump `version` on change, never mutate a published version in place.
- **Never fabricate:** every rule/figure needs a real official source (RBI/SEBI/Income Tax/MoF) with `sourceUrl`, `sourceName`, `effectiveFrom`, `lastVerified`. Unverified rates (tax, capital gains, remittance/FX) carry an illustrative label and a version string, and user-facing copy must say to confirm live quotes/advice with a professional.
- **Bilingual:** server-generated regulatory text (engine summaries, rule explanations, outcome labels, tax/calendar narratives) needs EN + HI in `server/src/services/serverI18n.ts`, selected via `lang`/`Accept-Language`.

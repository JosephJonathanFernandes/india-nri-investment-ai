---
name: add-regulatory-rule
description: Add or edit a versioned NRI eligibility rule correctly — source citation, status lifecycle, illustrative marking, Hindi explanation, engine tests. Load whenever touching eligibility rules, rule data, or regulatory content.
---

# Add / edit a regulatory rule

Rules are **data, not code**: the deterministic engine in `server/src/services/eligibilityEngine.ts` evaluates stored `EligibilityRule` records. Never hardcode a verdict in frontend or AI-assistant code.

## Procedure

1. **Verify the regulation first.** Use only official sources (RBI, SEBI, Income Tax Department, Ministry of Finance, FEMA notifications). Never fabricate laws, URLs, or citations. If a fact cannot be verified, it does not become a rule.
2. **Add the record** in `server/src/data/rulesData.ts` following neighbouring entries:
   - Stable `ruleId` (pattern: `<CATEGORY>-<COUNTRY>-001`, e.g. `MF-US-001`), `category`, `country`, `residencyStatus`, explicit `conditions`/`exceptions`.
   - `outcome` ∈ `POTENTIALLY_ELIGIBLE | POTENTIAL_RESTRICTION | VERIFICATION_REQUIRED | INSUFFICIENT_INFO`.
   - `sourceUrl` + `sourceName`, `effectiveFrom`, `lastVerified`, `version` (bump on any change; never edit a published version in place — publish a new version).
   - `accountType`, `documentation`, `repatriation`, `taxConsiderations` where applicable.
3. **Status lifecycle:** new/changed rules start as `DRAFT` (or `reviewStatus: PENDING`) and are only served to users once `PUBLISHED` via the admin flow (`POST /api/admin/rules/:id/publish`). The engine serves published rules only; drafts appear solely in time-machine `asOf` evaluations, badged illustrative. Mark anything unverified `isIllustrative: true` — never present illustrative rules/figures as current law.
4. **Conflicts:** if the new rule can conflict with an existing one for the same inputs, leave both in place — `eligibilityEngine.ts` returns `UNRESOLVED` with `conflicts`/`missingInputs`/`rulesConsidered` explainability data. Do not add silent precedence/override logic.
5. **Hindi:** server-generated explanations come from `server/src/services/serverI18n.ts` (`hindiRuleExplanation` map covers all seeded rules). Add the Hindi explanation for the new `ruleId` and keep EN/HI outcome labels consistent (`outcomeLabels`).
6. **Seed/refresh:** rule data loads via `server/src/seed.ts` (`npm run prisma:seed` in `server/`). Check whether re-seeding is idempotent for your change before running it against a populated DB.
7. **Tests:** extend `server/src/tests/eligibility.test.ts` (matching, non-matching, conflict → `UNRESOLVED`, draft-not-served, `asOf` behaviour) and add an integration case in `api.integration.test.ts` if the change affects served output (pattern: publishing draft `FD-TAX-001` then asserting it appears in `GET /api/eligibility/changes`).
8. **Verify:** run server typecheck + tests (see `verify-and-release` skill). Confirm the Rule Explorer (`GET /api/rules/explorer`) and eligibility checker surface the rule only after publishing.

---
name: add-feature-end-to-end
description: Add a complete feature to NRI Investment Simplifier end-to-end (backend route/service, dual-store data, OpenAPI, frontend page, i18n, tests). Load when implementing any new user-facing capability or endpoint.
---

# Add a feature end-to-end

Work in `nri-investment-simplifier/` (repo root is the parent `projects/` dir — do not create files there).

## Backend (`server/`)

1. **Service first** if logic is non-trivial: create `server/src/services/<feature>.ts` exporting a pure, testable function (pattern: `services/remittance.ts`, `services/goalPlanner.ts`). Version any illustrative reference data with a `*_VERSION` constant.
2. **Route:** create `server/src/routes/<feature>.ts`:
   - Validate bodies with Zod (`validate` middleware, pattern in `routes/remittance.ts`).
   - Pick auth deliberately: `requireAuth` for user data, `optionalAuth` for public-with-personalization (see `middleware/auth.ts`).
   - Errors via `apiError(res, status, code, message)`; never throw raw.
   - Register specific paths before `/:id` wildcards.
3. **Mount it** in `server/src/index.ts` (import + `app.use('/api/<feature>', ...)`). Keep `import 'express-async-errors'` as the very first import.
4. **Data:** if a new model/field is needed, follow the `database-schema-change` skill — Prisma schema, migration, AND in-memory parity in `server/src/db.ts`. Never touch only one store.
5. **OpenAPI:** add the path(s) to `server/src/openapi.ts` with tags/summary/security, matching neighbouring entries.

## Frontend (`web/`)

6. **Page:** create `web/src/pages/<Feature>.tsx` (default export, pattern: `pages/Remittance.tsx`): `Navbar`, `useLanguage().t(...)` for all strings, `api` from `web/src/lib/api.ts`, shadcn `Card/Button/Input/Select/Badge`, lucide icons, navy/emerald Tailwind classes, error banner for failures.
7. **Wire routing:** import + `<Route path="/<feature>" .../>` in `web/src/App.tsx`.
8. **Wire navigation:** add to `SECONDARY_LINKS` in `web/src/components/layout/Navbar.tsx` (profile dropdown + mobile Tools section inherit it).
9. **i18n:** add every string key to BOTH `en` and `hi` in `web/src/lib/i18n.ts` (`Record<TranslationKey, string>` parity is enforced by `web/src/lib/i18n.test.tsx`). Server-generated text also needs EN/HI in `server/src/services/serverI18n.ts`.

## Tests & verification

10. Server: add unit tests (`server/src/tests/*.test.ts`) and/or integration cases in `server/src/tests/api.integration.test.ts` (auth via seeded demo users; see existing `Remittance, Readiness & Rule Changes` block).
11. Web: add `web/src/pages/<Feature>.test.tsx` mocking `@/lib/api` and `@/context/AuthContext` (pattern: `pages/Remittance.test.tsx`). Note `LanguageContext` has an EN default outside a provider.
12. Run the `verify-and-release` skill checks before committing; update the README feature table + API reference for the new capability.

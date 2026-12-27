# AGENTS.md — NRI Investment Simplifier

Full-stack app helping Non-Resident Indians check Indian-investment eligibility by country, residency status, and repatriation preference. Two independent packages (no root workspace): `server/` (Express 4 + TypeScript/CommonJS, Prisma/PostgreSQL) and `web/` (React 18 + Vite + Tailwind, ESM).

## Commands (run inside the package dir)

| Task | `server/` | `web/` |
|---|---|---|
| Install | `npm ci` | `npm ci` |
| Dev | `npm run dev` (tsx watch, port 4000) | `npm run dev` (Vite, port 5173) |
| Typecheck | `node ./node_modules/typescript/bin/tsc --noEmit` | `node ./node_modules/typescript/bin/tsc --noEmit` |
| Test | `$env:NODE_ENV='test'; .\node_modules\.bin\vitest run` | `npm test` |
| Lint | `npm run lint` | `npm run lint` |
| Build | `npm run build` (`tsc`) | `npm run build` (`tsc && vite build`) |
| Prisma | `npm run prisma:generate`, `npm run prisma:seed` | — |

Windows/PowerShell notes: `npx tsc` once silently masked a failure via the shim — use the `node ./node_modules/typescript/bin/tsc --noEmit` form above for typechecks in both packages. The `test` script uses POSIX `NODE_ENV=test npx vitest run` (works in CI/Ubuntu); on PowerShell use the `$env:` form above. Full stack: `docker compose -f docker-compose.yml up -d --build` (explicit `-f` to exclude `docker-compose.override.yml`).

## Architecture map

- `server/src/index.ts` — app entry, route mounting (must keep `import 'express-async-errors'` FIRST: patches Express 4 so async rejections reach the JSON error handler instead of crashing).
- `server/src/routes/*.ts` — one router per domain (~22), mounted under `/api/<domain>`; `server/src/services/*.ts` — business logic; `server/src/data/rulesData.ts` — 59 seeded regulatory rules; `server/src/openapi.ts` — OpenAPI spec (update with every endpoint).
- `server/src/db.ts` — data layer with **dual-store parity**: Prisma/PostgreSQL when `DATABASE_URL` is set and reachable, otherwise a fully functional in-memory store (demo/tests). Every new model/field must be implemented in BOTH stores.
- `server/src/services/eligibilityEngine.ts` — deterministic rules engine (separate from AI text and tax math). `server/src/services/serverI18n.ts` — Hindi for server-generated content (`lang` param/`Accept-Language`).
- `web/src/pages/*.tsx` — one page per route (default exports); `web/src/App.tsx` — routes; `web/src/components/layout/Navbar.tsx` — primary + secondary (Tools dropdown) links; `web/src/lib/i18n.ts` — EN/HI dictionaries; `web/src/lib/api.ts` — API client. UI is shadcn/ui + lucide-react + Recharts, navy/white/emerald palette.
- `server/prisma/schema.prisma` + `server/prisma/migrations/` — schema and migrations (`migration_lock.toml` required).

## Critical invariants — never violate

1. **Deterministic verdicts only.** Eligibility outcomes come from `eligibilityEngine.ts` evaluating stored rules — never from AI guesswork or hardcoded frontend logic. Conflicting rule outcomes → `UNRESOLVED` (manual review), never silently pick a winner.
2. **Only `PUBLISHED` rules are served** normally. Drafts join only via explicit time-machine `asOf` evaluation and are marked illustrative. Rule status flow: `DRAFT → PUBLISHED → ARCHIVED`, versioned.
3. **Never fabricate regulatory facts.** Every rule needs a real source (RBI/SEBI/Income Tax/MoF), `sourceUrl`, `effectiveFrom`/`lastVerified`; unverified or illustrative figures (tax rates, FX/remittance rates) must be labeled illustrative with a version string. (See skill `add-regulatory-rule`.)
4. **Auth is cookie-based:** JWT access/refresh in httpOnly cookies, server-side sessions bound via `sid`, revocable; CSRF + rate limiting on. Never store tokens in localStorage; never weaken lockout/MFA (TOTP + passkeys) flows.
5. **i18n parity is test-enforced:** any new UI string needs keys in BOTH `en` and `hi` in `web/src/lib/i18n.ts` (Hindi opt-in, EN default); server-generated text needs EN/HI in `serverI18n.ts`. `web/src/lib/i18n.test.tsx` fails on key mismatch.
6. **Route ordering:** register specific routes before `/:id` wildcards (e.g. `/documents/readiness` before `/documents/:id`, `/eligibility/changes` distinct from `/passport/:token`).
7. Every new endpoint: Zod/body validation, `requireAuth`/`optionalAuth` as appropriate, consistent JSON errors (`apiError`), OpenAPI entry in `server/src/openapi.ts`, tests (server `src/tests/*.test.ts`; web `src/pages/*.test.tsx` alongside the page).

## Environment / gotchas

- Copy root `.env.example` to `server/.env` (Prisma CLI/local dev; Compose injects its own env); never commit secrets. Demo seeds: admin `admin@nrisimplifier.local` / `AdminChangeMe123!`, advisor `advisor@nrisimplifier.local` / `AdvisorChangeMe123!` (Compose admin default differs).
- In-memory fallback means tests/demo run without Postgres; CI proves the Prisma path with a Postgres 15 service.
- Passkeys need a real authenticator over HTTPS/localhost (tests cover options/rejection only); email is SMTP → webhook relay → log-only and `sendEmail` never throws into request paths.
- CI: `.github/workflows/ci.yml` and `ci-cd.yml` both run on push/PR to `main` with overlapping jobs; `ci-cd.yml` is the superset (adds Docker builds + a placeholder deploy job). Both run server tests with a Postgres 15 service and full web tests.

## Workflows

Skills (`.agents/skills/`, load when relevant): `add-feature-end-to-end`, `add-regulatory-rule`, `database-schema-change`, `verify-and-release`. Reviewers: `.opencode/agents/reviewer.md` (OpenCode), `.agents/agents/reviewer/agent.md` (Antigravity). Commands (`.opencode/commands/`): `/test-changed`, `/review-staged`, `/pr-summary`.

Before finishing any change: typecheck + targeted tests in the touched package; before committing run the `verify-and-release` skill. Conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `security:`), push to `main`.

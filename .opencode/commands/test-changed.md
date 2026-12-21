---
description: Run typecheck and tests for the areas changed in the working tree
agent: reviewer
subtask: true
---

Run targeted verification for the current changes (PowerShell; repo packages are `server/` and `web/` — there is no root package.json).

Changed files:

!`git status --short`

Steps:

1. For each changed area under `server/`: typecheck with `node ./node_modules/typescript/bin/tsc --noEmit` (from `server/`), then run the affected test files, e.g. `$env:NODE_ENV='test'; .\node_modules\.bin\vitest run src/tests/<relevant>.test.ts`. If `server/src/db.ts`, `schema.prisma`, the eligibility engine, or shared middleware changed, run the full server suite instead.
2. For each changed area under `web/`: run the affected page/component tests, e.g. `.\node_modules\.bin\vitest run src/pages/<Page>.test.tsx` (from `web/`). If `web/src/lib/i18n.ts` changed, always include `src/lib/i18n.test.tsx` (EN/HI parity).
3. Report pass/fail per command with the failing test names and first error lines. Do not fix anything unless $ARGUMENTS asks you to — this command only runs and reports.

Extra instructions: $ARGUMENTS

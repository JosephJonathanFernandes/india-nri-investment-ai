---
description: Read-only review of the staged diff against repo invariants
agent: reviewer
subtask: true
---

Review the staged changes read-only. Do not edit files.

Staged diff:

!`git diff --staged`

Follow the reviewer checklist: deterministic-verdicts invariant (`UNRESOLVED` on conflicts, only `PUBLISHED` rules served, illustrative labeling, no fabricated citations), Prisma/in-memory parity in `server/src/db.ts` for any schema change, auth security (httpOnly cookies, sessions, CSRF, MFA/passkeys), Zod validation + route ordering + OpenAPI updates, EN/HI i18n parity, and test coverage for new behaviour.

Output findings by severity (blocking / should-fix / nit) with `path:line` and a suggested fix, ending with a one-line verdict (approve / approve with fixes / request changes).

Focus ($ARGUMENTS if given): $ARGUMENTS

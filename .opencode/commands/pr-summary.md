---
description: Draft a PR title and summary from the branch diff vs main
---

Draft a pull request title and summary for this branch. Do not commit or push.

Branch commits vs main:

!`git log --oneline main..HEAD`

Diff stat:

!`git diff --stat main...HEAD`

Write, in your reply only:

1. **Title** — conventional-commit style (`feat:` / `fix:` / `docs:` / `test:` / `refactor:` / `chore:` / `security:`), imperative, ≤ 72 chars.
2. **Summary** — 3–6 bullets on what changed and why, grouped by area (`server/`, `web/`, docs/infra) when the diff spans both.
3. **Verification** — which commands were actually run and their results (typecheck, server/web tests, build). If a check was not run, list it as not run instead of claiming it passed.
4. **Risk notes** — anything a reviewer should look at first: schema/migration changes, auth changes, regulatory-rule changes (source + status), illustrative figures.

Apply any extra instruction here: $ARGUMENTS

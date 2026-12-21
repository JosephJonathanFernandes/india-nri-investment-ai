---
name: verify-and-release
description: Run the full verification sequence (typecheck, tests, builds) for server and web, then commit and push with conventional commits. Load before every commit/push and after any multi-file change.
---

# Verify and release

Repo root for git: `nri-investment-simplifier/` (branch `main`). There is no root `package.json` — run package commands inside `server/` and `web/`.

## Verification sequence (PowerShell on this machine)

1. **Server typecheck** (avoid the `npx` shim, which once masked failures):
   ```powershell
   cd server
   node ./node_modules/typescript/bin/tsc --noEmit
   ```
2. **Server tests:** `$env:NODE_ENV='test'; .\node_modules\.bin\vitest run`
   - Targeted during development: `.\node_modules\.bin\vitest run src/tests/<file>.test.ts`
   - Trust exit code 0, not a test count (counts go stale).
3. **Web tests:** `cd web; .\node_modules\.bin\vitest run`
4. **Web build/typecheck:** `cd web; npm run build` (`tsc && vite build`). Note `vite build` alone does **not** typecheck.
5. **Lint** touched packages if you changed style-sensitive code: `npm run lint` in `server/` and/or `web/`.
6. **Docs sync:** README feature table + API reference and `server/src/openapi.ts` must mention new endpoints/features before committing.

If anything fails, fix and re-run only the failing step, then re-run the full sequence once green.

## Commit and push

```powershell
git status --short          # expect only intended files; node_modules/dist/server.log untracked-ignored
git add -A
git commit -m "feat: <imperative summary>"   # prefixes: feat fix docs test refactor chore security
git push
```

- One logical change per commit; keep messages imperative and specific (pattern: `feat: remittance comparer, rules-changed digest, document readiness score`).
- Confirm push output shows `main -> main` and a clean `git status --short` afterwards.
- Docker smoke test when deployment paths changed: `docker compose -f docker-compose.yml up -d --build` (exclude the dev override), check web on :5173 proxies `/api` to server :4000.

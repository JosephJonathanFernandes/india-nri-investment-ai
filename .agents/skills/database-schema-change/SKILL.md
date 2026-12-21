---
name: database-schema-change
description: Change the Prisma schema safely — migration, dual-store (Prisma + in-memory) parity in db.ts, seed updates, and verification. Load when adding/changing any database model or field.
---

# Database schema change

The data layer (`server/src/db.ts`) has two stores that must stay in parity: Prisma/PostgreSQL (production/CI) and a fully functional in-memory store (demo/tests/local dev without `DATABASE_URL`). Changing only one has broken this repo before — always do both.

## Procedure

1. **Edit the schema:** `server/prisma/schema.prisma`. Keep model/relation names consistent; check for duplicate models/relations before adding (a past bug: duplicate model + relations). Mind Prisma defaults — scalar list/array fields cannot take certain literal defaults.
2. **Create the migration:** `npx prisma migrate dev --name <snake_case_description>` from `server/` (needs a reachable `DATABASE_URL`; copy `.env.example` to `server/.env` first). This creates `server/prisma/migrations/<timestamp>_<name>/migration.sql`.
3. **Keep `server/prisma/migrations/migration_lock.toml` present** — `migrate deploy` fails without it.
4. **Implement the in-memory twin in `server/src/db.ts`:** every new model needs its `Store*` type, in-memory collection, and full CRUD/list-by-owner methods mirroring the Prisma implementations exported through `db`. Follow an existing model (e.g. `Document`, `Goal`) method-for-method; check `select` shapes so no Prisma query selects nonexistent fields.
5. **Update seeds** if the model needs demo data (`server/src/seed.ts`, `npm run prisma:seed`); seeds must work against both stores.
6. **Regenerate the client:** `npm run prisma:generate`.
7. **Verify both paths:**
   - In-memory (default, no `DATABASE_URL`): `$env:NODE_ENV='test'; .\node_modules\.bin\vitest run` from `server/` (PowerShell form) — integration tests exercise the in-memory store.
   - Prisma: run `docker compose -f docker-compose.yml up -d --build` (or CI's Postgres 15 service) so `migrate deploy` + seed + boot prove the schema; exclude `docker-compose.override.yml` via the explicit `-f` flag.
8. **Typecheck:** `node ./node_modules/typescript/bin/tsc --noEmit` from `server/`.

## Gotchas

- Migration folder names are timestamp-prefixed and committed as-is; never rename/shuffle existing migrations.
- `reviewStatus`-style enum/string fields: guard against `undefined` writes crashing valid flows.
- The server `Dockerfile` runs `prisma generate` at build and `migrate deploy` at boot — a schema that only works with `migrate dev` will fail in Compose.

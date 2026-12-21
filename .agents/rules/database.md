---
trigger: glob
globs:
  - server/prisma/**
  - server/src/db.ts
  - server/src/seed.ts
description: Database schema and dual-store parity rules for Prisma + in-memory data layer changes.
---

# Database rules

Settled rules for schema work — full procedure is in the `database-schema-change` skill.

- **Dual-store parity is mandatory:** every model/field change lands in `server/prisma/schema.prisma`, a new migration under `server/prisma/migrations/<timestamp>_<name>/`, AND the in-memory twin in `server/src/db.ts` (Store type + collection + methods mirroring Prisma). A change implemented in only one store is a bug.
- `server/prisma/migrations/migration_lock.toml` must exist or `migrate deploy` fails; never rename existing migrations.
- Regenerate with `npm run prisma:generate` (from `server/`) after schema edits; seeds in `server/src/seed.ts` must work on both stores via `npm run prisma:seed`.
- Verify the Prisma path in Docker (`docker compose -f docker-compose.yml up -d --build`), not only the in-memory path used by tests. Known Prisma pitfalls (duplicate models/relations, invalid scalar-list defaults, bad `select` shapes, `undefined` status writes) are listed in the `database-schema-change` skill — follow it instead of re-deriving them here.

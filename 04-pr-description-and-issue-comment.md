## Comment for issue #97 
Observed on `main` at <commit sha>:
- `apps/web/drizzle/` has three `0000_*` files (two byte-identical) and no `meta/_journal.json`.
- Schema declares 39 tables; migrations create 36 after 0001. `permission_audits`, `tenant_members`, `parts` are in no migration; `parts.ts` is not exported by `schema/index.ts`.
- 52 child->parent FKs are single-column against tenant-owned parents; `users.tenant_id` has no FK.
- 0001 adds NOT NULL columns without defaults and drops 5 tables.
Full report: `BD-005-audit/docs/01-schema-audit-report.md`. I am working on branch `feature/BD-005-schema-migration-audit`. Findings F1-F12 need lead decisions (listed at the end of the report).

## PR title
`BD-005: Drizzle schema and migration audit (review, tests, remediation plan)`

## PR body (fits .github/PULL_REQUEST_TEMPLATE.md)
**Summary** - Audit of Drizzle schema, migration integrity, keys, indexes and cross-tenant constraints. Adds a reproducible static audit, a disposable-PostgreSQL rehearsal, tests that document known defects, a risk table and a remediation plan. **No file in `apps/web/drizzle/` is changed.**

**Type of work** - [x] Documentation [x] Database [x] Security review



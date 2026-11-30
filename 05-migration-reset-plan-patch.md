# Proposed replacement for docs/active/migration-reset-plan.md

# Migration reset plan

## Goal
Provide a safe way to rebuild a **local, disposable** database after schema churn. Shared environments (dev, staging, production) are never reset.

## Rules
1. A reset applies only to a database you created yourself for testing (e.g. a local Docker container). If more than one person or service uses the database, do not reset it; ask the technical lead.
2. Before any migration work on a shared database, take a `pg_dump` backup and rehearse the change on a restored copy.
3. Check `DATABASE_URL` points at `localhost` or the Docker container before running `db:migrate` or `db:seed`.

## Local rebuild sequence
1. Start a throwaway PostgreSQL (`docker run --rm -e POSTGRES_PASSWORD=dev -p 55432:5432 postgres:16`).
2. Point `DATABASE_URL` in `.env.local` at it.
3. Run `pnpm --filter @blaze-diagnostics/web db:migrate`, then `db:seed`.
4. Run the tenant-isolation tests and a customer/vehicle smoke test.

## Changing the schema
- Edit `apps/web/src/db/schema/*`, run `db:generate`, review the SQL, commit the SQL **and** `drizzle/meta/`.
- Never rename, renumber or hand-edit an applied migration; add a new one.
- Data-losing statements (`DROP TABLE`, `DROP COLUMN`, `SET NOT NULL` without backfill) need lead approval and an upgrade rehearsal.

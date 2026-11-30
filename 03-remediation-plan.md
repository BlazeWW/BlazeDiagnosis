# BD-005 migration remediation plan (for lead review)

**Hard rules:** never reset or drop a shared database. Every step is rehearsed on a disposable PostgreSQL first. This plan changes nothing in `apps/web/drizzle/` until the technical lead approves it. Nothing below has been executed by the author yet.

## Phase 0 - freeze (day 0)
- Announce a short migration freeze: no new `drizzle/*.sql` files merge while the baseline is repaired.
- Take a logical backup (`pg_dump`) of any shared environment before touching it; store it outside the repo.

## Phase 1 - repair the migration history
1. Lead confirms the canonical 0000 (default: `0000_omniscient_azazel.sql`).
2. Remove `0000_square_pestilence.sql` (identical) and `0000_unique_micromax.sql` (stale) in a PR.
3. Regenerate `drizzle/meta/` (`_journal.json` + snapshots). Preferred method for an already-applied database: baseline the journal at the current state instead of re-running DDL (check applied state first: `select * from drizzle.__drizzle_migrations`). If an environment never recorded migrations, insert the baseline hashes by hand on a **copy** first.
4. Export `parts.ts` from `schema/index.ts` (resolve the `partsRequests`/`partsRequestItems` re-export clash: keep the definitions in `suppliers.ts`, delete the re-export line from `parts.ts`).
5. Run `pnpm --filter @blaze-diagnostics/web db:generate`. Expected diff = creating `parts`, `tenant_members`, `permission_audits` and the user-table changes of 0001. Review the SQL by hand.
6. Add CI checks from `tests/schemaIntegrity.test.ts` (unique prefixes, journal present, schema == migrations).

## Phase 2 - make 0001 safe
- Replace the repo's 0001 with the backfilling version (`sql/20_safe_0001_PROPOSED.sql`) **only for databases that have not yet applied 0001**. Environments that already applied it keep history unchanged; they get a forward fix (Phase 3).
- Defer irreversible drops (`password_hash`, `phone`, `UNIQUE(email)`) to a later migration after lead sign-off.

## Phase 3 - tenant integrity migration (0003)
1. Run `sql/45_preflight_violations.sql` on a restore copy; fix any rows returned.
2. Apply `sql/50_tenant_integrity_0003_PROPOSED.sql` (representative subset) then extend to all 52 edges in `evidence/audit-output.md` §4, in batches by domain (jobs, invoices, quotes, parts, comms). Use `NOT VALID` then `VALIDATE`.
3. Express the same constraints in the Drizzle schema (`unique().on(t.tenantId, t.id)`, `foreignKey({ columns, foreignColumns })`) so `db:generate` stays clean.
4. Add per-tenant unique business keys and FK indexes (same file, steps 4-5). Confirm with `EXPLAIN` on the rehearsal DB for the job-card list and invoice-by-job queries.

## Phase 4 - retention and seed
- Lead decides retention; then switch financial/audit tenant FKs to `ON DELETE RESTRICT` and add `deleted_at`/archive flags where required.
- Rewrite `seed.ts` to create its own tenant, customer, vehicle and job card (stable UUIDs) before child rows; make it refuse to run unless `DATABASE_URL` points at localhost.

## Rollback
- Every step is a forward migration inside a transaction; rollback = restore the pre-step `pg_dump` into a fresh database and repoint. `legacy_archive` keeps old identity tables until the lead approves purging.

## Exit criteria (maps to the BD-005 checklist)
- [ ] Clean database migrates with `pnpm db:migrate` using the repaired journal.
- [ ] Upgrade fixture survives (`sql/30_post_upgrade_assertions.sql` all true).
- [ ] Probes P1-P6, P8 REJECTED after 0003; P9 control rejected.
- [ ] lint / typecheck / test / build outcomes recorded in `evidence/verification-log.md`.
- [ ] Lead review recorded on the PR (no self-approval).

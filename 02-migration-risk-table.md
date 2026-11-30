# BD-005 migration risk table

Likelihood and impact are 1-3 (3 = worst). Score = L x I.

| ID | Risk | Trigger | L | I | Score | Mitigation | Owner |
|---|---|---|---|---|---|---|---|
| R1 | `db:migrate` applies nothing or errors (no journal) | any fresh environment / CI | 3 | 3 | 9 | Rebuild journal from canonical 0000 (plan step 2) | DB lead |
| R2 | Wrong 0000 variant applied | contributor picks `unique_micromax` | 2 | 3 | 6 | Delete non-canonical files; CI check for unique prefixes (test F1) | DB lead |
| R3 | App writes to a missing table (`permission_audits`) | fresh DB | 3 | 2 | 6 | Add migration generated from schema; export `parts.ts` | Intern + lead |
| R4 | 0001 aborts mid-way on a populated DB | any DB with `users` rows | 3 | 3 | 9 | Use backfilling variant (`sql/20_safe_0001_PROPOSED.sql`); rehearse on a restore copy | DB lead |
| R5 | 0001 silently destroys identity/credential data | upgrade of a DB with memberships/roles | 2 | 3 | 6 | Move to `legacy_archive` schema instead of `DROP`; defer column drops until sign-off | DB lead |
| R6 | Cross-tenant reference accepted | any buggy query/route | 2 | 3 | 6 | Composite `(tenant_id, id)` FKs, NOT VALID then VALIDATE (`sql/50_...`) | DB lead |
| R7 | VALIDATE fails on legacy bad rows | production data | 2 | 2 | 4 | Run `sql/45_preflight_violations.sql` first; fix data in its own reviewed change | DB lead |
| R8 | Duplicate job/invoice numbers | concurrent creates | 2 | 2 | 4 | Per-tenant unique indexes; app retries on 23505 | Intern |
| R9 | Slow joins and cascade checks | data growth | 2 | 2 | 4 | Add FK indexes (`sql/50` step 5); confirm with `EXPLAIN` on rehearsal DB | Intern |
| R10 | Tenant delete wipes financial history | admin/tenant offboarding | 1 | 3 | 3 | RESTRICT on financial tables; retention decision | Lead |
| R11 | Someone resets a shared DB following the old reset plan | schema churn | 2 | 3 | 6 | Replace `migration-reset-plan.md` text (`docs/05`) | Intern |
| R12 | Seed script fails or seeds partial data | `pnpm db:seed` | 3 | 1 | 3 | Rewrite seed to create tenant -> customer -> vehicle -> job in order | Intern |

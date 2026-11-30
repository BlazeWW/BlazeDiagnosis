# BD-005 Drizzle schema and migration audit report

**Issue:** #97 (BD-005) | **Scope:** `apps/web/src/db/schema/*.ts`, `apps/web/drizzle/*.sql`, `apps/web/drizzle.config.ts`, `apps/web/src/db/seed.ts`
**Method:** static review plus `scripts/audit_schema.py` (replays the SQL, parses the TS schema). Raw output: `evidence/audit-output.md`.
**Runtime status:** items marked *[runtime check]* must be confirmed with `scripts/rehearse.sh` on a disposable PostgreSQL. Nothing here was run against a database.

## Summary

| # | Severity | Finding | Evidence |
|---|---|---|---|
| F1 | Critical | No `drizzle/meta/_journal.json` or snapshots. `drizzle-kit migrate` has no migration list; `db:generate` cannot diff. | audit §1 |
| F2 | Critical | Three files share prefix `0000_`. Two are byte-identical (`omniscient_azazel`, `square_pestilence`); `unique_micromax` lacks `is_archived` on `customers` and `vehicles`, so `0002` (index on `vehicles.is_archived`) fails on it. | audit §1, §2 |
| F3 | High | `permission_audits`, `tenant_members`, `parts` exist in TS but in no migration. `lib/auth/audit.ts` inserts into `permission_audits`, so a freshly migrated DB lacks a table the app writes to. `parts.ts` is also not exported by `schema/index.ts`, so `drizzle-kit generate` cannot see it. | audit §3 |
| F4 | High | `0001` is not upgrade-safe: `ADD COLUMN tenant_id/role NOT NULL` with no default (fails on any non-empty `users`), `SET NOT NULL` on `name` (fails on NULL names), drops 5 identity tables and 5 user columns incl. `password_hash`, drops `UNIQUE(email)`. | audit §8 *[runtime check]* |
| F5 | High | 52 child->parent FKs reference a tenant-owned parent by `id` only; the database accepts a tenant-B row pointing at a tenant-A parent. `users.tenant_id` has no FK at all; 12 columns reference `users`. | audit §4 *[runtime check]* |
| F6 | Medium | No per-tenant unique business keys: `job_cards.job_number`, `invoices.invoice_number`, `quotes.quote_number`, `vehicles.vin`, `tenant_suppliers(tenant_id, supplier_id)`, `vehicle_customers`. After `0001`, `users.email` is not unique either. | audit §5 |
| F7 | Medium | 48 FK columns have no supporting index (e.g. `invoices.job_card_id`, `payments.invoice_id`, `job_cards.customer_id`). `parts_sku_idx` is not tenant-scoped. | audit §6 |
| F8 | Medium | Retention: 36 tenant FKs are `ON DELETE CASCADE` (invoices, payments, quotes, audit logs vanish with a tenant). `audit_logs.tenant_id` is nullable and cascades. `is_archived` exists only on customers/vehicles. No `deleted_at`. | audit §7 |
| F9 | Medium | `seed.ts` inserts `parts_requests` for fixed tenant `0000...0001` and job card `1111...` that it never creates; with the FKs in place this should violate `tenant_id`/`job_card_id`. *[runtime check]* | `src/db/seed.ts` |
| F10 | Medium | `tenant_members.user_id` is `text` with no FK, while `users.id` is `uuid`; `parts_deliveries.proof_file_id` is a bare `uuid` with no FK to `files`. Membership at runtime comes from JWT claims (`session.ts`), so `tenant_members` is currently unused. | schema review |
| F11 | Low | `docs/active/migration-reset-plan.md` recommends dropping the dev database without a "never a shared DB" guard (conflicts with the BD-005 rule). Patch in `docs/05`. | doc review |
| F12 | Observation | No Row Level Security anywhere (`0001` even runs `DISABLE ROW LEVEL SECURITY`). Isolation relies entirely on app-level `tenant_id` filters plus the FKs above. Decision for the lead. | `0001` |

## What is already good

- Every tenant-owned table except `users` has `tenant_id uuid NOT NULL` with an FK to `tenants` (37 of 39 tables carry the column).
- Unique keys that exist are correct: `tenants.slug`, `tenant_domains.domain`, `(tenant_id, setting_key)`, `(tenant_id, flag_key)`, `tenant_members(tenant_id, user_id)`.
- Money columns use `numeric(12,2)`; timestamps are `timestamptz`; visibility defaults to `internal` (matches AGENTS.md).
- `0002` uses `IF NOT EXISTS`, so it is re-runnable.

## Recommended decisions for the technical lead

1. Which `0000_` is canonical (recommendation: `0000_omniscient_azazel.sql`; delete the identical duplicate and the micromax variant, then regenerate the journal).
2. Is `UNIQUE(email)` global or per tenant? (Needed to finish F6.)
3. Retention policy for invoices/payments/audit logs (RESTRICT vs cascade; South African tax-record periods to be confirmed by the lead/legal, not asserted here).
4. Whether to adopt Postgres RLS as a second line of defence (F12).
5. Whether the credential/PII columns dropped by `0001` (`password_hash`, `phone`) are intentionally discarded.

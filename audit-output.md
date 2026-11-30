## 1. Migration inventory

| File | Bytes | SHA-256 (8) | Statements |
|---|---|---|---|
| 0000_omniscient_azazel.sql | 45447 | b88d18c6 | 177 |
| 0000_square_pestilence.sql | 45447 | b88d18c6 | 177 |
| 0000_unique_micromax.sql | 45353 | a54fb73b | 177 |
| 0001_graceful_tag.sql | 1315 | 78945fcc | 19 |
| 0002_smooth_ravenous.sql | 214 | 012a2815 | 2 |

- **DUPLICATE PREFIX 0000**: 0000_omniscient_azazel.sql, 0000_square_pestilence.sql, 0000_unique_micromax.sql
- **BYTE-IDENTICAL FILES**: 0000_omniscient_azazel.sql, 0000_square_pestilence.sql
- `meta/_journal.json` present: **False**
- `meta/` snapshot folder present: **False**

## 2. Replay per 0000 baseline variant (0000 + 0001 + 0002)

- `0000_omniscient_azazel.sql`: 36 tables after replay; index references a missing column: none
- `0000_square_pestilence.sql`: 36 tables after replay; index references a missing column: none
- `0000_unique_micromax.sql`: 36 tables after replay; index references a missing column: vehicles_tenant_id_idx -> vehicles.is_archived

## 3. Drift: TypeScript schema vs replayed migrations

TS schema tables: **39**; tables after replaying migrations: **36**.

**In TS schema but in NO migration** (a fresh `db:migrate` never creates them):

- `parts` (parts.ts)
- `permission_audits` (tenants.ts)
- `tenant_members` (tenants.ts)

**Created by migrations but absent from TS schema** (orphans):


**Column drift on tables in both:**


**Schema modules NOT re-exported by `schema/index.ts`** (invisible to `drizzle-kit generate`):

- `parts.ts`

## 4. Tenant and key audit (TS schema = intended contract)

- Tables with `tenant_id`: **37** of 39; without: `suppliers`, `tenants`

**`tenant_id` column with no FK to `tenants`:**

- `users`

**Child FK referencing a tenant-owned parent by `id` only** (DB cannot reject tenant A row pointing at tenant B parent):

| Child table | FK column | Parent table |
|---|---|---|
| audit_logs | actor_user_id | users |
| chat_threads | job_card_id | job_cards |
| chat_threads | parts_request_id | parts_requests |
| chat_threads | customer_id | customers |
| chat_messages | thread_id | chat_threads |
| chat_messages | sender_user_id | users |
| notifications | recipient_user_id | users |
| customers | user_id | users |
| files | owner_user_id | users |
| invoices | job_card_id | job_cards |
| invoices | customer_id | customers |
| invoice_line_items | invoice_id | invoices |
| invoice_line_items | quote_line_item_id | quote_line_items |
| payments | invoice_id | invoices |
| service_requests | customer_id | customers |
| service_requests | vehicle_id | vehicles |
| intake_inspections | service_request_id | service_requests |
| intake_inspections | vehicle_id | vehicles |
| intake_inspections | performed_by_user_id | users |
| job_cards | service_request_id | service_requests |
| job_cards | customer_id | customers |
| job_cards | vehicle_id | vehicles |
| job_cards | assigned_mechanic_id | users |
| job_cards | assigned_floor_manager_id | users |
| job_status_events | job_card_id | job_cards |
| job_status_events | created_by_user_id | users |
| job_notes | job_card_id | job_cards |
| job_notes | author_user_id | users |
| quotes | job_card_id | job_cards |
| quotes | customer_id | customers |
| quote_dependency_groups | quote_id | quotes |
| quote_line_items | quote_id | quotes |
| quote_line_items | job_card_id | job_cards |
| quote_line_items | dependency_group_id | quote_dependency_groups |
| quote_line_items | labor_rule_id | labor_rules |
| quote_approval_events | quote_id | quotes |
| quote_approval_events | quote_line_item_id | quote_line_items |
| quote_approval_events | customer_id | customers |
| parts_requests | job_card_id | job_cards |
| parts_requests | requested_by_user_id | users |
| parts_request_items | parts_request_id | parts_requests |
| supplier_responses | parts_request_id | parts_requests |
| supplier_response_items | supplier_response_id | supplier_responses |
| supplier_response_items | parts_request_item_id | parts_request_items |
| parts_orders | supplier_response_id | supplier_responses |
| parts_orders | job_card_id | job_cards |
| parts_deliveries | parts_order_id | parts_orders |
| vehicles | primary_customer_id | customers |
| vehicle_customers | vehicle_id | vehicles |
| vehicle_customers | customer_id | customers |
| vehicle_odometer_readings | vehicle_id | vehicles |
| vehicle_odometer_readings | created_by_user_id | users |

Total unprotected cross-tenant edges: **52**

**FKs to `users`** (users.tenant_id has no FK, so a user from tenant B can be referenced from tenant A):

- `audit_logs.actor_user_id`
- `chat_messages.sender_user_id`
- `notifications.recipient_user_id`
- `customers.user_id`
- `files.owner_user_id`
- `intake_inspections.performed_by_user_id`
- `job_cards.assigned_mechanic_id`
- `job_cards.assigned_floor_manager_id`
- `job_status_events.created_by_user_id`
- `job_notes.author_user_id`
- `parts_requests.requested_by_user_id`
- `vehicle_odometer_readings.created_by_user_id`

## 5. Business-key uniqueness

| Table | Expected unique key | UNIQUE index in TS schema? | Columns exist? |
|---|---|---|---|
| users | email | **NO** | yes |
| job_cards | tenant_id, job_number | **NO** | yes |
| invoices | tenant_id, invoice_number | **NO** | yes |
| quotes | tenant_id, quote_number | **NO** | yes |
| parts | tenant_id, part_number | **NO** | yes |
| vehicles | tenant_id, vin | **NO** | yes |
| tenant_suppliers | tenant_id, supplier_id | **NO** | yes |
| vehicle_customers | vehicle_id, customer_id | **NO** | yes |
| tenant_members | tenant_id, user_id | YES | yes |

## 6. FK columns with no supporting index

Covered = an index whose first column is the FK, or whose first two columns are (tenant_id, FK).

| Table | FK column | Parent |
|---|---|---|
| audit_logs | actor_user_id | users |
| chat_threads | parts_request_id | parts_requests |
| chat_threads | customer_id | customers |
| chat_threads | supplier_id | suppliers |
| chat_messages | thread_id | chat_threads |
| chat_messages | sender_user_id | users |
| customers | user_id | users |
| files | owner_user_id | users |
| invoices | job_card_id | job_cards |
| invoice_line_items | invoice_id | invoices |
| invoice_line_items | quote_line_item_id | quote_line_items |
| payments | invoice_id | invoices |
| service_requests | customer_id | customers |
| service_requests | vehicle_id | vehicles |
| intake_inspections | service_request_id | service_requests |
| intake_inspections | vehicle_id | vehicles |
| intake_inspections | performed_by_user_id | users |
| job_cards | service_request_id | service_requests |
| job_cards | customer_id | customers |
| job_cards | vehicle_id | vehicles |
| job_cards | assigned_mechanic_id | users |
| job_cards | assigned_floor_manager_id | users |
| job_status_events | job_card_id | job_cards |
| job_status_events | created_by_user_id | users |
| job_notes | job_card_id | job_cards |
| job_notes | author_user_id | users |
| quotes | customer_id | customers |
| quote_dependency_groups | quote_id | quotes |
| quote_line_items | job_card_id | job_cards |
| quote_line_items | dependency_group_id | quote_dependency_groups |
| quote_line_items | labor_rule_id | labor_rules |
| quote_approval_events | quote_id | quotes |
| quote_approval_events | quote_line_item_id | quote_line_items |
| quote_approval_events | customer_id | customers |
| tenant_suppliers | supplier_id | suppliers |
| parts_requests | requested_by_user_id | users |
| parts_request_items | parts_request_id | parts_requests |
| supplier_responses | parts_request_id | parts_requests |
| supplier_responses | supplier_id | suppliers |
| supplier_response_items | supplier_response_id | supplier_responses |
| supplier_response_items | parts_request_item_id | parts_request_items |
| parts_orders | supplier_response_id | supplier_responses |
| parts_orders | supplier_id | suppliers |
| parts_orders | job_card_id | job_cards |
| parts_deliveries | parts_order_id | parts_orders |
| vehicle_customers | customer_id | customers |
| vehicle_odometer_readings | vehicle_id | vehicles |
| vehicle_odometer_readings | created_by_user_id | users |

Total unindexed FK columns: **48**

## 7. Delete behaviour and retention

- Tenant FKs with `ON DELETE CASCADE`: **36** (one tenant delete wipes invoices, payments, audit logs, quotes).
- `audit_logs.tenant_id` is nullable and cascades.
- Tables with `is_archived`: `customers`, `vehicles`. No `deleted_at` column anywhere.

## 8. Upgrade-safety flags in 0001 / 0002

- 0001: `ADD COLUMN "tenant_id" uuid NOT NULL` - NOT NULL, no DEFAULT: fails on a non-empty users table
- 0001: `ADD COLUMN "role" text NOT NULL` - NOT NULL, no DEFAULT: fails on a non-empty users table
- 0001: `ALTER COLUMN "name" SET NOT NULL` - fails if any users.name IS NULL (0000 allowed NULL)
- 0001: `DROP TABLE "tenant_memberships"` - destroys membership data
- 0001: `DROP TABLE "roles"` - destroys role data
- 0001: `DROP TABLE "permissions"` - destroys permission data
- 0001: `DROP TABLE "role_permissions"` - destroys mapping data
- 0001: `DROP TABLE "invitations"` - destroys pending invitations
- 0001: `DROP COLUMN "password_hash"` - drops credential column (irreversible)
- 0001: `DROP COLUMN "phone"` - drops personal data
- 0001: `DROP INDEX "users_email_idx"` - removes UNIQUE(email): duplicate emails now allowed
- 0002: `CREATE INDEX IF NOT EXISTS` is idempotent, but it references `vehicles.is_archived`, which exists only in the two byte-identical 0000 variants.


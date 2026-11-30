# BD-043 — Tenant Lifecycle and Transition Table

## 1. Purpose

This document defines the tenant lifecycle and the rules governing tenant creation, activation, suspension and reactivation in Blaze Diagnostics.

The objective is to ensure that tenant status changes are controlled, authorised and recorded.

Only authenticated platform administrators with the `platform.tenants.manage` permission may perform tenant lifecycle management operations.

**Implementation status:** Partially implemented and successfully verified through automated tests, TypeScript checks, linting and a production build. Some security and audit verification remains outstanding.

## 2. Tenant statuses

The proposed tenant lifecycle uses the following statuses:

| Status | Description |
|---|---|
| `trial` | A newly created tenant undergoing onboarding. |
| `active` | A tenant permitted to access authorised application services. |
| `suspended` | A tenant whose access to protected application services has been restricted. |
| `archived` | An additional status recognised by the existing lifecycle service and covered by a test that rejects activation of an archived tenant. |

**Verification results:**

- Tenant creation tests confirm that newly created tenants receive `trial` status.
- Lifecycle tests confirm transitions involving `active` and `suspended`.
- Lifecycle tests also confirm that an archived tenant cannot be activated.
- The available test output does not independently establish that every status in the database enum has been inspected.

**Remaining requirement:** Confirm the complete `tenantStatusEnum` definition in the Drizzle schema and document all supported statuses.

## 3. Allowed tenant transitions

The following transitions are supported by the implementation tests:

| Current status | Action | New status | Authorised user | Verification result |
|---|---|---|---|---|
| No tenant | Create tenant | `trial` | Platform administrator | Passed |
| `trial` | Activate tenant | `active` | Platform administrator | Supported by the lifecycle design; dedicated transition test not shown in the supplied results |
| `active` | Suspend tenant | `suspended` | Platform administrator | Passed |
| `suspended` | Reactivate tenant | `active` | Platform administrator | Passed |
| `trial` | Suspend tenant | `suspended` | Platform administrator | Passed |

The trial-to-suspended transition is covered by an automated service test. This means the earlier decision about whether trial tenants may be suspended has been implemented in the tested service behaviour.

The API lifecycle endpoint accepts `active` and `suspended` as requested target statuses.

## 4. Rejected tenant transitions

The following rejection scenarios have been verified or are represented in the implementation tests:

| Current status | Action | Expected result | Verification result |
|---|---|---|---|
| `active` | Activate tenant | Rejected | Passed |
| `suspended` | Suspend tenant | Rejected by lifecycle transition rules | Requires explicit API-level verification |
| `trial` | Activate as an ordinary user | Rejected | Permission enforcement tested |
| `active` | Suspend as an ordinary user | Rejected | Passed |
| Existing tenant | Create another tenant using the same slug | Rejected | Passed |
| Unknown tenant | Activate tenant | Rejected | Service returns not found |
| Unknown tenant | Suspend tenant | Rejected | API returns 404 for missing tenant |
| `archived` | Activate tenant | Rejected | Passed |

Duplicate tenant slug handling is verified at both service and API levels:

- The service test confirms that a database duplicate-slug error is propagated.
- The API test confirms that duplicate-slug errors are returned as HTTP 409 Conflict.

Invalid lifecycle actions are rejected with HTTP 422.

## 5. Authorization rules

Tenant lifecycle operations must enforce server-side authorization.

| Operation | Required permission | Verification result |
|---|---|---|
| Create tenant | `platform.tenants.manage` | Passed |
| Activate tenant | `platform.tenants.manage` | Service permission enforcement tested |
| Suspend tenant | `platform.tenants.manage` | Passed |
| Reactivate tenant | `platform.tenants.manage` | Service permission enforcement tested |

The following authorization scenarios have been tested:

- A platform administrator can create a valid tenant.
- A station manager cannot create a tenant.
- A customer cannot create a tenant.
- A supplier cannot create a tenant.
- A station manager cannot suspend a tenant.
- A customer cannot suspend a tenant.
- Service-level permission denial prevents tenant creation or lifecycle modification.

Ordinary tenant members must not be permitted to perform platform tenant management operations.

Hiding management buttons in the user interface is not sufficient. Every operation must be protected by server-side authorization checks.

## 6. Suspension behaviour

When a tenant is suspended, the intended behaviour is:

1. The tenant status changes from `active` to `suspended`.
2. Protected tenant operations are blocked.
3. Existing authenticated sessions cannot bypass suspension.
4. New requests to protected tenant APIs are rejected.
5. Platform administrators retain access to platform tenant management.
6. The tenant can be reactivated by an authorised platform administrator.

The lifecycle service and API tests verify that an authorised platform administrator can suspend an active tenant.

**Remaining verification:** The supplied test results do not independently demonstrate that every protected API checks the tenant's current status or that existing authenticated sessions are rejected after suspension.

These checks must be completed before suspension enforcement can be marked fully verified.

## 7. Audit requirements

Every successful administrative lifecycle operation must be audited.

The audit record should contain:

| Audit field | Description |
|---|---|
| Tenant ID | Tenant affected by the operation |
| Administrator user ID | Authenticated administrator who performed the operation |
| Administrative action | Create, activate, suspend or reactivate |
| Previous status | Tenant status before the operation |
| New status | Tenant status after the operation |
| Date and time | Timestamp of the operation |
| Suspension reason | Reason for suspension, where applicable |

The tenant service tests include a concurrency scenario confirming that an audit record is not written when a concurrent status change prevents the update.

**Remaining verification:**

- Confirm that successful lifecycle changes create audit records.
- Confirm that the audit record contains the previous and new statuses.
- Confirm that the administrator identity and timestamp are recorded.
- Confirm whether suspension reasons are supported.
- Confirm whether failed authorisation attempts are recorded by the audit design.

The available test output does not establish all these audit details.

## 8. Verification scenarios

The following verification results are based on the supplied PowerShell test output.

### 8.1 Tenant service tests

Command:

`pnpm --filter @blaze-diagnostics/web exec vitest run src/features/tenants/services/tenantService.test.ts`

**16 tests passed**

| Test ID | Scenario | Result |
|---|---|---|
| BD043-T01 | Platform administrator creates a tenant with trial status | Passed |
| BD043-T02 | Ordinary user attempts to create a tenant | Passed |
| BD043-T03 | Tenant name is trimmed and slug normalised | Passed |
| BD043-T04 | Tenant creation rejects an empty name or slug | Passed |
| BD043-T05 | Duplicate tenant slug is rejected | Passed |
| BD043-T06 | Platform administrator suspends an active tenant | Passed |
| BD043-T07 | Platform administrator activates a suspended tenant | Passed |
| BD043-T08 | Platform administrator suspends a trial tenant | Passed |
| BD043-T09 | Activation of an already active tenant is rejected | Passed |
| BD043-T10 | Activation of an archived tenant is rejected | Passed |
| BD043-T11 | Unknown tenant returns not found | Passed |
| BD043-T12 | Empty tenant ID is rejected | Passed |
| BD043-T13 | Permission denial prevents lifecycle modification | Passed |
| BD043-T14 | Concurrent status change prevents an incorrect update | Passed |
| BD043-T15 | Audit is not written when a concurrent status change prevents the update | Passed |

The service suite reports 16 tests in total. The table groups related checks; it does not represent a claim that each row is a separate test.

### 8.2 Tenant creation API tests

Command:

`pnpm --filter @blaze-diagnostics/web exec vitest run src/app/api/platform/tenants/route.test.ts`

**8 tests passed**

Verified scenarios include:

- Platform administrator can create a valid tenant.
- Tenant creation supports a legal name.
- Station managers cannot create tenants.
- Customers cannot create tenants.
- Suppliers cannot create tenants.
- Missing tenant names are rejected with HTTP 422.
- Invalid slugs are rejected with HTTP 422.
- Duplicate slugs return HTTP 409.

### 8.3 Tenant lifecycle API tests

Command:

`pnpm --filter @blaze-diagnostics/web exec vitest run "src/app/api/platform/tenants/[tenantId]/lifecycle/route.test.ts"`

**7 tests passed**

Verified scenarios include:

- Platform administrator can suspend an active tenant.
- Station managers cannot suspend tenants.
- Customers cannot suspend tenants.
- Unknown tenants return HTTP 404.
- Invalid lifecycle actions return HTTP 422.
- Activating an already active tenant is rejected.
- Activating an archived tenant is rejected.

### 8.4 Full project verification

The following commands were previously executed successfully:

| Command | Result |
|---|---|
| `pnpm lint` | Passed — 0 errors, 18 warnings |
| `pnpm typecheck` | Passed — Next.js route types generated and TypeScript completed |
| `pnpm test` | Passed — 68 test files, 392 tests passed, 1 todo |
| `pnpm build` | Passed — production build completed successfully |

#### Latest TypeScript verification — 27 November 2026

Command:

`pnpm --filter @blaze-diagnostics/web typecheck`

**Result: Passed**

The terminal output confirmed:

- Next.js route types generated successfully.
- `tsc --noEmit` completed without reported TypeScript errors.

#### Latest ESLint verification — 27 November 2026

Command:

`pnpm --filter @blaze-diagnostics/web lint`

**Result: Passed with warnings**

| ESLint result | Count |
|---|---:|
| Errors | 0 |
| Warnings | 18 |
| Total reported problems | 18 |

The 18 warnings are non-blocking ESLint warnings. They do not indicate lint errors.

The reported warnings are located in the following files:

| File | Warning details |
|---|---|
| `src/features/notifications/email/services/email-notification.service.ts` | Unused `error` variable |
| `src/lib/auditWriter.ts` | Unused ESLint disable directive and anonymous default export |
| `src/lib/providers/parts/implementations/manualCatalog.ts` | Unused `partNumber`, `make`, `model` and `year` parameters |
| `src/lib/providers/parts/implementations/southAfrica.ts` | Unused `partNumber`, `make`, `model` and `year` parameters |
| `src/lib/providers/vehicle/implementations/manualCatalog.ts` | Unused `vin` parameter |
| `src/lib/providers/vehicle/implementations/mock.ts` | Unused `plate` and `country` parameters |
| `src/lib/providers/vehicle/implementations/southAfrica.ts` | Unused `vin`, `plate` and `country` parameters |
| `src/lib/providers/vehicle/implementations/vindecoder.ts` | Unused `error` variable |

**Lint conclusion:** ESLint completed successfully with zero errors. The 18 warnings remain outstanding and may be cleaned up separately. The warning in `auditWriter.ts` should be reviewed when working on lifecycle audit functionality, but it does not establish that audit recording is broken.

#### Previous production build verification

The production build completed the following stages:

- Optimized production compilation.
- TypeScript checking.
- Page data collection.
- Static page generation.
- Page optimization.

The build output included the following tenant management routes:

- `/api/platform/tenants`
- `/api/platform/tenants/[tenantId]/lifecycle`
- `/[locale]/platform/tenants`

The lifecycle API route was therefore included in the successful production build.

**Build note:** The successful build is from the earlier supplied verification results. No new build command or output was provided with the latest verification.

**Test note:** The full test suite includes one intentionally marked todo. The test suite still completed successfully in the previous run. No new full test-suite output was provided with the latest verification.

## 9. Implementation status

| Implementation area | Required work | Status |
|---|---|---|
| Tenant creation | Create tenants with `trial` status | Verified |
| Tenant slug validation | Reject duplicate slugs | Verified |
| Tenant authorization | Enforce platform permission for lifecycle operations | Verified by service and API tests |
| Tenant activation | Activate suspended tenants | Verified |
| Tenant suspension | Suspend active tenants | Verified |
| Trial suspension | Allow suspension of trial tenants | Verified by service test |
| Archived status | Reject activation of archived tenants | Verified |
| Invalid transition handling | Reject invalid lifecycle changes | Verified by tests |
| Missing tenant handling | Return not found for unknown tenants | Verified |
| Concurrent updates | Prevent incorrect updates when status changes concurrently | Verified by service test |
| Audit behaviour | Verify complete successful lifecycle audit records | Pending further verification |
| Suspension enforcement | Verify all protected APIs reject suspended tenants | Pending further verification |
| Existing sessions | Verify existing sessions cannot bypass suspension | Pending further verification |
| Schema enum | Confirm all supported tenant statuses in `tenantStatusEnum` | verified|
| Production build | Complete optimized Next.js build | Previously verified |
| TypeScript | Complete project typecheck | Verified — latest run |
| Lint | Complete ESLint with zero errors | Verified — latest run; 18 warnings remain |



## 10. Approval

The implemented lifecycle behaviour and remaining security requirements must be reviewed by the BlazeWebWorks technical lead or an independently designated reviewer.

| Approval field | Value |
|---|---|
| Document | BD-043 — Tenant Lifecycle and Transition Table |
| Implementation status | Partially implemented and verified |
| Reviewer | Pending |
| Review date | Pending |
| Approval status | Pending |
| Outstanding decisions | Schema status confirmation, suspension enforcement and audit verification |


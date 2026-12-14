# BD-057 — Application threat model
Issue: https://github.com/BlazeWW/BlazeDiagnosis/issues/149
Date: 2026-12-01. AI-assisted static assessment for Ofentse429; independent review pending.

## Scope and boundaries
```mermaid
flowchart TD
 C[Customer] --> G[HTTPS application]
 S[Station staff] --> G
 P[Supplier] --> G
 A[Platform admin] --> G
 G --> J[Session verification]
 J --> I[External Auth0 JWKS]
 J --> T[Tenant and role checks]
 T --> V[Business services and object checks]
 V --> D[(PostgreSQL)]
 V -. proposed .-> F[(Private file storage)]
 V --> L[Audit and logs]
 K[Cloud secrets] -. server configuration .-> J
 K -. server configuration .-> D
```
Each client is untrusted. Customer access should be limited to owned records; station staff to their tenant and role; suppliers to assigned requests; platform administrators to authorized administration. External identity, database, file storage, logs and cloud configuration are separate trust boundaries. File storage is a proposed boundary, not a claim of implementation.

## Assets and entry points
| Asset | Entry point / actor | Objective |
|---|---|---|
| Session tokens | Cookie or authorization header / all users | Authenticity and confidentiality |
| Customer and vehicle records | Search and object IDs / station and customer | Tenant and object isolation |
| Supplier requests | Request and chat APIs / supplier | Participant scope |
| Quotes and invoices | Financial mutations / station and customer | Integrity and audit |
| Private files | Future upload/download / authorized participant | Confidentiality |
| Cloud credentials | Deployment configuration / operators | Least privilege |
| Logs and availability | Service traffic / operators | Accountability and resilience |

## STRIDE risk register
Scores are provisional likelihood x impact (1–3 each); high >=6, medium 3–4. Owners are proposed, not assigned. No exploitation performed.
| ID | STRIDE | Rationale | Score | Owner | Control and verification |
|---|---|---|---|---|---|
| R1 | Elevation | S1 development fallback when identity config missing; verify production gating | 6 High | Cloud/Identity | Fail closed in production; test missing config and token |
| R2 | Elevation/disclosure | S3 global permission plus active tenant OR active membership; inactive membership precedence uncertain | 6 High | Identity/API | Confirm policy; test suspended membership and mixed-role fixtures |
| R3 | Disclosure | S2 host-based tenant resolution is not authorization | 6 High | API/Cloud | Trusted hosts and mandatory service guard; anonymous and unknown-host checks |
| R4 | Tampering | S5 quote insert accepts job/customer IDs; relationship validation not visible in inspected function | 6 High | Quotes/DB | Verify schema/caller and same-tenant relationships using synthetic mismatches |
| R5 | Tampering/repudiation | S6 tenant filters, locking and retry checks present; audit transaction propagation uncertain | 6 High | Finance/DB | Verify rollback and concurrent retry; inspect audit writer |
| R6 | Disclosure | S8 says chat attachments unsupported; future private-file controls unverified | 6 High | Files/Cloud | Deny unsupported uploads; private storage, authorization and short-lived links before release |
| R7 | Disclosure | S4/S7 environment configuration; deployment secret controls unverified | 6 High | Cloud | Managed secrets, rotation, least privilege; inspect redacted staging config |
| R8 | Spoofing | S4 verifies issuer/audience; cookie flags and revocation unverified | 6 High | Identity | Test invalid/expired token, logout and cookie attributes |
| R9 | Disclosure | S5 logs quote input and returned objects | 4 Medium | Quotes/Cloud | Redact structured logs; inspect synthetic output |
| R10 | Denial of service | S9 search lacks explicit result limit | 4 Medium | API/Cloud | Bound pagination; approved local load test |

## Reproducible static audit
On 2026-12-01 the following upstream main blobs were fetched again and matched the prior review. Open each path and inspect the indicated lines. These are observations, not runtime test results.
| ID | Path | Lines | Blob SHA |
|---|---|---|---|
| S1 | apps/web/src/lib/auth/session.ts | 32–56 | d57118ce10cbf16f7c01c8f607bcb5983415de75 |
| S2 | apps/web/src/lib/tenancy/tenantContext.ts | 15–64 | 836c0557732b167417e74ec78278cd1b94390a8e |
| S3 | apps/web/src/lib/authorization/guards.ts | 38–53 | c6413bcc95d91e789b2263eba30a4c5be87158b1 |
| S4 | apps/web/src/lib/auth/verify.ts | 12–22 | b652286d69651c18fd5ffeb9b4c70ee1112771a5 |
| S5 | apps/web/src/features/quotes/services/quoteService.ts | 34–68 | 9f8f8ab7b0624b7e6883c0ec6a7ccfcb2bd67670 |
| S6 | apps/web/src/features/invoices/services/invoiceService.ts | 32–156 | 86171a7cd8e9382385b02f38c79924f375edcd8b |
| S7 | apps/web/src/db/client.ts | 8–12 | fb73d87bc63af6541fd5b192b44f9331bb53da04 |
| S8 | docs/active/13-current-application-state.md | 111 | 159fa9c89dd599885f503f525f7b6b0bca5c0873 |
| S9 | apps/web/src/features/customers/services/customerService.ts | 94–131 | 8aea17e7fc9d76d94856771250bec8dee667a621 |
| S10 | docs/active/09-api-and-data-contracts.md | 136–158 | 82baea73f51b20001891d935bc35ede658ae7cee |
| S11 | docs/active/18-auth-tenant-provider-architecture.md | 115–137 | 3f70694ce2a99b62068a8358c4560c4e2199030f |

S9 shows permission checks and tenant filters for customer reads. S3 checks both permission and scope, but the active-tenant alternative needs reconciliation with S11's stated inactive-membership policy. S5 imports a different guard; do not assume S3 applies to quotes. S6 has explicit tenant filters. These are bounded source observations.

## Verification plan (not executed)
Use approved local/staging synthetic tenants A/B. Positive: permitted station read of A record. Negative: foreign tenant ID, missing permission, suspended membership, supplier unrelated customer, customer another customer's object; expect denial or non-disclosing not-found. Test production missing auth config, invalid/expired token and anonymous host resolution; expect no privileged access. Test mismatched quote relationships, duplicate invoice and audit rollback; expect rejection or atomic single mutation. Verify unsupported files denied and future private links expire. Review redacted cloud config and logs with Cloud. Record actual outcomes before asserting runtime security.

## Review and quality gates
Documentation only; no application changes. pnpm lint, typecheck, test, build not run (no full configured checkout); review-only exception requested, not approved. No live exploitation or customer data used. Engineering review: pending. Cloud review: pending. Technical lead approval: pending. Review questions: membership precedence, quote guard and relationship validation, audit transaction, private files, secret controls. Student must review and independently demonstrate the findings. No self-approval.

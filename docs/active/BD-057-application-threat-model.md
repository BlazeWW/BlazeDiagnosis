# BD-057 — Application Threat Model

**Document ID:** `BD-057-ATM-2026-12`  
**GitHub Issue:** [#149](https://github.com/BlazeWW/BlazeDiagnosis/issues/149)  
**Pull Request:** [#212](https://github.com/BlazeWW/BlazeDiagnosis/pull/212)  
**Squad:** Squad 9: Cybersecurity Assurance  
**Target Release:** BlazeDiagnosis Core SaaS (P0)  
**Assessment Date:** 2026-12-02  
**Author:** Uthembekile January (Squad 9)  
**Classification:** Confidential — Internal Security Assessment  

---

## 1. Executive Summary & Purpose

This document provides the comprehensive, code-grounded application threat model for **BlazeDiagnosis**, a multi-tenant automotive diagnostic, quoting, and workshop management SaaS platform built with Next.js App Router, Auth0, Drizzle ORM, and PostgreSQL.

In accordance with **BD-057** and maintainer review guidance:
1. Maps explicit **trust boundaries**, threat actors, and entry points across the application's actual routes and system roles.
2. Evaluates technical abuse cases across the **five mandatory risk domains**:
   - Session & Authentication Lifecycle (including the development login fallback)
   - Multi-tenant Isolation & Authorization Boundaries
   - File Uploads & Diagnostic Storage
   - Financial Mutation & Workflow Integrity (Quotes, Approvals, Invoices)
   - Cloud Secrets & Infrastructure Configuration
3. Establishes a prioritized **STRIDE Risk Register** with severity ratings, rationales, technical mitigations, and assigned remediation owners.
4. Outlines reproducible **verification test scenarios** and a **formal review sign-off record**.

---

## 2. Architecture & Trust Boundary Model

### 2.1 System Roles & Route Surfaces

BlazeDiagnosis enforces role-based and tenant-scoped access across six standardized roles (`apps/web/src/lib/constants/roles.ts`):

| Role Identifier | Description | Accessible Surface / Primary Routes | Trust Level |
|:---|:---|:---|:---|
| `customer` | Vehicle owner receiving diagnostic updates and paying invoices. | `/[locale]/(customer)/customer/*` (`/invoices`, `/quotes`, `/services`, `/vehicles`, `/messages`) | Untrusted External |
| `mechanic` | Workshop technician logging diagnostics, labour, and parts needed. | `/[locale]/(station)/station/*` (`/job-cards`, `/parts`, `/vehicles`) | Tenant Scoped Internal |
| `floor_manager` | Workshop supervisor managing job cards, technician allocation, and workflow. | `/[locale]/(station)/station/*` (`/job-cards`, `/quotes`, `/customers`, `/vehicles`) | Tenant Scoped Internal |
| `site_manager` | Workshop general manager controlling workshop billing, settings, and staff. | `/[locale]/(station)/station/*` (`/settings/branding`, `/reports`, `/invoices`, `/quotes/new`) | Tenant Scoped Admin |
| `parts_supplier` | External vendor responding to parts requests and fulfilling orders. | `/[locale]/(supplier)/supplier/*` (`/requests`, `/quotes`, `/orders`, `/deliveries`, `/messages`) | Semi-Trusted Partner |
| `platform_admin` | Global SaaS operator managing tenants, feature flags, and subscriptions. | `/[locale]/(platform)/platform/*` (`/tenants`, `/audit-logs`, `/feature-flags`, `/subscriptions`, `/usage`) | Privileged Core |

### 2.2 Data Flow & Trust Boundaries

```text
       +-----------------------------------------------------------------------------------+
       |                               PUBLIC NETWORK (UNTRUSTED)                          |
       +-----------------------------------------------------------------------------------+
              | (Zone 1: /customer)        | (Zone 2: /station)           | (Zone 3: /supplier)
              v                            v                              v
    +--------------------+       +--------------------+          +--------------------+
    |  Customer Portal   |       |  Station Dashboard |          | Supplier Interface |
    | (Vehicle Owners)   |       | (Mechanic/Manager) |          | (Parts Vendors)    |
    +--------------------+       +--------------------+          +--------------------+
              |                            |                              |
==============|============================|==============================|=================
[ TRUST BOUNDARY 1: Client Browser / Network Ingress Edge ]
==============|============================|==============================|=================
              \----------------------------+------------------------------/
                                           | HTTPS / TLS 1.3
                                           v
                         +-----------------------------------+
                         |   Reverse Proxy / Ingress WAF     |
                         |  (Host header routing & TLS term) |
                         +-----------------------------------+
                                           |
===========================================|================================================
[ TRUST BOUNDARY 2: Web Application Server (Next.js App Router) ]
============================================================================================
                                           v
                         +-----------------------------------+
                         | apps/web Server Middleware        |
                         | - requireTenantContext()          |
                         | - getCurrentUser() (session.ts)   |
                         | - requirePermission() (guards.ts) |
                         +-----------------------------------+
                                   |               |
                 +-----------------+               +-----------------+
                 | Auth0 JWT Tokens                                  | Drizzle ORM Queries
                 v                                                   v
      +-----------------------+                            +-----------------------+
      | External Identity     |                            | PostgreSQL (Drizzle)  |
      | Provider (Auth0 OIDC) |                            | - files table         |
      | - Token Signature     |                            | - quotes / invoices   |
      | - Claims & Audience   |                            | - audit_logs          |
      +-----------------------+                            +-----------------------+
                 |                                                   |
=================|===================================================|======================
[ TRUST BOUNDARY 3: Cloud Infrastructure & Storage ]                 |
=====================================================================|======================
                 |                                                   v
      +-----------------------+                            +-----------------------+
      | Storage Adapter (S3)  | <--- Pre-signed Uploads -- | S3 / MinIO Adapter    |
      | - Diagnostic Photos   |                            | (storageKey &         |
      | - Branded Quote PDFs  | -------------------------> |  visibility check)    |
      +-----------------------+                            +-----------------------+
```

---

## 3. Detailed Analysis of Mandatory Risk Domains

### 3.1 Domain 1: Sessions & Authentication Lifecycle (Including Dev Fallback)

**Current Implementation Baseline (`apps/web/src/lib/auth/session.ts` & `verify.ts`):**
- Authentication token is resolved from the HTTP `Authorization: Bearer <token>` header or the `auth0_session` cookie.
- Tokens are verified cryptographically against Auth0 JWKS via `verifyAuth0Token()`.
- **Development Login Fallback Vulnerability:**
  In `apps/web/src/lib/auth/session.ts`, when no token is present:
  ```typescript
  if (process.env.NODE_ENV === 'development' && (!process.env.AUTH0_DOMAIN || !process.env.AUTH0_AUDIENCE)) {
    return {
      id: 'dev-user-id',
      email: 'dev@station.local',
      activeTenantId: process.env.MOCK_TENANT_ID ?? null,
      ...
    };
  }
  ```
- **Identified Threats:**
  1. *Staging / Production Fallback Leakage:* If a preview deployment, Docker container, or staging instance runs with `NODE_ENV=development` while Auth0 credentials are absent or fail to load, unauthenticated internet attackers gain automatic authentication as `dev-user-id` with `MOCK_TENANT_ID`.
  2. *Audience Confusion / Cross-App Token Reuse:* If `AUTH0_AUDIENCE` is not strictly enforced in `verify.ts`, a valid JWT issued for a different Auth0 application could be presented to BlazeDiagnosis.
  3. *Session Revocation Gap:* Next.js stateless JWT cookie verification does not invalidate active sessions immediately upon role revocation or user suspension in Auth0 without a token blocklist or database user status check.

### 3.2 Domain 2: Multi-Tenant Isolation & Authorization Boundaries

**Current Implementation Baseline (`apps/web/src/lib/tenancy/tenantContext.ts` & `guards.ts`):**
- Tenant resolution uses `resolveTenantFromRequest()`:
  1. Prefers `user.activeTenantId` from the verified session.
  2. Falls back to reading `host` from `(await headers()).get('host')` and matching against `tenantDomains.domain`.
  3. Falls back to dev fallback tenant if `NODE_ENV === 'development'`.
- Authorization enforcement relies on `requirePermission()` and `requireTenantPermission()`.
- **Identified Threats:**
  1. *Host Header Spoofing / Domain Confusion:* If an incoming reverse proxy fails to strip or sanitize the `Host` or `X-Forwarded-Host` header, an attacker could spoof a tenant's domain on unauthenticated intake routes (`/customer-intakes`, `/quotes/new`), associating data with the wrong workshop.
  2. *Missing Tenant Scope in Mutations:* If an API handler accepts a `tenantId` in the JSON body or route params rather than forcing `tenantContext.tenantId`, a malicious tenant user could perform Insecure Direct Object Reference (IDOR) mutations across workshop boundaries.
  3. *Station Route Role Confusion:* Mechanics accessing `/station/*` routes could access administrative financial reports or modify workshop branding if role guards are applied only at the page UI level rather than enforced on server actions and API route handlers (`/api/tenant-branding`, `/station/reports`).

### 3.3 Domain 3: File Uploads & Diagnostic Storage Exposure

**Current Implementation Baseline (`apps/web/src/db/schema/files.ts` & `UPLOAD_STORAGE_DRIVER`):**
- Schema defines `files` table with `id`, `tenantId`, `ownerUserId`, `storageKey`, `fileName`, `mimeType`, `size`, `visibility` (default `internal`).
- **Identified Threats:**
  1. *MIME-Type Spoofing & Stored Cross-Site Scripting (XSS):* If users upload files disguised as images (e.g., SVG files containing malicious `<script>` tags, or HTML files labeled `image/png`), direct delivery in the browser could execute arbitrary code in the context of the station or customer portal.
  2. *Cross-Tenant File Access via Direct Storage Key:* Pre-signed download URLs generated without verifying that `files.tenantId === currentTenantId` enable cross-tenant data harvesting.
  3. *Unrestricted File Size DoS:* Uncapped file uploads to local storage driver (`UPLOAD_STORAGE_DRIVER=local`) or cloud object storage could exhaust disk space or cause high bandwidth costs.
  4. *Visibility Bypass on Sensitive Evidence:* Files marked `visibility = internal` (such as internal mechanic diagnostic notes, workshop margins, or supplier pricing) could be exposed to vehicle owners on `/customer/services` if serialization routines do not filter by `visibility`.

### 3.4 Domain 4: Financial Mutation & Workflow Integrity (Quotes, Approvals, Invoices)

**Current Implementation Baseline (`apps/web/src/features/invoices/*`, `apps/web/src/features/quotes/*`, `apps/web/src/lib/quoteTotals.ts`):**
- Workflow progression: Diagnostic -> Quote Generation -> Customer Approval -> Job Card Execution -> Invoice Generation.
- Sequence generation: `apps/web/src/features/invoices/services/invoiceNumbering.ts`.
- **Identified Threats:**
  1. *Client-Side Total / Price Tampering:* Attackers submitting altered unit prices, tax amounts, or discount percentages during quote creation or checkout. All calculation must be strictly performed server-side via `calculateQuoteTotals()`.
  2. *Quote Approval Race Condition & Double-Discounting:* If customer acceptance (`quotes.approve`) lacks transaction-level concurrency locking (`SELECT FOR UPDATE`), multiple concurrent approval requests could create duplicate job cards or lock contradictory pricing.
  3. *Sequential Invoice Number Enumeration:* Predictable sequential invoice numbering (`INV-YYYY-XXXX`) allows rival workshops or bad actors to estimate workshop volume and financial velocity.
  4. *Unauthorized Status Transitions:* A customer or mechanic forging API calls to `/api/parts-orders/[id]/transitions` or invoice settlement routes without `invoices.update` permission.

### 3.5 Domain 5: Cloud Secrets & Infrastructure Configuration

**Current Implementation Baseline (`apps/web/.env.example`):**
- Credentials tracked: `DATABASE_URL`, `AUTH_SECRET`, `AUTH0_DOMAIN`, `AUTH0_AUDIENCE`, `VIN_DECODER_API_KEY`, `SA_VEHICLE_LOOKUP_API_KEY`, `SA_PARTS_FITMENT_API_KEY`, `EMAIL_RETRY_CRON_SECRET`.
- **Identified Threats:**
  1. *Internal Endpoint Exposure (`EMAIL_RETRY_CRON_SECRET`):* The route `/api/internal/email-retries` processes queued emails. If the authorization header fails to validate against `EMAIL_RETRY_CRON_SECRET`, attackers could trigger email floods or denial-of-service on upstream SMTP relays.
  2. *Third-Party Vehicle API Key Exhaustion:* `VIN_DECODER_API_KEY` and `SA_VEHICLE_LOOKUP_API_KEY` exposed through serverless function cold-starts or unthrottled lookup routes (`/api/vehicles/lookup`) could be depleted by malicious scraping bots.
  3. *Accidental Secret Check-in in CI/CD:* CI pipelines running pull requests from forks could expose environment secrets if workflow triggers are misconfigured.

---

## 4. STRIDE Risk Register

| Risk ID | STRIDE Category | Affected Asset / Route | Threat Scenario & Impact | Severity | Rationale | Recommended Mitigation | Remediation Owner |
|:---|:---|:---|:---|:---:|:---|:---|:---|
| **RSK-01** | Elevation of Privilege | `session.ts` (Dev Login Fallback) | `NODE_ENV=development` or missing Auth0 config in staging exposes default authenticated super-session (`dev-user-id`). | **Critical** | Bypasses all authentication checks completely; allows unauthorized access to tenant data. | Guard dev login behind explicit flag `ENABLE_DEV_AUTH_BYPASS=true` and throw fatal error if enabled in non-local environments. | Platform Core Squad |
| **RSK-02** | Tampering / Spoofing | `tenantContext.ts` / `Host` Header | Untrusted `Host` header sent to multi-tenant endpoints resolves unverified `tenantId` via `tenantDomains`. | **High** | Attacker can poison tenant context, routing intake data or notifications to an incorrect workshop. | Enforce strict reverse proxy Host header rewrites; validate `host` against an allowlist of configured custom domains. | Platform Core Squad |
| **RSK-03** | Information Disclosure | `apps/web/src/db/schema/files.ts` | Internal diagnostic files or supplier quotes viewed by vehicle owners on `/customer/*` routes. | **High** | Breaches internal workshop confidentiality and supplier negotiated discount rates. | Enforce `visibility = 'customer'` filter in all customer serializers; verify `tenantId` before generating pre-signed URLs. | Squad 9 (Cybersecurity) |
| **RSK-04** | Tampering / XSS | File Storage (`UPLOAD_STORAGE_DRIVER`) | User uploads SVG or HTML file with embedded XSS script; served directly from domain. | **High** | Execution of malicious JavaScript in session of mechanic or site manager; session hijacking. | Restrict MIME types to safe image formats (`image/jpeg`, `image/png`, `application/pdf`); serve via isolated CDN domain with `Content-Disposition: attachment`. | Squad 9 (Cybersecurity) |
| **RSK-05** | Elevation of Privilege | `/station/*` routes / `guards.ts` | Mechanic role attempts to access `/station/reports` or update branding via `/api/tenant-branding`. | **Medium** | Unauthorized modification of workshop financial reporting and tenant brand settings. | Validate specific permissions (`reports.view`, `tenant.settings.update`) on server API routes and server actions. | Station Squad |
| **RSK-06** | Tampering | `/api/quotes` & `quoteService.ts` | Client submits tampered item totals or taxes directly to quote creation endpoint. | **High** | Direct financial loss for the workshop due to under-quoted parts or labor costs. | Recalculate all quote totals, taxes, and parts markups server-side using `calculateQuoteTotals()`; ignore client-supplied totals. | Finance / Invoicing Squad |
| **RSK-07** | Information Disclosure / DoS | `/api/vehicles/lookup` | Unauthenticated bot sweeps vehicle lookup endpoint, exhausting third-party API quotas. | **Medium** | Financial cost spikes and denial of service for genuine workshop vehicle intake. | Require authenticated session or rate-limit `/api/vehicles/lookup` by IP and tenant session. | Workshop Ingress Squad |
| **RSK-08** | Denial of Service | `/api/internal/email-retries` | Unauthenticated invocation of internal cron trigger causing repeated email re-sends. | **Medium** | Server resource exhaustion and reputation damage with email delivery providers. | Enforce `Authorization: Bearer ${EMAIL_RETRY_CRON_SECRET}` check before executing batch retry logic. | Infrastructure Squad |
| **RSK-09** | Repudiation | Financial mutations (`invoices`, `quotes`) | User denies approving a quote or altering parts pricing; missing audit log trail. | **Medium** | Inability to establish legal liability or resolve workshop billing disputes. | Ensure every mutation logs immutable record to `audit_logs` table with `userId`, `tenantId`, `action`, and timestamp. | Squad 9 (Cybersecurity) |
| **RSK-10** | Information Disclosure | Sequential Invoice IDs (`invoiceNumbering.ts`) | Predictable invoice numbers allow competitors to measure workshop revenue volume. | **Low** | Business intelligence leakage regarding station volume. | Obfuscate public customer invoice tokens or use UUIDs for external references while retaining internal numbering. | Finance / Invoicing Squad |

---

## 5. Verification Scenarios & Test Procedures

1. **Dev Fallback Isolation Test:**
   - Execute test suite with `NODE_ENV=production` and ensure `getCurrentUser()` returns `null` when Auth0 credentials are not set, rather than returning `dev-user-id`.
2. **Cross-Tenant IDOR Guard Test:**
   - Authenticate as Tenant A (`mechanic`); attempt to `GET /api/job-cards/{tenant_b_job_card_id}` and verify HTTP `403 Forbidden` / `TenantAccessError`.
3. **MIME-Type & SVG XSS Test:**
   - Attempt upload of `.svg` containing `<script>alert(1)</script>` to file upload handler; confirm upload rejection with HTTP `400 Bad Request (Disallowed file type)`.
4. **Server-Side Quote Calculation Verification:**
   - Submit POST payload to `/api/quotes` with tampered `total: 0.01` and verify that the database record is persisted with correctly computed line item sum.
5. **Internal Cron Secret Verification:**
   - Issue POST request to `/api/internal/email-retries` without bearer token; assert immediate HTTP `401 Unauthorized`.

---

## 6. Review Sign-off Record

| Review Role | Reviewer Name | Squad / Title | Status | Date | Notes / Conditions |
|:---|:---|:---|:---|:---:|:---|
| **Author** | Uthembekile January | Squad 9: Cybersecurity Assurance | **Completed** | 2026-12-02 | Code-grounded threat model addressing all mandatory risk domains. |
| **Security Lead** | FusionFlame01 | Technical Reviewer / Core Maintainer | **Pending Review** | — | Awaiting review on PR #212. |
| **Architecture Lead** | Platform Architecture Team | BlazeDiagnosis Technical Core | **Pending Review** | — | Focus on multi-tenant isolation and session fallback guards. |

---
*Closes #149*

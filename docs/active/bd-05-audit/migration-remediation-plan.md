# BD-005 — Migration Remediation Plan

## 1. Objective

Establish a consistent, safe and reproducible Drizzle migration history for Blaze Diagnostics.

## 2. Identified issues

1. Multiple initial migrations use the 0000 prefix.
2. The migration journal currently records only 0000_exotic_pixie.
3. Additional migration files exist outside the recorded journal history.
4. Migration 0001 contains destructive DROP TABLE CASCADE operations.
5. Some later migrations introduce tables and columns already present in the uploaded 0000_exotic_pixie baseline.
6. Tenant relationships require further database-level integrity verification.
7. Data retention and cascade deletion policies require confirmation.

## 3. Proposed remediation

- Identify the canonical migration history using Git history and deployed database records.
- Identify obsolete or untracked migration files.
- Confirm the intended baseline snapshot.
- Determine whether migration history requires reconciliation.
- Review destructive migration operations with the technical lead.
- Investigate composite tenant foreign keys.
- Review missing uniqueness constraints.
- Review missing or inefficient indexes.
- Establish an approved retention policy.

## 4. Safety requirements

- Never reset a shared database.
- Never delete migration history without approval.
- Back up existing data before approved migration changes.
- Test all remediation against disposable PostgreSQL databases.
- Preserve tenant isolation.
- Keep credentials and personal data out of audit evidence.

## 5. Approval

Technical lead: 

Independent reviewer: 

Approval date: 
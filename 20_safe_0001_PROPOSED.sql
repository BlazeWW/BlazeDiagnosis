BEGIN;

ALTER TABLE users ADD COLUMN tenant_id uuid;
ALTER TABLE users ADD COLUMN role text;

-- Backfill from the old membership model.
UPDATE users u
SET tenant_id = m.tenant_id, role = r.key
FROM (
  SELECT DISTINCT ON (user_id) user_id, tenant_id, role_id
  FROM tenant_memberships
  WHERE status = 'active'
  ORDER BY user_id, created_at
) m
JOIN roles r ON r.id = m.role_id
WHERE u.id = m.user_id;

-- name was nullable in 0000; derive a placeholder from the email local part.
UPDATE users SET name = split_part(email, '@', 1) WHERE name IS NULL OR name = '';

-- Fail loudly instead of guessing a tenant for orphan users.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM users WHERE tenant_id IS NULL OR role IS NULL) THEN
    RAISE EXCEPTION 'BD-005: users exist with no active tenant membership. Resolve manually, then re-run.';
  END IF;
END $$;

ALTER TABLE users ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE users ALTER COLUMN role SET NOT NULL;
ALTER TABLE users ALTER COLUMN name SET NOT NULL;

-- Keep legacy identity tables instead of DROP ... CASCADE (reversible; lead decides when to purge).
CREATE SCHEMA IF NOT EXISTS legacy_archive;
ALTER TABLE invitations SET SCHEMA legacy_archive;
ALTER TABLE role_permissions SET SCHEMA legacy_archive;
ALTER TABLE tenant_memberships SET SCHEMA legacy_archive;
ALTER TABLE roles SET SCHEMA legacy_archive;
ALTER TABLE permissions SET SCHEMA legacy_archive;

-- DEFERRED pending lead sign-off (irreversible / policy decisions):
--   DROP INDEX users_email_idx;                  -- global UNIQUE(email). Keep until per-tenant email policy is decided.
--   ALTER TABLE users DROP COLUMN password_hash; -- credential column. Confirm auth is fully external first.
--   ALTER TABLE users DROP COLUMN phone;         -- personal data: confirm it is migrated or intentionally discarded.
--   (email_verified_at, status, preferred_locale likewise.)
COMMIT;

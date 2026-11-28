
import type { Permission } from '@/lib/constants/roles';

import { requireUser } from '../auth/session';
import { auditTenantPermissionCheck } from '@/lib/auth/audit';
import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { tenants } from '@/db/schema';

export class TenantAccessError extends Error {
  constructor(message = 'Cross-tenant access denied or missing permission.') {
    super(message);
    this.name = 'TenantAccessError';
  }
}

export async function requirePermission(permission: Permission) {
  const user = await requireUser();

  if (!user.permissions.includes(permission)) {
    throw new TenantAccessError('Forbidden.');
  }

  return user;
}

export async function requireAnyPermission(
  requiredPermissions: Permission[],
) {
  const user = await requireUser();

  const allowed = requiredPermissions.some((permission) =>
    user.permissions.includes(permission),
  );

  if (!allowed) {
    throw new TenantAccessError(
      `Missing one of permissions: ${requiredPermissions.join(', ')}`,
    );
  }

  return user;
}

export async function requireTenantPermission(
  tenantId: string,
  permission: Permission,
) {
  const user = await requireUser();

  const hasPermission = user.permissions.includes(permission);

  const isPlatformAdmin = user.permissions.includes(
    'platform.tenants.manage',
  );

  const membership = user.tenantMemberships?.find(
    (item) => item.tenantId === tenantId,
  );

  const isTenantMember = membership?.status === 'active';

  const hasTenantScope =
    isPlatformAdmin ||
    user.activeTenantId === tenantId ||
    isTenantMember;

  const [tenant] = await db
    .select({
      id: tenants.id,
      status: tenants.status,
    })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  if (
    !tenant ||
    tenant.status === 'suspended' ||
    tenant.status === 'archived'
  ) {
    await auditTenantPermissionCheck({
      tenantId,
      userId: user.id,
      resource: 'tenant',
      action: 'access',
      permission,
      result: 'denied',
      reason: !tenant ? 'tenant_not_found' : 'tenant_inactive',
    });

    throw new TenantAccessError('Tenant access is unavailable.');
  }

  if (!hasPermission || !hasTenantScope) {
    await auditTenantPermissionCheck({
      tenantId,
      userId: user.id,
      resource: 'tenant',
      action: 'access',
      permission,
      result: 'denied',
      reason: !hasPermission
        ? 'missing_permission'
        : 'tenant_scope_mismatch',
    });

    throw new TenantAccessError(
      'Cross-tenant access denied or missing permission.',
    );
  }

  return user;
}

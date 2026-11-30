
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  auditTenantPermissionCheck: vi.fn(),
  db: {
    select: vi.fn(),
  },
  tenant: null as null | {
    id: string;
    status: 'trial' | 'active' | 'suspended' | 'archived';
  },
}));

vi.mock('../auth/session', () => ({
  requireUser: mocks.requireUser,
}));

vi.mock('@/lib/auth/audit', () => ({
  auditTenantPermissionCheck: mocks.auditTenantPermissionCheck,
}));

vi.mock('@/db/client', () => ({
  db: mocks.db,
}));

import {
  requireTenantPermission,
  TenantAccessError,
} from './guards';

const tenantId = '00000000-0000-4000-8000-000000000010';

const authenticatedUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'workshop@example.com',
  activeTenantId: tenantId,
  tenantRole: 'station_manager' as const,
  permissions: ['customers.read'] as const,
  tenantMemberships: [
    {
      tenantId,
      role: 'station_manager' as const,
      permissions: ['customers.read'] as never[],
      status: 'active' as const,
    },
  ],
};

function setupTenantLookup() {
  const limit = vi.fn().mockImplementation(async () => {
    return mocks.tenant ? [mocks.tenant] : [];
  });

  const where = vi.fn().mockReturnValue({ limit });
  const from = vi.fn().mockReturnValue({ where });

  mocks.db.select.mockReturnValue({ from });

  return { limit, where, from };
}

describe('requireTenantPermission', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.tenant = {
      id: tenantId,
      status: 'active',
    };

    mocks.requireUser.mockResolvedValue(authenticatedUser);
    mocks.auditTenantPermissionCheck.mockResolvedValue(undefined);

    setupTenantLookup();
  });

  it('allows an authorised user when the tenant is active', async () => {
    const result = await requireTenantPermission(
      tenantId,
      'customers.read',
    );

    expect(result).toEqual(authenticatedUser);
    expect(mocks.requireUser).toHaveBeenCalledOnce();
    expect(mocks.db.select).toHaveBeenCalledOnce();
  });

  it('rejects access when the tenant is suspended', async () => {
    mocks.tenant = {
      id: tenantId,
      status: 'suspended',
    };

    await expect(
      requireTenantPermission(tenantId, 'customers.read'),
    ).rejects.toBeInstanceOf(TenantAccessError);

    expect(mocks.auditTenantPermissionCheck).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId,
        result: 'denied',
        reason: 'tenant_inactive',
      }),
    );
  });

  it('rejects access when the tenant is archived', async () => {
    mocks.tenant = {
      id: tenantId,
      status: 'archived',
    };

    await expect(
      requireTenantPermission(tenantId, 'customers.read'),
    ).rejects.toBeInstanceOf(TenantAccessError);
  });

  it('rejects access when the tenant does not exist', async () => {
    mocks.tenant = null;

    await expect(
      requireTenantPermission(tenantId, 'customers.read'),
    ).rejects.toBeInstanceOf(TenantAccessError);

    expect(mocks.auditTenantPermissionCheck).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId,
        result: 'denied',
        reason: 'tenant_not_found',
      }),
    );
  });

  it('rechecks the database when the same authenticated session is reused', async () => {
    // First request: tenant is active.
    await expect(
      requireTenantPermission(tenantId, 'customers.read'),
    ).resolves.toEqual(authenticatedUser);

    // The platform administrator suspends the tenant.
    // The authenticated user object/session remains unchanged.
    mocks.tenant = {
      id: tenantId,
      status: 'suspended',
    };

    // Second request: the same authenticated user must be rejected.
    await expect(
      requireTenantPermission(tenantId, 'customers.read'),
    ).rejects.toBeInstanceOf(TenantAccessError);

    // The guard queried the database for both requests.
    expect(mocks.db.select).toHaveBeenCalledTimes(2);
  });
});

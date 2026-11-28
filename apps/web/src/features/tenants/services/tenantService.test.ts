
import { beforeEach, describe, expect, it, vi } from 'vitest';


const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  requireTenantPermission: vi.fn(),

  db: {
    select: vi.fn(),
    transaction: vi.fn(),
  },

  tx: {
    insert: vi.fn(),
    select: vi.fn(),
    update: vi.fn(),
  },

  createdTenant: {
    id: '00000000-0000-4000-8000-000000000010',
    name: 'Test Workshop',
    slug: 'test-workshop',
    legalName: null,
    status: 'trial',
  },

  selectedTenant: null as null | {
    id: string;
    name: string;
    slug: string;
    status: 'trial' | 'active' | 'suspended' | 'archived';
  },

  updatedTenant: null as null | {
    id: string;
    name: string;
    slug: string;
    status: 'trial' | 'active' | 'suspended' | 'archived';
  },
}));

vi.mock('@/db/client', () => ({
  db: mocks.db,
}));

vi.mock('@/lib/authorization/guards', () => ({
  requirePermission: mocks.requirePermission,
  requireTenantPermission: mocks.requireTenantPermission,
}));

vi.mock('@/features/audit/services/auditService', () => ({
  writeAuditLog: vi.fn(),
}));

import {
  activateTenant,
  changeTenantLifecycle,
  createTenant,
  suspendTenant,
} from './tenantService';

import {
  auditLogs,
  tenantBranding,
  tenants,
} from '@/db/schema';

const actor = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'admin@example.com',
  permissions: ['platform.tenants.manage'],
};

function setupTransaction() {
  const tenantReturning = vi.fn().mockResolvedValue([
    mocks.createdTenant,
  ]);

  const tenantValues = vi.fn().mockReturnValue({
    returning: tenantReturning,
  });

  const brandingValues = vi.fn().mockResolvedValue(undefined);
  const auditValues = vi.fn().mockResolvedValue(undefined);

  mocks.tx.insert.mockImplementation((table) => {
    if (table === tenants) {
      return {
        values: tenantValues,
      };
    }

    if (table === tenantBranding) {
      return {
        values: brandingValues,
      };
    }

    if (table === auditLogs) {
      return {
        values: auditValues,
      };
    }

    throw new Error('Unexpected table passed to insert.');
  });

  const selectLimit = vi.fn().mockImplementation(async () => {
    return mocks.selectedTenant
      ? [mocks.selectedTenant]
      : [];
  });

  const selectWhere = vi.fn().mockReturnValue({
    limit: selectLimit,
  });

  const selectFrom = vi.fn().mockReturnValue({
    where: selectWhere,
  });

  mocks.tx.select.mockReturnValue({
    from: selectFrom,
  });

  const updateReturning = vi.fn().mockImplementation(async () => {
    return mocks.updatedTenant
      ? [mocks.updatedTenant]
      : [];
  });

  const updateWhere = vi.fn().mockReturnValue({
    returning: updateReturning,
  });

  const updateSet = vi.fn().mockReturnValue({
    where: updateWhere,
  });

  mocks.tx.update.mockReturnValue({
    set: updateSet,
  });

  mocks.db.transaction.mockImplementation(async (callback) => {
    return callback(mocks.tx);
  });

  return {
    tenantValues,
    tenantReturning,
    brandingValues,
    auditValues,
    selectLimit,
    updateReturning,
  };
}

describe('Tenant service', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requirePermission.mockResolvedValue(actor);

    mocks.requireTenantPermission.mockResolvedValue(actor);

    mocks.db.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([]),
        }),
      }),
    });

    mocks.createdTenant = {
      id: '00000000-0000-4000-8000-000000000010',
      name: 'Test Workshop',
      slug: 'test-workshop',
      legalName: null,
      status: 'trial',
    };

    mocks.selectedTenant = {
      id: '00000000-0000-4000-8000-000000000010',
      name: 'Test Workshop',
      slug: 'test-workshop',
      status: 'active',
    };

    mocks.updatedTenant = {
      id: '00000000-0000-4000-8000-000000000010',
      name: 'Test Workshop',
      slug: 'test-workshop',
      status: 'suspended',
    };

    setupTransaction();
  });

  describe('createTenant', () => {
    it('creates a tenant with trial status', async () => {
      const result = await createTenant({
        name: 'Test Workshop',
        slug: 'test-workshop',
      });

      expect(result).toEqual(mocks.createdTenant);

      expect(mocks.requirePermission).toHaveBeenCalledWith(
        'platform.tenants.manage',
      );

      expect(mocks.db.transaction).toHaveBeenCalledOnce();

      expect(mocks.tx.insert).toHaveBeenCalledWith(tenants);
      expect(mocks.tx.insert).toHaveBeenCalledWith(tenantBranding);
      expect(mocks.tx.insert).toHaveBeenCalledWith(auditLogs);
    });

    it('trims the name and normalises the slug', async () => {
      const { tenantValues } = setupTransaction();

      await createTenant({
        name: '  Test Workshop  ',
        slug: '  TEST-WORKSHOP  ',
      });

      expect(tenantValues).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Workshop',
          slug: 'test-workshop',
        }),
      );
    });

    it('creates a tenant with a legal name', async () => {
      const { tenantValues } = setupTransaction();

      await createTenant({
        name: 'Second Workshop',
        slug: 'second-workshop',
        legalName: 'Second Workshop Pty Ltd',
      });

      expect(tenantValues).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Second Workshop',
          slug: 'second-workshop',
          legalName: 'Second Workshop Pty Ltd',
        }),
      );
    });

    it('rejects an empty tenant name', async () => {
      await expect(
        createTenant({
          name: '   ',
          slug: 'test-workshop',
        }),
      ).rejects.toThrow('Tenant name and slug are required.');

      expect(mocks.db.transaction).not.toHaveBeenCalled();
    });

    it('rejects an empty tenant slug', async () => {
      await expect(
        createTenant({
          name: 'Test Workshop',
          slug: '   ',
        }),
      ).rejects.toThrow('Tenant name and slug are required.');

      expect(mocks.db.transaction).not.toHaveBeenCalled();
    });

    it('does not create a tenant when permission is denied', async () => {
      mocks.requirePermission.mockRejectedValueOnce(
        new Error('Forbidden.'),
      );

      await expect(
        createTenant({
          name: 'Unauthorised Workshop',
          slug: 'unauthorised-workshop',
        }),
      ).rejects.toThrow('Forbidden.');

      expect(mocks.db.transaction).not.toHaveBeenCalled();
      expect(mocks.tx.insert).not.toHaveBeenCalled();
    });

    it('propagates a database duplicate-slug error', async () => {
      const duplicateError = Object.assign(
        new Error('Duplicate slug'),
        {
          code: '23505',
        },
      );

      mocks.db.transaction.mockRejectedValueOnce(duplicateError);

      await expect(
        createTenant({
          name: 'Duplicate Workshop',
          slug: 'test-workshop',
        }),
      ).rejects.toMatchObject({
        code: '23505',
      });
    });
  });

  describe('changeTenantLifecycle', () => {
    it('suspends an active tenant and writes a complete audit record', async () => {
      const { auditValues } = setupTransaction();

      const result = await changeTenantLifecycle(
        mocks.selectedTenant!.id,
        'suspend',
      );

      expect(result.status).toBe('suspended');

      expect(mocks.requirePermission).toHaveBeenCalledWith(
        'platform.tenants.manage',
      );

      expect(mocks.db.transaction).toHaveBeenCalledOnce();
      expect(mocks.tx.update).toHaveBeenCalledOnce();

      expect(mocks.tx.insert).toHaveBeenCalledWith(auditLogs);

      expect(auditValues).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: mocks.selectedTenant!.id,
          actorUserId: null,
          action: 'SUSPEND',
          entityType: 'tenant',
          entityId: mocks.selectedTenant!.id,
          previousValue: {
            status: 'active',
          },
          newValue: {
            status: 'suspended',
          },
        }),
      );
    });

    it('activates a suspended tenant and writes a complete audit record', async () => {
      const { auditValues } = setupTransaction();

      mocks.selectedTenant = {
        ...mocks.selectedTenant!,
        status: 'suspended',
      };

      mocks.updatedTenant = {
        ...mocks.updatedTenant!,
        status: 'active',
      };

      const result = await activateTenant(
        mocks.selectedTenant.id,
      );

      expect(result.status).toBe('active');

      expect(mocks.tx.update).toHaveBeenCalledOnce();
      expect(mocks.tx.insert).toHaveBeenCalledWith(auditLogs);

      expect(auditValues).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: mocks.selectedTenant.id,
          actorUserId: null,
          action: 'ACTIVATE',
          entityType: 'tenant',
          entityId: mocks.selectedTenant.id,
          previousValue: {
            status: 'suspended',
          },
          newValue: {
            status: 'active',
          },
        }),
      );
    });

    it('suspends a trial tenant', async () => {
      mocks.selectedTenant = {
        ...mocks.selectedTenant!,
        status: 'trial',
      };

      const result = await suspendTenant(
        mocks.selectedTenant.id,
      );

      expect(result.status).toBe('suspended');
    });

    it('rejects activation of an already active tenant', async () => {
      mocks.selectedTenant = {
        ...mocks.selectedTenant!,
        status: 'active',
      };

      await expect(
        activateTenant(mocks.selectedTenant.id),
      ).rejects.toThrow(
        'Cannot activate a tenant with status active.',
      );

      expect(mocks.tx.update).not.toHaveBeenCalled();
      expect(mocks.tx.insert).not.toHaveBeenCalled();
    });

    it('rejects activation of an archived tenant', async () => {
      mocks.selectedTenant = {
        ...mocks.selectedTenant!,
        status: 'archived',
      };

      await expect(
        activateTenant(mocks.selectedTenant.id),
      ).rejects.toThrow(
        'Cannot activate a tenant with status archived.',
      );

      expect(mocks.tx.update).not.toHaveBeenCalled();
      expect(mocks.tx.insert).not.toHaveBeenCalled();
    });

    it('returns not found for an unknown tenant', async () => {
      mocks.selectedTenant = null;

      await expect(
        suspendTenant(
          '00000000-0000-4000-8000-000000000099',
        ),
      ).rejects.toThrow('Tenant not found.');

      expect(mocks.tx.update).not.toHaveBeenCalled();
      expect(mocks.tx.insert).not.toHaveBeenCalled();
    });

    it('rejects an empty tenant ID', async () => {
      await expect(
        suspendTenant('   '),
      ).rejects.toThrow('A tenant ID is required.');

      expect(mocks.db.transaction).not.toHaveBeenCalled();
    });

    it('does not change status when permission is denied', async () => {
      mocks.requirePermission.mockRejectedValueOnce(
        new Error('Forbidden.'),
      );

      await expect(
        suspendTenant(mocks.selectedTenant!.id),
      ).rejects.toThrow('Forbidden.');

      expect(mocks.db.transaction).not.toHaveBeenCalled();
      expect(mocks.tx.update).not.toHaveBeenCalled();
      expect(mocks.tx.insert).not.toHaveBeenCalled();
    });

    it('does not audit when a concurrent status change prevents the update', async () => {
      mocks.updatedTenant = null;

      await expect(
        suspendTenant(mocks.selectedTenant!.id),
      ).rejects.toThrow(
        'Tenant status changed before this action could be completed.',
      );

      expect(mocks.tx.update).toHaveBeenCalledOnce();
      expect(mocks.tx.insert).not.toHaveBeenCalled();
    });
  });
});

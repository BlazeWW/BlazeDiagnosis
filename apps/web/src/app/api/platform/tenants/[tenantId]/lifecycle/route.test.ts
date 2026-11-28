
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),

  auditValues: [] as Record<string, unknown>[],

  db: {
    transaction: vi.fn(),
  },

  tx: {
    select: vi.fn(),
    update: vi.fn(),
    insert: vi.fn(),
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
  TenantAccessError: class TenantAccessError extends Error {
    constructor(message = 'Forbidden') {
      super(message);
      this.name = 'TenantAccessError';
    }
  },
  requirePermission: mocks.requirePermission,
}));

import { TenantAccessError } from '@/lib/authorization/guards';
import { PATCH } from './route';

const tenantId = '00000000-0000-4000-8000-000000000010';

function createRequest(body: unknown) {
  return new NextRequest(
    `http://localhost:3000/api/platform/tenants/${tenantId}/lifecycle`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  );
}

function createContext(id = tenantId) {
  return {
    params: Promise.resolve({
      tenantId: id,
    }),
  };
}

function setupTransaction() {
  const selectLimit = vi.fn().mockImplementation(async () => {
    return mocks.selectedTenant ? [mocks.selectedTenant] : [];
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
    return mocks.updatedTenant ? [mocks.updatedTenant] : [];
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

  const insertValues = vi.fn().mockImplementation(
    async (values: Record<string, unknown>) => {
      mocks.auditValues.push(values);
      return undefined;
    },
  );

  mocks.tx.insert.mockReturnValue({
    values: insertValues,
  });

  mocks.db.transaction.mockImplementation(async (callback) => {
    return callback(mocks.tx);
  });
}

beforeEach(() => {
  vi.clearAllMocks();

  mocks.auditValues = [];

  mocks.selectedTenant = {
    id: tenantId,
    name: 'Test Workshop',
    slug: 'test-workshop',
    status: 'active',
  };

  mocks.updatedTenant = {
    id: tenantId,
    name: 'Test Workshop',
    slug: 'test-workshop',
    status: 'suspended',
  };

  mocks.requirePermission.mockResolvedValue({
    id: '00000000-0000-4000-8000-000000000001',
    permissions: ['platform.tenants.manage'],
  });

  setupTransaction();
});

describe('PATCH /api/platform/tenants/[tenantId]/lifecycle', () => {
  it('allows a platform admin to suspend an active tenant and writes a complete audit record', async () => {
    const request = createRequest({
      status: 'suspended',
    });

    const response = await PATCH(request, createContext());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);

    expect(mocks.requirePermission).toHaveBeenCalledWith(
      'platform.tenants.manage',
    );

    expect(mocks.db.transaction).toHaveBeenCalledOnce();
    expect(mocks.tx.update).toHaveBeenCalledOnce();
    expect(mocks.tx.insert).toHaveBeenCalledOnce();

    expect(mocks.auditValues).toHaveLength(1);

    expect(mocks.auditValues[0]).toEqual(
      expect.objectContaining({
        tenantId,
        actorUserId: '00000000-0000-4000-8000-000000000001',
        action: 'TENANT_STATUS_CHANGED',
        entityType: 'tenant',
        entityId: tenantId,
        previousValue: {
          status: 'active',
        },
        newValue: {
          status: 'suspended',
        },
      }),
    );
  });

  it.each([
    ['station manager'],
    ['customer'],
  ])(
    'rejects a %s attempting to suspend a tenant',
    async () => {
      mocks.requirePermission.mockRejectedValueOnce(
        new TenantAccessError('Missing required permission.'),
      );

      const request = createRequest({
        status: 'suspended',
      });

      const response = await PATCH(request, createContext());

      expect(response.status).toBe(403);

      expect(mocks.db.transaction).not.toHaveBeenCalled();
      expect(mocks.tx.update).not.toHaveBeenCalled();
      expect(mocks.tx.insert).not.toHaveBeenCalled();
    },
  );

  it('returns 404 when the tenant does not exist', async () => {
    mocks.selectedTenant = null;

    const request = createRequest({
      status: 'suspended',
    });

    const response = await PATCH(request, createContext());

    expect(response.status).toBe(404);
    expect(mocks.tx.update).not.toHaveBeenCalled();
    expect(mocks.tx.insert).not.toHaveBeenCalled();
  });

  it('rejects an invalid lifecycle action with 422', async () => {
    const request = createRequest({
      status: 'deleted',
    });

    const response = await PATCH(request, createContext());

    expect(response.status).toBe(422);
    expect(mocks.db.transaction).not.toHaveBeenCalled();
    expect(mocks.tx.update).not.toHaveBeenCalled();
    expect(mocks.tx.insert).not.toHaveBeenCalled();
  });

  it('rejects activating a tenant that is already active', async () => {
    mocks.selectedTenant = {
      id: tenantId,
      name: 'Test Workshop',
      slug: 'test-workshop',
      status: 'active',
    };

    const request = createRequest({
      status: 'active',
    });

    const response = await PATCH(request, createContext());

    expect(response.status).toBe(400);
    expect(mocks.tx.update).not.toHaveBeenCalled();
    expect(mocks.tx.insert).not.toHaveBeenCalled();
  });

  it('rejects activating an archived tenant', async () => {
    mocks.selectedTenant = {
      id: tenantId,
      name: 'Archived Workshop',
      slug: 'archived-workshop',
      status: 'archived',
    };

    const request = createRequest({
      status: 'active',
    });

    const response = await PATCH(request, createContext());

    expect(response.status).toBe(400);
    expect(mocks.tx.update).not.toHaveBeenCalled();
    expect(mocks.tx.insert).not.toHaveBeenCalled();
  });
});


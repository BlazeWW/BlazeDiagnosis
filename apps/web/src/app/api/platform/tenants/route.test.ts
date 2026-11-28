

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';



const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  createTenant: vi.fn(),

  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    transaction: vi.fn(),
  },
  auditValues: [] as Record<string, unknown>[],
}));

vi.mock('@/db/client', () => ({
  db: mocks.db,
}));

vi.mock('@/lib/auth/audit', () => ({
  auditTenantPermissionCheck: vi.fn(),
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

vi.mock('@/features/tenants/services/tenantService', () => ({
  createTenant: mocks.createTenant,
}));

import { TenantAccessError } from '@/lib/authorization/guards';
import { ApiRequestError } from '@/lib/api/response';
import { POST } from './route';

describe('POST /api/platform/tenants', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requirePermission.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      permissions: ['platform.tenants.manage'],
    });

    mocks.createTenant.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000010',
      name: 'Test Workshop',
      slug: 'test-workshop',
      legalName: null,
      status: 'trial',
    });
  });

  function createRequest(body: unknown) {
    return new NextRequest(
      'http://localhost:3000/api/platform/tenants',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    );
  }

  it('allows a platform admin to create a valid tenant', async () => {
    const response = await POST(
      createRequest({
        name: 'Test Workshop',
        slug: 'test-workshop',
      }),
    );

    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.requirePermission).toHaveBeenCalledWith(
      'platform.tenants.manage',
    );
    expect(mocks.createTenant).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Test Workshop',
        slug: 'test-workshop',
      }),
    );
    expect(body.success).toBe(true); 
    
  });

  it('allows creation with a legal name', async () => {
    mocks.createTenant.mockResolvedValueOnce({
      id: '00000000-0000-4000-8000-000000000011',
      name: 'Second Workshop',
      slug: 'second-workshop',
      legalName: 'Second Workshop Pty Ltd',
      status: 'trial',
    });

    const response = await POST(
      createRequest({
        name: 'Second Workshop',
        slug: 'second-workshop',
        legalName: 'Second Workshop Pty Ltd',
      }),
    );

    expect(response.status).toBe(201);
    expect(mocks.createTenant).toHaveBeenCalledWith(
      expect.objectContaining({
        legalName: 'Second Workshop Pty Ltd',
      }),
    );
  });

  it.each(['station manager', 'customer', 'supplier'])(
    'rejects a %s attempting to create a tenant',
    async () => {
      mocks.requirePermission.mockRejectedValueOnce(
        new TenantAccessError('Forbidden.'),
      );

      const response = await POST(
        createRequest({
          name: 'Unauthorised Workshop',
          slug: 'unauthorised-workshop',
        }),
      );

      expect(response.status).toBe(403);
      expect(mocks.createTenant).not.toHaveBeenCalled();
      expect(mocks.db.transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects a missing tenant name with 422', async () => {
    const response = await POST(
      createRequest({
        slug: 'missing-name',
      }),
    );

    expect(response.status).toBe(422);
    expect(mocks.createTenant).not.toHaveBeenCalled();
  });

  it('rejects an invalid slug with 422', async () => {
    const response = await POST(
      createRequest({
        name: 'Invalid Workshop',
        slug: 'Invalid Slug With Spaces!',
      }),
    );

    expect(response.status).toBe(422);
    expect(mocks.createTenant).not.toHaveBeenCalled();
  });

  it('returns 409 when the service reports a duplicate slug', async () => {
    mocks.createTenant.mockRejectedValueOnce(
      new ApiRequestError(
        'CONFLICT',
        409,
        'A tenant with this slug already exists.',
      ),
    );

    const response = await POST(
      createRequest({
        name: 'Duplicate Workshop',
        slug: 'test-workshop',
      }),
    );

    expect(response.status).toBe(409);
  });
});

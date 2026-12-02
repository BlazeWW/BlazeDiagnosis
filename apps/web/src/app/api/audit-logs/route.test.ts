
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mocks, MockTenantAccessError } = vi.hoisted(() => {
  class MockTenantAccessError extends Error {
    constructor(message = 'Forbidden.') {
      super(message);
      this.name = 'TenantAccessError';
    }
  }

  return {
    MockTenantAccessError,
    mocks: {
      getCurrentUser: vi.fn(),
      requireTenantContext: vi.fn(),
      requireTenantPermission: vi.fn(),
      searchAuditLogs: vi.fn(),
    },
  };
});

vi.mock('@/lib/auth/session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/lib/tenancy/tenantContext', () => ({
  requireTenantContext: mocks.requireTenantContext,
}));

vi.mock('@/lib/authorization/guards', () => ({
  TenantAccessError: MockTenantAccessError,
  requireTenantPermission: mocks.requireTenantPermission,
}));

vi.mock('@/features/audit/services/auditService', () => ({
  searchAuditLogs: mocks.searchAuditLogs,
}));

import { GET } from './route';

const tenantId = '00000000-0000-4000-8000-000000000010';

const authenticatedUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'admin@example.com',
  activeTenantId: tenantId,
  tenantRole: 'site_manager',
  permissions: ['audit.read'],
  tenantMemberships: [],
};

const emptyAuditResult = {
  logs: [],
  pagination: {
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  },
};

describe('GET /api/audit-logs', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.getCurrentUser.mockResolvedValue(authenticatedUser);

    mocks.requireTenantContext.mockResolvedValue({
      tenantId,
      source: 'session',
    });

    mocks.requireTenantPermission.mockResolvedValue(authenticatedUser);

    mocks.searchAuditLogs.mockResolvedValue({
      logs: [
        {
          id: 'audit-1',
          tenantId,
          actorUserId: authenticatedUser.id,
          action: 'customer.updated',
          entityType: 'customer',
          entityId: '00000000-0000-4000-8000-000000000020',
          createdAt: new Date('2026-12-01T10:00:00.000Z'),
        },
      ],
      pagination: {
        page: 1,
        pageSize: 20,
        total: 1,
        totalPages: 1,
      },
    });
  });

  it('returns tenant-scoped audit logs', async () => {
    const response = await GET(
      new Request('http://localhost/api/audit-logs'),
    );

    expect(response.status).toBe(200);

    expect(mocks.requireTenantContext).toHaveBeenCalledTimes(1);

    expect(mocks.requireTenantPermission).toHaveBeenCalledWith(
      tenantId,
      'audit.read',
    );

    expect(mocks.searchAuditLogs).toHaveBeenCalledWith(
      {
        type: 'tenant',
        tenantId,
      },
      expect.objectContaining({
        page: 1,
        pageSize: 20,
      }),
    );

    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.data.logs).toHaveLength(1);
  });

  it('returns 401 when no authenticated user exists', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const response = await GET(
      new Request('http://localhost/api/audit-logs'),
    );

    expect(response.status).toBe(401);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
  });

  it('returns 401 when authentication validation throws', async () => {
    mocks.getCurrentUser.mockRejectedValue(
      new Error('Invalid authentication token.'),
    );

    const response = await GET(
      new Request('http://localhost/api/audit-logs'),
    );

    expect(response.status).toBe(401);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
  });

  it('returns 403 when the tenant administrator has no selected tenant', async () => {
    mocks.getCurrentUser.mockResolvedValue({
      ...authenticatedUser,
      activeTenantId: null,
    });

    const response = await GET(
      new Request('http://localhost/api/audit-logs'),
    );

    expect(response.status).toBe(403);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
  });

  it('returns 403 when the tenant permission check denies access', async () => {
    mocks.requireTenantPermission.mockRejectedValue(
      new MockTenantAccessError('Forbidden.'),
    );

    const response = await GET(
      new Request('http://localhost/api/audit-logs'),
    );

    expect(response.status).toBe(403);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
  });

  it('allows platform administrators to view audit logs across tenants', async () => {
    mocks.getCurrentUser.mockResolvedValue({
      ...authenticatedUser,
      activeTenantId: null,
      permissions: [
        'audit.read',
        'platform.tenants.manage',
      ],
    });

    mocks.searchAuditLogs.mockResolvedValue(emptyAuditResult);

    const response = await GET(
      new Request('http://localhost/api/audit-logs'),
    );

    expect(response.status).toBe(200);

    expect(mocks.requireTenantContext).not.toHaveBeenCalled();
    expect(mocks.requireTenantPermission).not.toHaveBeenCalled();

    expect(mocks.searchAuditLogs).toHaveBeenCalledWith(
      { type: 'all' },
      expect.objectContaining({
        page: 1,
        pageSize: 20,
      }),
    );
  });

  it('allows platform administrators to view all tenants without an active tenant selection', async () => {
    mocks.getCurrentUser.mockResolvedValue({
      ...authenticatedUser,
      activeTenantId: null,
      permissions: [
        'audit.read',
        'platform.tenants.manage',
      ],
    });

    mocks.searchAuditLogs.mockResolvedValue({
      logs: [
        {
          id: 'audit-1',
          tenantId: 'tenant-one',
          actorUserId: authenticatedUser.id,
          action: 'customer.created',
          entityType: 'customer',
          entityId: 'customer-one',
          createdAt: new Date('2026-12-01T10:00:00.000Z'),
        },
        {
          id: 'audit-2',
          tenantId: 'tenant-two',
          actorUserId: authenticatedUser.id,
          action: 'invoice.created',
          entityType: 'invoice',
          entityId: 'invoice-two',
          createdAt: new Date('2026-12-01T11:00:00.000Z'),
        },
      ],
      pagination: {
        page: 1,
        pageSize: 20,
        total: 2,
        totalPages: 1,
      },
    });

    const response = await GET(
      new Request('http://localhost/api/audit-logs'),
    );

    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.logs).toHaveLength(2);
    expect(body.data.logs[0].tenantId).toBe('tenant-one');
    expect(body.data.logs[1].tenantId).toBe('tenant-two');

    expect(mocks.searchAuditLogs).toHaveBeenCalledWith(
      { type: 'all' },
      expect.any(Object),
    );
  });

  it('denies platform administrators without audit.read', async () => {
    mocks.getCurrentUser.mockResolvedValue({
      ...authenticatedUser,
      activeTenantId: null,
      permissions: ['platform.tenants.manage'],
    });

    const response = await GET(
      new Request('http://localhost/api/audit-logs'),
    );

    expect(response.status).toBe(403);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
    expect(mocks.requireTenantContext).not.toHaveBeenCalled();
  });

  it('rejects a client-supplied tenantId', async () => {
    const response = await GET(
      new Request(
        'http://localhost/api/audit-logs?tenantId=another-tenant',
      ),
    );

    expect(response.status).toBe(422);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
  });

  it('rejects duplicate query parameters', async () => {
    const response = await GET(
      new Request(
        'http://localhost/api/audit-logs?page=1&page=2',
      ),
    );

    expect(response.status).toBe(400);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
  });

  it('rejects malformed actor IDs', async () => {
    const response = await GET(
      new Request(
        'http://localhost/api/audit-logs?actorUserId=not-a-uuid',
      ),
    );

    expect(response.status).toBe(422);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
  });

  it('rejects a reversed date range', async () => {
    const response = await GET(
      new Request(
        'http://localhost/api/audit-logs?from=2026-12-02T00:00:00Z&to=2026-12-01T00:00:00Z',
      ),
    );

    expect(response.status).toBe(422);
    expect(mocks.searchAuditLogs).not.toHaveBeenCalled();
  });

  it('passes valid filters and pagination to the tenant-scoped service', async () => {
    const response = await GET(
      new Request(
        'http://localhost/api/audit-logs?action=customer.updated&entityType=customer&page=2&pageSize=10',
      ),
    );

    expect(response.status).toBe(200);

    expect(mocks.searchAuditLogs).toHaveBeenCalledWith(
      {
        type: 'tenant',
        tenantId,
      },
      expect.objectContaining({
        action: 'customer.updated',
        entityType: 'customer',
        page: 2,
        pageSize: 10,
      }),
    );
  });

  it('passes filters and pagination to the platform-wide service', async () => {
    mocks.getCurrentUser.mockResolvedValue({
      ...authenticatedUser,
      activeTenantId: null,
      permissions: [
        'audit.read',
        'platform.tenants.manage',
      ],
    });

    const response = await GET(
      new Request(
        'http://localhost/api/audit-logs?action=customer.updated&page=2&pageSize=10',
      ),
    );

    expect(response.status).toBe(200);

    expect(mocks.searchAuditLogs).toHaveBeenCalledWith(
      { type: 'all' },
      expect.objectContaining({
        action: 'customer.updated',
        page: 2,
        pageSize: 10,
      }),
    );
  });
});



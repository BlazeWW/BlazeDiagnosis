import { jsonRequest } from '@/test/apiRouteTestUtils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const tenantContextMock = vi.hoisted(() => ({
  requireTenantContext: vi.fn(),
}));
const guardsMock = vi.hoisted(() => ({
  requireTenantPermission: vi.fn(),
  TenantAccessError: class TenantAccessError extends Error {},
}));
const dbMock = vi.hoisted(() => ({
  insert: vi.fn(),
  select: vi.fn(),
}));

vi.mock('@/lib/tenancy/tenantContext', () => tenantContextMock);
vi.mock('@/lib/authorization/guards', () => guardsMock);
vi.mock('@/db/client', () => ({ db: dbMock }));

import { GET, POST } from './route';

describe('BD-062: /api/parts-requests authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantContextMock.requireTenantContext.mockResolvedValue({
      tenantId: 'tenant-1',
    });
  });

  it('rejects GET when caller lacks parts.request permission', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission: parts.request'),
    );

    const response = await GET();

    expect(response.status).toBe(403);
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it('rejects POST when caller lacks parts.request permission', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission: parts.request'),
    );

    const response = await POST(
      jsonRequest('http://localhost/api/parts-requests', {
        name: 'Oil filter',
        partNumber: 'OF-123',
      }),
    );

    expect(response.status).toBe(403);
    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it('allows GET when caller has parts.request permission', async () => {
    guardsMock.requireTenantPermission.mockResolvedValueOnce(undefined);
    dbMock.select.mockReturnValueOnce({
      from: vi.fn(() => ({
        where: vi.fn(() =>
          Promise.resolve([{ id: 'part-1', name: 'Oil filter' }]),
        ),
      })),
    });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(guardsMock.requireTenantPermission).toHaveBeenCalledWith(
      'tenant-1',
      'parts.request',
    );
  });
});
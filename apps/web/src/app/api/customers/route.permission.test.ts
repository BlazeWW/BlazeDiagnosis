import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonRequest } from '@/test/apiRouteTestUtils';

const tenantContextMock = vi.hoisted(() => ({
  requireTenantContext: vi.fn(),
}));
const guardsMock = vi.hoisted(() => ({
  requireTenantPermission: vi.fn(),
  TenantAccessError: class TenantAccessError extends Error {},
}));
const customerServiceMock = vi.hoisted(() => ({
  createCustomer: vi.fn(),
  searchCustomers: vi.fn(),
}));

vi.mock('@/lib/tenancy/tenantContext', () => tenantContextMock);
vi.mock('@/lib/authorization/guards', () => guardsMock);
vi.mock('@/features/customers/services/customerService', () => customerServiceMock);

import { GET, POST } from './route';

describe('BD-060: /api/customers authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantContextMock.requireTenantContext.mockResolvedValue({ tenantId: 'tenant-1' });
  });

  it('rejects GET when caller lacks customers.read permission', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission: customers.read'),
    );

    const response = await GET(new Request('http://localhost/api/customers'));

    expect(response.status).toBe(403);
    expect(customerServiceMock.searchCustomers).not.toHaveBeenCalled();
  });

  it('rejects POST when caller lacks customers.write permission', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission: customers.write'),
    );

    const response = await POST(
      jsonRequest('http://localhost/api/customers', {
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
      }),
    );

    expect(response.status).toBe(403);
    expect(customerServiceMock.createCustomer).not.toHaveBeenCalled();
  });

  it('calls requireTenantPermission with customers.read on GET', async () => {
    guardsMock.requireTenantPermission.mockResolvedValueOnce(undefined);
    customerServiceMock.searchCustomers.mockResolvedValueOnce([]);

    await GET(new Request('http://localhost/api/customers'));

    expect(guardsMock.requireTenantPermission).toHaveBeenCalledWith(
      'tenant-1',
      'customers.read',
    );
  });
});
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
  deleteCustomer: vi.fn(),
  getCustomerById: vi.fn(),
  updateCustomer: vi.fn(),
}));

vi.mock('@/lib/tenancy/tenantContext', () => tenantContextMock);
vi.mock('@/lib/authorization/guards', () => guardsMock);
vi.mock('@/features/customers/services/customerService', () => customerServiceMock);

import { GET, PATCH, DELETE } from './route';

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const CUSTOMER_ID = '11111111-1111-4111-8111-111111111111';

describe('BD-060: /api/customers/[id] authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantContextMock.requireTenantContext.mockResolvedValue({ tenantId: 'tenant-1' });
  });

  it('rejects GET without customers.read', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission'),
    );

    const response = await GET(
      new Request(`http://localhost/api/customers/${CUSTOMER_ID}`),
      ctx(CUSTOMER_ID),
    );

    expect(response.status).toBe(403);
    expect(customerServiceMock.getCustomerById).not.toHaveBeenCalled();
  });

  it('rejects PATCH without customers.write', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission'),
    );

    const response = await PATCH(
      jsonRequest(`http://localhost/api/customers/${CUSTOMER_ID}`, { firstName: 'X' }),
      ctx(CUSTOMER_ID),
    );

    expect(response.status).toBe(403);
    expect(customerServiceMock.updateCustomer).not.toHaveBeenCalled();
  });

  it('rejects DELETE without customers.write', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission'),
    );

    const response = await DELETE(
      new Request(`http://localhost/api/customers/${CUSTOMER_ID}`, { method: 'DELETE' }),
      ctx(CUSTOMER_ID),
    );

    expect(response.status).toBe(403);
    expect(customerServiceMock.deleteCustomer).not.toHaveBeenCalled();
  });
});
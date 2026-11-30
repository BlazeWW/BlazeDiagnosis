import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonRequest } from '@/test/apiRouteTestUtils';

const tenantContextMock = vi.hoisted(() => ({
  requireTenantContext: vi.fn(),
}));
const guardsMock = vi.hoisted(() => ({
  requireTenantPermission: vi.fn(),
  TenantAccessError: class TenantAccessError extends Error {},
}));
const quoteServiceMock = vi.hoisted(() => ({
  addQuoteLineItem: vi.fn(),
  createQuoteFromJobCard: vi.fn(),
  getQuotes: vi.fn(),
}));

vi.mock('@/lib/tenancy/tenantContext', () => tenantContextMock);
vi.mock('@/lib/authorization/guards', () => guardsMock);
vi.mock('@/features/quotes', () => quoteServiceMock);

import { GET, POST } from './route';

describe('BD-060: /api/quotes authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantContextMock.requireTenantContext.mockResolvedValue({ tenantId: 'tenant-1' });
  });

  it('rejects GET when caller lacks quotes.create permission', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission: quotes.create'),
    );

    const response = await GET();

    expect(response.status).toBe(403);
    expect(quoteServiceMock.getQuotes).not.toHaveBeenCalled();
  });

  it('rejects POST when caller lacks quotes.create permission', async () => {
    guardsMock.requireTenantPermission.mockRejectedValueOnce(
      new guardsMock.TenantAccessError('Missing permission: quotes.create'),
    );

    const response = await POST(
      jsonRequest('http://localhost/api/quotes', {
        customerId: 'customer-1',
        jobCardId: 'job-1',
        lineItems: [],
      }),
    );

    expect(response.status).toBe(403);
    expect(quoteServiceMock.createQuoteFromJobCard).not.toHaveBeenCalled();
  });

  it('calls requireTenantPermission with quotes.create on GET', async () => {
    guardsMock.requireTenantPermission.mockResolvedValueOnce(undefined);
    quoteServiceMock.getQuotes.mockResolvedValueOnce([]);

    await GET();

    expect(guardsMock.requireTenantPermission).toHaveBeenCalledWith(
      'tenant-1',
      'quotes.create',
    );
  });
});
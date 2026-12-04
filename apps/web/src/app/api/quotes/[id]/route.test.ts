
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  jsonRequest,
  readJson,
  routeContext,
} from '@/test/apiRouteTestUtils';

const tenantContextMock = vi.hoisted(() => ({
  requireTenantContext: vi.fn(),
}));

const quoteServiceMock = vi.hoisted(() => ({
  getQuoteWithItems: vi.fn(),
  updateQuoteDraft: vi.fn(),
}));

vi.mock('@/lib/tenancy/tenantContext', () => tenantContextMock);
vi.mock('@/features/quotes', () => quoteServiceMock);

vi.mock('@/lib/authorization/guards', () => ({
  TenantAccessError: class TenantAccessError extends Error {
    constructor(message = 'Tenant access denied.') {
      super(message);
      this.name = 'TenantAccessError';
    }
  },
}));

import { TenantAccessError } from '@/lib/authorization/guards';
import { GET, PUT } from './route';

describe('/api/quotes/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    tenantContextMock.requireTenantContext.mockResolvedValue({
      tenantId: 'tenant-1',
    });
  });

  it('returns forbidden when tenant access is denied', async () => {
    tenantContextMock.requireTenantContext.mockRejectedValue(
      new TenantAccessError(),
    );

    const response = await GET(
      new Request('http://localhost/api/quotes/quote-1'),
      routeContext({ id: 'quote-1' }),
    );

    expect(response.status).toBe(403);

    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: 'FORBIDDEN' },
      success: false,
    });
  });

  it('returns not found when the quote does not exist', async () => {
    quoteServiceMock.getQuoteWithItems.mockResolvedValue(null);

    const response = await GET(
      new Request('http://localhost/api/quotes/missing'),
      routeContext({ id: 'missing' }),
    );

    expect(response.status).toBe(404);

    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: 'NOT_FOUND' },
      success: false,
    });
  });

  it('updates a draft quote', async () => {
    quoteServiceMock.updateQuoteDraft.mockResolvedValue({
      id: 'quote-1',
      status: 'draft',
      lineItems: [
        {
          description: 'Brake pads',
          quantity: 1,
          unitPrice: 950,
          type: 'part',
        },
      ],
    });

    const response = await PUT(
      jsonRequest(
        'http://localhost/api/quotes/quote-1',
        {
          jobCardId: 'job-1',
          customerId: 'customer-1',
          lineItems: [
            {
              description: 'Brake pads',
              quantity: 1,
              unitPrice: 950,
              type: 'part',
            },
          ],
        },
        { method: 'PUT' },
      ),
      routeContext({ id: 'quote-1' }),
    );

    expect(response.status).toBe(200);

    expect(quoteServiceMock.updateQuoteDraft).toHaveBeenCalledWith(
      'tenant-1',
      'quote-1',
      {
        jobCardId: 'job-1',
        customerId: 'customer-1',
        lineItems: [
          {
            description: 'Brake pads',
            quantity: 1,
            unitPrice: 950,
            type: 'part',
          },
        ],
      },
    );

    await expect(readJson(response)).resolves.toMatchObject({
      data: {
        quote: {
          id: 'quote-1',
          status: 'draft',
        },
      },
      success: true,
    });
  });

  it('rejects invalid update payloads', async () => {
    const response = await PUT(
      jsonRequest(
        'http://localhost/api/quotes/quote-1',
        {
          jobCardId: 'job-1',
          customerId: 'customer-1',
          lineItems: [
            {
              description: '',
              quantity: -1,
              unitPrice: 950,
              type: 'part',
            },
          ],
        },
        { method: 'PUT' },
      ),
      routeContext({ id: 'quote-1' }),
    );

    expect(response.status).toBe(422);

    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
      success: false,
    });

    expect(quoteServiceMock.updateQuoteDraft).not.toHaveBeenCalled();
  });

  it('rejects a conflicting tenant ID', async () => {
    const response = await PUT(
      jsonRequest(
        'http://localhost/api/quotes/quote-1',
        {
          tenantId: 'tenant-2',
          jobCardId: 'job-1',
          customerId: 'customer-1',
          lineItems: [],
        },
        { method: 'PUT' },
      ),
      routeContext({ id: 'quote-1' }),
    );

    expect(response.status).toBe(403);
    expect(quoteServiceMock.updateQuoteDraft).not.toHaveBeenCalled();

    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: 'FORBIDDEN' },
      success: false,
    });
  });

  it('rejects updates to quotes that are not drafts', async () => {
    quoteServiceMock.updateQuoteDraft.mockRejectedValue(
      new Error('Only draft quotes can be updated.'),
    );

    const response = await PUT(
      jsonRequest(
        'http://localhost/api/quotes/quote-1',
        {
          jobCardId: 'job-1',
          customerId: 'customer-1',
          lineItems: [],
        },
        { method: 'PUT' },
      ),
      routeContext({ id: 'quote-1' }),
    );

    expect(response.status).toBe(409);

    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: 'CONFLICT' },
      success: false,
    });
  });

  it('returns not found when the quote cannot be updated', async () => {
    quoteServiceMock.updateQuoteDraft.mockRejectedValue(
      new Error('Quote not found.'),
    );

    const response = await PUT(
      jsonRequest(
        'http://localhost/api/quotes/quote-1',
        {
          jobCardId: 'job-1',
          customerId: 'customer-1',
          lineItems: [],
        },
        { method: 'PUT' },
      ),
      routeContext({ id: 'quote-1' }),
    );

    expect(response.status).toBe(404);
  });

  it('rejects invalid quote references', async () => {
    quoteServiceMock.updateQuoteDraft.mockRejectedValue(
      new Error('Job card not found for this tenant.'),
    );

    const response = await PUT(
      jsonRequest(
        'http://localhost/api/quotes/quote-1',
        {
          jobCardId: 'invalid-job',
          customerId: 'customer-1',
          lineItems: [],
        },
        { method: 'PUT' },
      ),
      routeContext({ id: 'quote-1' }),
    );

    expect(response.status).toBe(422);

    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
      success: false,
    });
  });
});


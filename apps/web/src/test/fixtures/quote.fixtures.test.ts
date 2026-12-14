import { describe, expect, it } from 'vitest';

import { createQuoteFixture } from './quote.fixtures';
import { TENANT_A_ID, TENANT_B_ID } from './tenant.fixtures';

describe('Quote fixtures', () => {
  it('creates a quote with valid default values', () => {
    const quote = createQuoteFixture();

    expect(quote.tenantId).toBe(TENANT_A_ID);
    expect(quote.status).toBe('draft');
    expect(quote.quoteNumber).toBe('QUO-TENANT-A-001');
    expect(quote.total).toBe('1150.00');
  });

  it('supports a different tenant and quote status through overrides', () => {
    const quote = createQuoteFixture({
      tenantId: TENANT_B_ID,
      status: 'partially_approved',
      quoteNumber: 'QUO-TENANT-B-001',
    });

    expect(quote.tenantId).toBe(TENANT_B_ID);
    expect(quote.status).toBe('partially_approved');
    expect(quote.quoteNumber).toBe('QUO-TENANT-B-001');
  });
});
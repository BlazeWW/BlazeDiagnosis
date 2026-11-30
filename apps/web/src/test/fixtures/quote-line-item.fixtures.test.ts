import { describe, expect, it } from 'vitest';

import { createQuoteLineItemFixture } from './quote-line-item.fixtures';
import { TENANT_A_ID, TENANT_B_ID } from './tenant.fixtures';

describe('Quote line-item fixtures', () => {
  it('creates a quote line item with valid default values', () => {
    const lineItem = createQuoteLineItemFixture();

    expect(lineItem.tenantId).toBe(TENANT_A_ID);
    expect(lineItem.category).toBe('labor');
    expect(lineItem.approvalStatus).toBe('pending');
    expect(lineItem.quantity).toBe('2.00');
  });

  it('supports a different tenant and category through overrides', () => {
    const lineItem = createQuoteLineItemFixture({
      tenantId: TENANT_B_ID,
      category: 'part',
      approvalStatus: 'approved',
    });

    expect(lineItem.tenantId).toBe(TENANT_B_ID);
    expect(lineItem.category).toBe('part');
    expect(lineItem.approvalStatus).toBe('approved');
  });
});
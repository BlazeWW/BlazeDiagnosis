import type { quoteLineItems } from '@/db/schema';

import { TENANT_A_ID } from './tenant.fixtures';

// Uses the actual quote line-item database structure.
export type QuoteLineItemFixture = typeof quoteLineItems.$inferSelect;

// Creates a reusable quote line-item fixture.
export function createQuoteLineItemFixture(
  overrides: Partial<QuoteLineItemFixture> = {},
): QuoteLineItemFixture {
  const now = new Date();

  return {
    id: '00000000-0000-0000-0000-000000000006',
    tenantId: TENANT_A_ID,
    quoteId: '00000000-0000-0000-0000-000000000005',
    jobCardId: '00000000-0000-0000-0000-000000000004',
    category: 'labor',
    description: 'General labour',
    quantity: '2.00',
    unitPrice: '500.00',
    taxRate: '15.00',
    discount: '0.00',
    total: '1150.00',
    approvalRequirement: 'required',
    approvalStatus: 'pending',
    dependencyGroupId: null,
    laborRuleId: null,
    sortOrder: '0.00',
    createdAt: now,
    ...overrides,
  };
}
import type { quotes } from '@/db/schema';

import { TENANT_A_ID } from './tenant.fixtures';

// Uses the actual quote database structure.
export type QuoteFixture = typeof quotes.$inferSelect;

// Creates a reusable quote fixture.
export function createQuoteFixture(
  overrides: Partial<QuoteFixture> = {},
): QuoteFixture {
  const now = new Date();

  return {
    id: '00000000-0000-0000-0000-000000000005',
    tenantId: TENANT_A_ID,
    jobCardId: '00000000-0000-0000-0000-000000000004',
    customerId: '00000000-0000-0000-0000-000000000002',
    quoteNumber: 'QUO-TENANT-A-001',
    version: '1',
    status: 'draft',
    validUntil: null,
    subtotal: '1000.00',
    taxTotal: '150.00',
    discountTotal: '0.00',
    total: '1150.00',
    sentAt: null,
    lockedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
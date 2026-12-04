
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { dbMock, authGuardMock } = vi.hoisted(() => ({
  dbMock: {
    execute: vi.fn(),
    transaction: vi.fn(),
  },
  authGuardMock: {
    requireTenantPermission: vi.fn(),
  },
}));

vi.mock('@/db/client', () => ({
  db: dbMock,
}));

vi.mock('@/lib/auth/auth-guards', () => authGuardMock);

import {
  createQuoteFromJobCard,
  getQuoteWithItems,
  updateQuoteDraft,
} from './quoteService';

import type { UpdateQuoteDraftInput } from './quoteService';

const tenantId = '11111111-1111-4111-8111-111111111111';
const quoteId = '22222222-2222-4222-8222-222222222222';
const jobCardId = '33333333-3333-4333-8333-333333333333';
const customerId = '44444444-4444-4444-8444-444444444444';

const draftInput: UpdateQuoteDraftInput = {
  jobCardId,
  customerId,
  lineItems: [
    {
      id: '55555555-5555-4555-8555-555555555555',
      description: 'Engine oil',
      quantity: 2,
      unitPrice: 100,
      type: 'part',
    },
    {
      description: 'Labour',
      quantity: 1,
      unitPrice: 250,
      type: 'labor',
    },
  ],
};

describe('quote.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    authGuardMock.requireTenantPermission.mockResolvedValue(undefined);

    dbMock.transaction.mockImplementation(async (callback) => {
      return callback({
        execute: dbMock.execute,
      });
    });
  });

  describe('createQuoteFromJobCard', () => {
    it('creates a draft quote for a valid job card and customer', async () => {
      const createdQuote = {
        id: quoteId,
        tenant_id: tenantId,
        job_card_id: jobCardId,
        customer_id: customerId,
        status: 'draft',
      };

      dbMock.execute
        .mockResolvedValueOnce({ rows: [{ id: jobCardId }] })
        .mockResolvedValueOnce({ rows: [createdQuote] });

      const result = await createQuoteFromJobCard(
        tenantId,
        jobCardId,
        customerId,
      );

      expect(result).toEqual(createdQuote);

      expect(authGuardMock.requireTenantPermission).toHaveBeenCalledWith(
        tenantId,
        'quotes.create',
      );

      expect(dbMock.transaction).toHaveBeenCalledTimes(1);
      expect(dbMock.execute).toHaveBeenCalledTimes(2);
    });

    it('rejects a job card or customer that does not belong to the tenant', async () => {
      dbMock.execute.mockResolvedValueOnce({ rows: [] });

      await expect(
        createQuoteFromJobCard(tenantId, jobCardId, customerId),
      ).rejects.toThrow(
        'Job card or customer not found for this tenant.',
      );

      expect(dbMock.execute).toHaveBeenCalledTimes(1);
    });

    it('rejects a missing tenant ID', async () => {
      await expect(
        createQuoteFromJobCard('', jobCardId, customerId),
      ).rejects.toThrow('Tenant ID is required.');

      expect(dbMock.transaction).not.toHaveBeenCalled();
    });
  });

  describe('getQuoteWithItems', () => {
    it('returns a quote together with its line items', async () => {
      const quote = {
        id: quoteId,
        tenant_id: tenantId,
        status: 'draft',
      };

      const items = [
        {
          id: '55555555-5555-4555-8555-555555555555',
          description: 'Engine oil',
          quantity: '2',
        },
      ];

      dbMock.execute
        .mockResolvedValueOnce({ rows: [quote] })
        .mockResolvedValueOnce({ rows: items });

      const result = await getQuoteWithItems(tenantId, quoteId);

      expect(result).toEqual({
        ...quote,
        items,
      });

      expect(authGuardMock.requireTenantPermission).toHaveBeenCalledWith(
        tenantId,
        'quotes.view',
      );

      expect(dbMock.execute).toHaveBeenCalledTimes(2);
    });

    it('returns null when the quote is not found for the tenant', async () => {
      dbMock.execute.mockResolvedValueOnce({ rows: [] });

      const result = await getQuoteWithItems(tenantId, quoteId);

      expect(result).toBeNull();
      expect(dbMock.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateQuoteDraft', () => {
    it('updates an existing draft and persists its line items', async () => {
      const existingItemId =
        '55555555-5555-4555-8555-555555555555';

      const updatedQuote = {
        id: quoteId,
        tenant_id: tenantId,
        status: 'draft',
      };

      const updatedItems = [
        {
          id: existingItemId,
          description: 'Engine oil',
          quantity: '2',
          unit_price: '100.00',
        },
        {
          id: '66666666-6666-4666-8666-666666666666',
          description: 'Labour',
          quantity: '1',
          unit_price: '250.00',
        },
      ];

      dbMock.execute
        // 1. Lock and retrieve the quote.
        .mockResolvedValueOnce({
          rows: [{ id: quoteId, status: 'draft' }],
        })
        // 2. Validate job card and customer.
        .mockResolvedValueOnce({ rows: [{ id: jobCardId }] })
        // 3. Retrieve existing line-item IDs.
        .mockResolvedValueOnce({ rows: [{ id: existingItemId }] })
        // 4. Update quote references.
        .mockResolvedValueOnce({ rows: [] })
        // 5. Update existing line item.
        .mockResolvedValueOnce({ rows: [] })
        // 6. Insert new line item.
        .mockResolvedValueOnce({ rows: [] })
        // 7. Retrieve items for total calculation.
        .mockResolvedValueOnce({
          rows: [
            {
              quantity: '2',
              unit_price: '100.00',
              discount: '0',
              tax_rate: '15',
            },
            {
              quantity: '1',
              unit_price: '250.00',
              discount: '0',
              tax_rate: '15',
            },
          ],
        })
        // 8. Update quote totals.
        .mockResolvedValueOnce({ rows: [] })
        // 9. Retrieve updated quote.
        .mockResolvedValueOnce({ rows: [updatedQuote] })
        // 10. Retrieve updated line items.
        .mockResolvedValueOnce({ rows: updatedItems });

      const result = await updateQuoteDraft(
        tenantId,
        quoteId,
        draftInput,
      );

      expect(result).toEqual({
        ...updatedQuote,
        items: updatedItems,
      });

      expect(authGuardMock.requireTenantPermission).toHaveBeenCalledWith(
        tenantId,
        'quotes.update',
      );

      expect(dbMock.transaction).toHaveBeenCalledTimes(1);
      expect(dbMock.execute).toHaveBeenCalledTimes(10);
    });

    it('rejects a quote that does not exist for the tenant', async () => {
      dbMock.execute.mockResolvedValueOnce({ rows: [] });

      await expect(
        updateQuoteDraft(tenantId, quoteId, draftInput),
      ).rejects.toThrow('Quote not found.');
    });

    it('rejects updates to quotes that are no longer drafts', async () => {
      dbMock.execute.mockResolvedValueOnce({
        rows: [{ id: quoteId, status: 'sent' }],
      });

      await expect(
        updateQuoteDraft(tenantId, quoteId, draftInput),
      ).rejects.toThrow('Only draft quotes can be updated.');
    });

    it('rejects invalid job card and customer references', async () => {
      dbMock.execute
        .mockResolvedValueOnce({
          rows: [{ id: quoteId, status: 'draft' }],
        })
        .mockResolvedValueOnce({ rows: [] });

      await expect(
        updateQuoteDraft(tenantId, quoteId, draftInput),
      ).rejects.toThrow(
        'Job card or customer not found for this tenant.',
      );
    });

    it('rejects line-item IDs belonging to another quote', async () => {
      dbMock.execute
        .mockResolvedValueOnce({
          rows: [{ id: quoteId, status: 'draft' }],
        })
        .mockResolvedValueOnce({ rows: [{ id: jobCardId }] })
        .mockResolvedValueOnce({ rows: [] });

      await expect(
        updateQuoteDraft(tenantId, quoteId, draftInput),
      ).rejects.toThrow(
        'A submitted line item does not belong to this quote.',
      );
    });

    it('rejects duplicate line-item IDs', async () => {
      const duplicateInput: UpdateQuoteDraftInput = {
        ...draftInput,
        lineItems: [
          draftInput.lineItems[0],
          {
            ...draftInput.lineItems[0],
            description: 'Duplicate item',
          },
        ],
      };

      await expect(
        updateQuoteDraft(tenantId, quoteId, duplicateInput),
      ).rejects.toThrow(
        'Duplicate quote line item IDs are not allowed.',
      );

      expect(dbMock.transaction).not.toHaveBeenCalled();
    });

    it('rejects a line item with an invalid quantity', async () => {
      const invalidInput: UpdateQuoteDraftInput = {
        ...draftInput,
        lineItems: [
          {
            description: 'Engine oil',
            quantity: 0,
            unitPrice: 100,
            type: 'part',
          },
        ],
      };

      await expect(
        updateQuoteDraft(tenantId, quoteId, invalidInput),
      ).rejects.toThrow('Quantity must be greater than 0.');

      expect(dbMock.transaction).not.toHaveBeenCalled();
    });
  });
});

import { calculateQuoteTotals } from '@/lib/quoteTotals';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';



const { authGuardMock, dbMock } = vi.hoisted(() => ({
  authGuardMock: {
    requireTenantPermission: vi.fn(),
  },
  dbMock: {
    execute: vi.fn(),
    transaction: vi.fn(),
  },
}));

vi.mock('@/lib/auth/auth-guards', () => authGuardMock);
vi.mock('@/db/client', () => ({ db: dbMock }));

import {
  addQuoteLineItem,
  createQuoteFromJobCard,
  declineQuoteLineItem,
  getQuoteWithItems,
  lockApprovedQuote,
  recalculateQuoteTotals,
  sendQuoteToCustomer,
  updateQuoteDraft,
} from './quoteService';

// Reset mock implementations and queued responses before every test.
beforeEach(() => {
  vi.resetAllMocks();

  authGuardMock.requireTenantPermission.mockResolvedValue(undefined);

  dbMock.transaction.mockImplementation(async (callback) => {
    const tx = {
      execute: dbMock.execute,
    };

    return callback(tx);
  });
});

describe('quoteService', () => {
  describe('createQuoteFromJobCard', () => {
    
it('creates a draft quote from a job card', async () => {
  // First query: validate that the job card belongs
  // to the specified customer and tenant.
  dbMock.execute.mockResolvedValueOnce({
    rows: [{ id: 'job-1' }],
  });

  // Second query: return the newly created quote.
  dbMock.execute.mockResolvedValueOnce({
    rows: [{ id: 'quote-1', status: 'draft' }],
  });

  await expect(
    createQuoteFromJobCard('tenant-1', 'job-1', 'customer-1'),
  ).resolves.toMatchObject({
    id: 'quote-1',
    status: 'draft',
  });

  expect(authGuardMock.requireTenantPermission).toHaveBeenCalledWith(
    'tenant-1',
    'quotes.create',
  );

  expect(dbMock.transaction).toHaveBeenCalledTimes(1);
  expect(dbMock.execute).toHaveBeenCalledTimes(2);
});


    it('rejects when the tenant ID is missing', async () => {
      await expect(
        createQuoteFromJobCard('', 'job-1', 'customer-1'),
      ).rejects.toThrow('Tenant ID is required');

      expect(dbMock.execute).not.toHaveBeenCalled();
    });

    it('rejects when the job card ID is missing', async () => {
      await expect(
        createQuoteFromJobCard('tenant-1', '', 'customer-1'),
      ).rejects.toThrow('Job Card ID is required');

      expect(dbMock.execute).not.toHaveBeenCalled();
    });

    it('rejects when the customer ID is missing', async () => {
      await expect(
        createQuoteFromJobCard('tenant-1', 'job-1', ''),
      ).rejects.toThrow('Customer ID is required');

      expect(dbMock.execute).not.toHaveBeenCalled();
    });
  });

  describe('getQuoteWithItems', () => {
    it('returns a quote with its line items', async () => {
      dbMock.execute
        .mockResolvedValueOnce({
          rows: [{ id: 'quote-1', status: 'draft' }],
        })
        .mockResolvedValueOnce({
          rows: [{ id: 'line-1' }],
        });

      await expect(
        getQuoteWithItems('tenant-1', 'quote-1'),
      ).resolves.toEqual({
        id: 'quote-1',
        status: 'draft',
        items: [{ id: 'line-1' }],
      });

      expect(dbMock.execute).toHaveBeenCalledTimes(2);
    });

    it('returns null when the quote is missing', async () => {
      dbMock.execute.mockResolvedValueOnce({
        rows: [],
      });

      await expect(
        getQuoteWithItems('tenant-1', 'missing'),
      ).resolves.toBeNull();

      expect(dbMock.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateQuoteDraft', () => {
    const draftInput = {
      jobCardId: 'job-1',
      customerId: 'customer-1',
      lineItems: [
        {
          id: 'line-1',
          type: 'part' as const,
          description: 'Updated brake pads',
          quantity: 2,
          unitPrice: 100,
        },
        {
          type: 'labor' as const,
          description: 'Brake pad installation',
          quantity: 1,
          unitPrice: 50,
        },
      ],
    };

    it('updates a draft quote, replaces its line items and recalculates totals', async () => {
      dbMock.execute
        // Lock and retrieve the draft quote.
        .mockResolvedValueOnce({ rows: [{ id: 'quote-1', status: 'draft' }] })
        // Confirm the job card and customer belong to this tenant.
        .mockResolvedValueOnce({ rows: [{ id: 'job-1' }] })
        // Existing line items belonging to the quote.
        .mockResolvedValueOnce({ rows: [{ id: 'line-1' }, { id: 'line-2' }] })
        // Update quote references.
        .mockResolvedValueOnce({ rows: [] })
        // Delete the omitted line item.
        .mockResolvedValueOnce({ rows: [] })
        // Update the existing line item.
        .mockResolvedValueOnce({ rows: [] })
        // Insert the new line item.
        .mockResolvedValueOnce({ rows: [] })
        // Read lines for total recalculation.
        .mockResolvedValueOnce({
          rows: [
            { discount: '0', quantity: '2', tax_rate: '15', unit_price: '100.00' },
            { discount: '0', quantity: '1', tax_rate: '15', unit_price: '50.00' },
          ],
        })
        // Save recalculated totals.
        .mockResolvedValueOnce({ rows: [] })
        // Return the updated quote and its line items.
        .mockResolvedValueOnce({
          rows: [{ id: 'quote-1', status: 'draft', subtotal: '250.00' }],
        })
        .mockResolvedValueOnce({
          rows: [{ id: 'line-1' }, { id: 'line-3' }],
        });

      await expect(
        updateQuoteDraft('tenant-1', 'quote-1', draftInput),
      ).resolves.toMatchObject({
        id: 'quote-1',
        status: 'draft',
        items: [{ id: 'line-1' }, { id: 'line-3' }],
      });

      expect(authGuardMock.requireTenantPermission).toHaveBeenCalledWith(
        'tenant-1',
        'quotes.update',
      );
      expect(dbMock.transaction).toHaveBeenCalledTimes(1);
      expect(dbMock.execute).toHaveBeenCalledTimes(11);
    });

    it('rejects when the tenant ID is missing', async () => {
      await expect(
        updateQuoteDraft('', 'quote-1', draftInput),
      ).rejects.toThrow('Tenant ID is required.');

      expect(dbMock.execute).not.toHaveBeenCalled();
    });

    it('rejects when the quote does not exist', async () => {
      dbMock.execute.mockResolvedValueOnce({ rows: [] });

      await expect(
        updateQuoteDraft('tenant-1', 'missing', draftInput),
      ).rejects.toThrow('Quote not found.');

      expect(dbMock.execute).toHaveBeenCalledTimes(1);
    });

    it('rejects updates when the quote is not a draft', async () => {
      dbMock.execute.mockResolvedValueOnce({
        rows: [{ id: 'quote-1', status: 'sent' }],
      });

      await expect(
        updateQuoteDraft('tenant-1', 'quote-1', draftInput),
      ).rejects.toThrow('Only draft quotes can be updated.');

      expect(dbMock.execute).toHaveBeenCalledTimes(1);
    });

    it('rejects a job card or customer that does not belong to the tenant', async () => {
      dbMock.execute
        .mockResolvedValueOnce({ rows: [{ id: 'quote-1', status: 'draft' }] })
        .mockResolvedValueOnce({ rows: [] });

      await expect(
        updateQuoteDraft('tenant-1', 'quote-1', draftInput),
      ).rejects.toThrow('Job card or customer not found for this tenant.');

      expect(dbMock.execute).toHaveBeenCalledTimes(2);
    });

    it('rejects a line item that belongs to another quote', async () => {
      dbMock.execute
        .mockResolvedValueOnce({ rows: [{ id: 'quote-1', status: 'draft' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'job-1' }] })
        .mockResolvedValueOnce({ rows: [{ id: 'line-1' }] });

      const inputWithForeignLine = {
        ...draftInput,
        lineItems: [
          {
            id: 'line-from-another-quote',
            type: 'part' as const,
            description: 'Foreign line',
            quantity: 1,
            unitPrice: 25,
          },
        ],
      };

      await expect(
        updateQuoteDraft('tenant-1', 'quote-1', inputWithForeignLine),
      ).rejects.toThrow('A submitted line item does not belong to this quote.');

      expect(dbMock.execute).toHaveBeenCalledTimes(3);
    });

    it('rejects invalid quantities before making database calls', async () => {
      const invalidInput = {
        ...draftInput,
        lineItems: [
          {
            type: 'part' as const,
            description: 'Brake pads',
            quantity: 0,
            unitPrice: 100,
          },
        ],
      };

      await expect(
        updateQuoteDraft('tenant-1', 'quote-1', invalidInput),
      ).rejects.toThrow('Quantity must be greater than 0');

      expect(dbMock.execute).not.toHaveBeenCalled();
    });
  });

  describe('addQuoteLineItem', () => {
    it('adds a quote line item and recalculates totals', async () => {
      dbMock.execute
        .mockResolvedValueOnce({
          rows: [{ id: 'quote-1', status: 'draft' }],
        })
        .mockResolvedValueOnce({
          rows: [{ id: 'line-1' }],
        })
        .mockResolvedValueOnce({
          rows: [
            {
              discount: '0',
              quantity: '1',
              tax_rate: '15',
              unit_price: '950.00',
            },
          ],
        })
        .mockResolvedValueOnce({
          rows: [],
        });

      await expect(
        addQuoteLineItem('tenant-1', 'quote-1', 'job-1', {
          description: 'Brake pads',
          quantity: 1,
          type: 'part' as const,
          unitPrice: 950,
        }),
      ).resolves.toMatchObject({
        id: 'line-1',
      });

      expect(authGuardMock.requireTenantPermission).toHaveBeenCalledWith(
        'tenant-1',
        'quotes.update',
      );
      expect(dbMock.execute).toHaveBeenCalledTimes(4);
    });

    it('rejects when the quote does not exist', async () => {
      dbMock.execute.mockResolvedValueOnce({
        rows: [],
      });

      await expect(
        addQuoteLineItem('tenant-1', 'missing', 'job-1', {
          description: 'Brake pads',
          quantity: 1,
          type: 'part' as const,
          unitPrice: 950,
        }),
      ).rejects.toThrow('Quote not found.');

      expect(dbMock.execute).toHaveBeenCalledTimes(1);
    });

    it('rejects invalid quantities', async () => {
      await expect(
        addQuoteLineItem('tenant-1', 'quote-1', 'job-1', {
          description: 'Brake pads',
          quantity: 0,
          type: 'part' as const,
          unitPrice: 950,
        }),
      ).rejects.toThrow('Quantity must be greater than 0');

      expect(dbMock.execute).not.toHaveBeenCalled();
    });

    it('rejects invalid unit prices', async () => {
      await expect(
        addQuoteLineItem('tenant-1', 'quote-1', 'job-1', {
          description: 'Brake pads',
          quantity: 1,
          type: 'part' as const,
          unitPrice: 0,
        }),
      ).rejects.toThrow('Unit price must be greater than 0');

      expect(dbMock.execute).not.toHaveBeenCalled();
    });
  });

  describe('sendQuoteToCustomer', () => {
    it('prevents sending empty quotes', async () => {
      dbMock.execute
        .mockResolvedValueOnce({
          rows: [{ status: 'draft' }],
        })
        .mockResolvedValueOnce({
          rows: [],
        });

      await expect(
        sendQuoteToCustomer('tenant-1', 'quote-1'),
      ).rejects.toThrow('Cannot send a quote with no line items.');

      expect(authGuardMock.requireTenantPermission).toHaveBeenCalledWith(
        'tenant-1',
        'quotes.send',
      );
      expect(dbMock.execute).toHaveBeenCalledTimes(2);
    });
  });

  describe('lockApprovedQuote', () => {
    it('locks approved quotes when no items are pending', async () => {
      dbMock.execute
        .mockResolvedValueOnce({
          rows: [{ status: 'approved' }],
        })
        .mockResolvedValueOnce({
          rows: [{ approval_status: 'approved' }],
        })
        .mockResolvedValueOnce({
          rows: [{ id: 'quote-1', status: 'locked' }],
        });

      await expect(
        lockApprovedQuote('tenant-1', 'quote-1'),
      ).resolves.toMatchObject({
        id: 'quote-1',
        status: 'locked',
      });

      expect(authGuardMock.requireTenantPermission).toHaveBeenCalledWith(
        'tenant-1',
        'quotes.lock',
      );
      expect(dbMock.execute).toHaveBeenCalledTimes(3);
    });
  });
});

describe('BD-025: recalculateQuoteTotals', () => {
  const dialect = new PgDialect();

  function mockLines(rows: Array<Record<string, string>>) {
    dbMock.execute
      .mockResolvedValueOnce({ rows })
      .mockResolvedValueOnce({ rows: [] });
  }

  function savedTotals() {
    const updateCall = dbMock.execute.mock.calls[1][0];
    return dialect.sqlToQuery(updateCall).params.slice(0, 4);
  }

  it('adds 15% VAT to the saved line totals', async () => {
    mockLines([
      {
        discount: '0',
        quantity: '2',
        tax_rate: '15',
        unit_price: '100.00',
      },
    ]);

    await recalculateQuoteTotals('tenant-1', 'quote-1');

    expect(savedTotals()).toEqual([
      '200.00',
      '0.00',
      '30.00',
      '230.00',
    ]);
  });

  it('saves values rounded to cents (R0.10 + R0.20)', async () => {
    mockLines([
      {
        discount: '0',
        quantity: '1',
        tax_rate: '0',
        unit_price: '0.10',
      },
      {
        discount: '0',
        quantity: '1',
        tax_rate: '0',
        unit_price: '0.20',
      },
    ]);

    await recalculateQuoteTotals('tenant-1', 'quote-1');

    expect(savedTotals()[0]).toBe('0.30');
  });

  it('applies the line discount (saves R218.50)', async () => {
    mockLines([
      {
        discount: '10.00',
        quantity: '2',
        tax_rate: '15',
        total: '200.00',
        unit_price: '100.00',
      },
    ]);

    await recalculateQuoteTotals('tenant-1', 'quote-1');

    expect(savedTotals()).toContain('218.50');
  });

  it('charges no VAT on a 0% line', async () => {
    mockLines([
      {
        discount: '0',
        quantity: '1',
        tax_rate: '0',
        total: '100.00',
        unit_price: '100.00',
      },
    ]);

    await recalculateQuoteTotals('tenant-1', 'quote-1');

    expect(savedTotals()).toEqual([
      '100.00',
      '0.00',
      '0.00',
      '100.00',
    ]);
  });

  it('saves the default VAT rate and line amount on new lines', async () => {
    dbMock.execute
      .mockResolvedValueOnce({
        rows: [{ id: 'quote-1', status: 'draft' }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 'line-1' }],
      })
      .mockResolvedValueOnce({
        rows: [],
      })
      .mockResolvedValueOnce({
        rows: [],
      });

    await addQuoteLineItem('tenant-1', 'quote-1', 'job-1', {
      description: 'Brake pads',
      quantity: 2,
      type: 'part' as const,
      unitPrice: 100,
    });

    const insertValues = dialect.sqlToQuery(
      dbMock.execute.mock.calls[1][0],
    ).params;

    expect(insertValues).toContain('200.00');
    expect(insertValues).toContain(15);
  });
});

describe('BD-025: approval effects on quote totals', () => {
  const dialect = new PgDialect();

  function mockDecline() {
    dbMock.execute
      .mockResolvedValueOnce({
        rows: [
          {
            customer_id: 'customer-1',
            locked_at: null,
            status: 'sent',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ approval_status: 'declined', id: 'line-2' }],
      })
      .mockResolvedValueOnce({
        rows: [],
      })
      .mockResolvedValueOnce({
        rows: [
          { approval_status: 'approved' },
          { approval_status: 'declined' },
        ],
      })
      .mockResolvedValueOnce({
        rows: [],
      });
  }

  it('marks the quote partially approved when one of two lines is declined', async () => {
    mockDecline();

    await declineQuoteLineItem(
      'tenant-1',
      'quote-1',
      'line-2',
      'customer-1',
      'Too expensive',
    );

    const statusUpdate = dialect.sqlToQuery(
      dbMock.execute.mock.calls[4][0],
    );

    expect(statusUpdate.params[0]).toBe('partially_approved');
  });

  it('does not recalculate the quote total after a decline', async () => {
    mockDecline();

    await declineQuoteLineItem(
      'tenant-1',
      'quote-1',
      'line-2',
      'customer-1',
      'Too expensive',
    );

    expect(dbMock.execute).toHaveBeenCalledTimes(5);
  });
});

describe('BD-025: screen and server totals agree', () => {
  const dialect = new PgDialect();

  it('the server saves the same total the screen shows', async () => {
    const onScreen = calculateQuoteTotals([
      {
        approvalRequirement: 'recommended',
        category: 'part',
        description: 'Brake pads',
        discount: 10,
        id: 'line-1',
        quantity: 2,
        taxRate: 15,
        unitPrice: 100,
      },
    ]);

    expect(onScreen.total).toBe(218.5);

    dbMock.execute
      .mockResolvedValueOnce({
        rows: [
          {
            discount: '10.00',
            quantity: '2',
            tax_rate: '15',
            total: '200.00',
            unit_price: '100.00',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [],
      });

    await recalculateQuoteTotals('tenant-1', 'quote-1');

    const saved = dialect.sqlToQuery(
      dbMock.execute.mock.calls[1][0],
    ).params;

    expect(saved).toContain('218.50');
  });
});

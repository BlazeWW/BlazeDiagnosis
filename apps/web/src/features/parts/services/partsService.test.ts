import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPartsRequestDraft } from './partsService';

// 1. Mock the tenant context
const tenantContextMock = vi.hoisted(() => ({
  requireTenantContext: vi.fn(),
}));
vi.mock('@/lib/tenancy/tenantContext', () => tenantContextMock);

const permissionMock = vi.hoisted(() => ({ requireTenantPermission: vi.fn() }));
vi.mock('@/lib/authorization/guards', () => permissionMock);

// 2. Mock the database
const dbMock = vi.hoisted(() => ({
  query: {
    jobCards: {
      findFirst: vi.fn(),
    },
  },
  insert: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock('@/db/client', () => ({ db: dbMock }));

describe('partsService - createPartsRequestDraft', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantContextMock.requireTenantContext.mockResolvedValue({ tenantId: 'tenant-A' });
    permissionMock.requireTenantPermission.mockResolvedValue({ id: 'user-1' });
  });

  it('denies a request without parts permission before database access', async () => {
    permissionMock.requireTenantPermission.mockRejectedValueOnce(new Error('Forbidden'));
    await expect(createPartsRequestDraft({
      jobCardId: 'job-1', items: [{ partId: 'part-1', quantity: '1' }],
    })).rejects.toThrow('Forbidden');
    expect(permissionMock.requireTenantPermission).toHaveBeenCalledWith('tenant-A', 'parts.request');
    expect(dbMock.query.jobCards.findFirst).not.toHaveBeenCalled();
    expect(dbMock.transaction).not.toHaveBeenCalled();
  });

  it('rejects creation if the job card belongs to a different tenant', async () => {
    // DB lookup returns NULL (job card not found for tenant-A)
    dbMock.query.jobCards.findFirst.mockResolvedValueOnce(null);

    const payload = {
      jobCardId: 'job-card-from-tenant-B', 
      items: [{ partId: 'part-1', quantity: '1' }],
    };

    await expect(createPartsRequestDraft(payload)).rejects.toThrow(
      'Job card not found or unauthorized'
    );

    // Verify NO database inserts happened
    expect(dbMock.insert).not.toHaveBeenCalled();
  });
  
  it('rejects creation if quantity is invalid', async () => {
    // Job card IS found for this tenant
    dbMock.query.jobCards.findFirst.mockResolvedValueOnce({ id: 'job-1', tenantId: 'tenant-A' });

    const payload = {
      jobCardId: 'job-1',
      items: [{ partId: 'part-1', quantity: '-5' }], // Invalid negative quantity
    };

    await expect(createPartsRequestDraft(payload)).rejects.toThrow(
      'Invalid quantity'
    );
  });

  it.each(['Infinity', '1.001', '10000000000'])(
    'rejects out-of-range quantity %s before writing', async (quantity) => {
      dbMock.query.jobCards.findFirst.mockResolvedValueOnce({ id: 'job-1' });
      await expect(createPartsRequestDraft({
        jobCardId: 'job-1', items: [{ partId: 'part-1', quantity }],
      })).rejects.toThrow('Invalid quantity');
      expect(dbMock.transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects empty items and blank part identifiers', async () => {
    dbMock.query.jobCards.findFirst.mockResolvedValue({ id: 'job-1' });
    await expect(createPartsRequestDraft({ jobCardId: 'job-1', items: [] }))
      .rejects.toThrow('At least one part is required');
    await expect(createPartsRequestDraft({
      jobCardId: 'job-1', items: [{ partId: ' ', quantity: '1' }],
    })).rejects.toThrow('Invalid part');
    expect(dbMock.transaction).not.toHaveBeenCalled();
  });
    it('persists a valid parts request and line items for the correct tenant', async () => {
    // Mock the DB finding the job card
    dbMock.query.jobCards.findFirst.mockResolvedValueOnce({ id: 'job-1', tenantId: 'tenant-A' });

    // Mock the DB insert and transaction
    const mockTx = {
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 'req-123' }]),
        }),
      }),
    };
    dbMock.transaction.mockImplementationOnce(async (callback) => callback(mockTx));

    const payload = {
      jobCardId: 'job-1',
      items: [{ partId: 'part-1', quantity: '2' }],
    };

    // Call the service
    const result = await createPartsRequestDraft(payload);

    // Assert it worked
    expect(result).toEqual({ id: 'req-123' });
    expect(dbMock.transaction).toHaveBeenCalled();
    expect(mockTx.insert.mock.results[0]?.value.values).toHaveBeenCalledWith(
      expect.objectContaining({ requestedByUserId: 'user-1' }),
    );
  });
});


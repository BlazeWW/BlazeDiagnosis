import { beforeEach, describe, expect, it, vi } from 'vitest';

const authMock = vi.hoisted(() => ({ requireTenantPermission: vi.fn() }));
const dbMock = vi.hoisted(() => ({ transaction: vi.fn() }));

vi.mock('@/lib/authorization/guards', () => authMock);
vi.mock('@/db/client', () => ({ db: dbMock }));
vi.mock('./purchaseOrderService', () => ({ createPurchaseOrder: vi.fn() }));

import { createPartsRequestWithItems } from './request';

describe('createPartsRequestWithItems', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.requireTenantPermission.mockResolvedValue({ id: 'user-1' });
  });

  it('rejects invalid quantities before opening a transaction', async () => {
    await expect(createPartsRequestWithItems('tenant-1', 'job-1', [
      { partId: 'part-1', quantity: 0 },
    ])).rejects.toThrow('at least one valid item');
    expect(dbMock.transaction).not.toHaveBeenCalled();
  });

  it('rejects a job card from another tenant before inserting', async () => {
    const tx = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({ limit: vi.fn().mockResolvedValue([]) })),
        })),
      })),
      insert: vi.fn(),
    };
    dbMock.transaction.mockImplementationOnce((callback) => callback(tx));

    await expect(createPartsRequestWithItems('tenant-1', 'other-job', [
      { partId: 'part-1', quantity: 1 },
    ])).rejects.toThrow('Job card not found for this tenant.');
    expect(authMock.requireTenantPermission).toHaveBeenCalledWith('tenant-1', 'parts.request');
    expect(tx.insert).not.toHaveBeenCalled();
  });
});


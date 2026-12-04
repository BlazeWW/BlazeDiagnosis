import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createAuditLog } from '@/lib/audit';
import { requireTenantPermission } from '@/lib/authorization/guards';

import { overrideFitment } from './fitmentOverrideService';

vi.mock('@/lib/audit', () => ({
  createAuditLog: vi.fn(),
}));

vi.mock('@/lib/authorization/guards', () => ({
  requireTenantPermission: vi.fn(),
}));

describe('fitment override', () => {
  const input = {
    tenantId: 'tenant-1',
    actorUserId: 'user-1',
    originalConfidence: 'low',
    reason: 'Supplier documentation',
    partNumber: 'ABC123',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects override when permission check fails', async () => {
    vi.mocked(requireTenantPermission).mockRejectedValue(
      new Error('Forbidden'),
    );

    await expect(
      overrideFitment(input),
    ).rejects.toThrow('Forbidden');

    expect(createAuditLog).not.toHaveBeenCalled();
  });

  it('writes an audit log for successful override', async () => {
    (requireTenantPermission as any).mockResolvedValue(undefined);
    (createAuditLog as any).mockResolvedValue(undefined);

    await overrideFitment(input);

    expect(createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-1',
        action: 'fitment_override',
        entityType: 'part_fitment',
        entityId: 'ABC123',
        actorUserId: 'user-1',
        previousValue: {
          confidence: 'low',
        },
        newValue: {
          confidence: 'manual_override',
          reason: 'Supplier documentation',
        },
      }),
    );
  });

  it('returns successful override result', async () => {
    (requireTenantPermission as any).mockResolvedValue(undefined);
    (createAuditLog as any).mockResolvedValue(undefined);

    await expect(
      overrideFitment(input),
    ).resolves.toEqual({
      success: true,
      override: true,
    });
  });
});
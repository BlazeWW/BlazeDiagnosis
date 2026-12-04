import { createAuditLog } from '@/lib/audit';
import { requireTenantPermission } from '@/lib/authorization/guards';

export interface FitmentOverrideInput {
  tenantId: string;
  actorUserId: string;
  originalConfidence: string;
  reason: string;
  partNumber: string;
}

export async function overrideFitment(
  input: FitmentOverrideInput,
) {
  await requireTenantPermission(
    input.tenantId,
    'parts.approve_supplier_quote',
  );

  await createAuditLog({
    tenantId: input.tenantId,
    action: 'fitment_override',
    entityType: 'part_fitment',
    entityId: input.partNumber,
    actorUserId: input.actorUserId,
    previousValue: {
      confidence: input.originalConfidence,
    },
    newValue: {
      confidence: 'manual_override',
      reason: input.reason,
    },
    requestId: 'manual-override',
  });

  return {
    success: true,
    override: true,
  };
}
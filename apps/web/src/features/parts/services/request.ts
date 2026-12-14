import { and, eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { partsRequestItems, partsRequests } from '@/db/schema';
import { jobCards } from '@/db/schema/jobs';
import { requireTenantPermission } from '@/lib/authorization/guards';

import { createPurchaseOrder } from './purchaseOrderService';

export async function createPartsRequestWithItems(
  tenantId: string,
  jobCardId: string,
  items: Array<{ notes?: string; partId: string; quantity: number }>,
  notes?: string,
) {
  const user = await requireTenantPermission(tenantId, 'parts.request');

  if (items.length === 0 || items.some((item) =>
    !item.partId.trim() || !Number.isSafeInteger(item.quantity) || item.quantity <= 0
  )) {
    throw new Error('A parts request needs at least one valid item.');
  }

  return db.transaction(async (tx) => {
    const [jobCard] = await tx
      .select({ id: jobCards.id })
      .from(jobCards)
      .where(and(eq(jobCards.id, jobCardId), eq(jobCards.tenantId, tenantId)))
      .limit(1);
    if (!jobCard) {
      throw new Error('Job card not found for this tenant.');
    }

    const [request] = await tx
      .insert(partsRequests)
      .values({
        jobCardId,
        notes,
        requestedByUserId: user.id,
        status: 'draft',
        tenantId,
      })
      .returning();

    if (items.length > 0) {
      const itemValues: (typeof partsRequestItems.$inferInsert)[] = items.map(
        (item) => ({
          notes: item.notes ?? null,
          partName: item.partId,
          partNumber: item.partId,
          partsRequestId: request.id,
          quantity: String(item.quantity),
          tenantId,
        }),
      );

      await tx.insert(partsRequestItems).values(itemValues);
    }

    return request;
  });
}

export async function approveSupplierResponse(
  tenantId: string,
  supplierResponseId: string,
) {
  return createPurchaseOrder(tenantId, supplierResponseId);
}


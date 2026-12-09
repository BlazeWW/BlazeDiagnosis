import { and , eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { parts } from '@/db/schema/parts';
import { createPartsCatalogSchema } from '@/features/parts/schemas/partsCatalogSchema';
import {
  apiCreated,
  apiOk,
  handleApiError,
} from '@/lib/api/response';
import { requireTenantContext } from '@/lib/tenancy/tenantContext';
import { canMove } from '../../../lib/parts-request-workflow';
const routeName = '/api/parts-requests';

export async function GET() {
  try {
    const tenant = await requireTenantContext();

    const catalog = await db
      .select()
      .from(parts)
      .where(eq(parts.tenantId, tenant.tenantId));

    return apiOk({ catalog }, { meta: { count: catalog.length } });
  } catch (error) {
    return handleApiError(`GET ${routeName}`, error);
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireTenantContext();
    const input = createPartsCatalogSchema.parse(await request.json());

    const [newPart] = await db
      .insert(parts)
      .values({
        name: input.name,
        partNumber: input.partNumber,
        sku: input.sku,
        brand: input.brand,
        category: input.category,
        description: input.description,
        costPrice: input.costPrice,
        retailPrice: input.retailPrice,
        quantityOnHand: input.quantityOnHand,
        tenantId: tenant.tenantId,
      })
      .returning();

    return apiCreated({ partId: newPart.id });
  } catch (error) {
    return handleApiError(`POST ${routeName}`, error);
  }
}

export async function PATCH(request: Request) {
  try {
    const tenant = await requireTenantContext();
    const body = await request.json();
    const { id, status: nextStatus } = body;

    const [existing] = await db
      .select()
      .from(parts)
      .where(and(eq(parts.id, id), eq(parts.tenantId, tenant.tenantId)))
      .limit(1);

    if (!existing) {
      return Response.json({ error: 'Part not found' }, { status: 404 });
    }

    if (!canMove((existing as any).status, nextStatus)) {
      return Response.json(
        { error: `Cannot move from ${(existing as any).status} to ${nextStatus}` },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(parts)
      .set({ status: nextStatus } as any)
      .where(and(eq(parts.id, id), eq(parts.tenantId, tenant.tenantId)))
      .returning();

    return apiOk({ part: updated });
  } catch (error) {
    return handleApiError(`PATCH ${routeName}`, error);
  }
}
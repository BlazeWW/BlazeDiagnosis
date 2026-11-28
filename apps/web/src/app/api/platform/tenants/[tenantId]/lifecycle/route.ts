import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import { auditLogs, tenants } from '@/db/schema';
import {
  requirePermission,
} from '@/lib/authorization/guards';
import {
  ApiRequestError,
  apiOk,
  handleApiError,
} from '@/lib/api/response';

type RouteContext = {
  params: Promise<{
    tenantId: string;
  }>;
};

const tenantIdSchema = z.string().uuid();

const lifecycleSchema = z.object({
  status: z.enum(['active', 'suspended']),
});

type TenantStatus = 'trial' | 'active' | 'suspended' | 'archived';

const allowedTransitions: Record<TenantStatus, TenantStatus[]> = {
  trial: ['active', 'suspended'],
  active: ['suspended'],
  suspended: ['active'],
  archived: [],
};

function isUuid(value: string): boolean {
  return z.string().uuid().safeParse(value).success;
}

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
  try {
    // 1. Validate the tenant ID.
    const { tenantId } = await context.params;

    const parsedTenantId = tenantIdSchema.safeParse(tenantId);

    if (!parsedTenantId.success) {
      throw new ApiRequestError(
        'VALIDATION_ERROR',
        422,
        'Invalid tenant ID.',
      );
    }

    // 2. Validate the request body.
    let requestBody: unknown;

    try {
      requestBody = await request.json();
    } catch {
      throw new ApiRequestError(
        'VALIDATION_ERROR',
        422,
        'Request body must contain valid JSON.',
      );
    }

    const parsedBody = lifecycleSchema.safeParse(requestBody);

    if (!parsedBody.success) {
      throw new ApiRequestError(
        'VALIDATION_ERROR',
        422,
        'Invalid lifecycle action. Status must be active or suspended.',
      );
    }

    const requestedStatus = parsedBody.data.status;

    // 3. Check platform permission before accessing the database.
    const actor = await requirePermission('platform.tenants.manage');

    // The audit schema uses a UUID foreign key for actorUserId.
    // Auth0 subjects and development IDs are not necessarily UUIDs.
    const actorUserId = isUuid(actor.id) ? actor.id : null;

    // 4. Collect request metadata for the audit record.
    const forwardedFor = request.headers.get('x-forwarded-for');

    const ipAddress =
      forwardedFor?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      null;

    const userAgent = request.headers.get('user-agent');

    const requestId = request.headers.get('x-request-id');

    // 5. Read, validate, update and audit in one transaction.
    const updatedTenant = await db.transaction(async (tx) => {
      const [existingTenant] = await tx
        .select()
        .from(tenants)
        .where(eq(tenants.id, tenantId))
        .limit(1);

      // 6. Tenant must exist.
      if (!existingTenant) {
        throw new ApiRequestError(
          'NOT_FOUND',
          404,
          'Tenant not found.',
        );
      }

      const currentStatus = existingTenant.status as TenantStatus;

      // 7. Check whether the requested transition is allowed.
      const permittedTransitions = allowedTransitions[currentStatus];

      if (!permittedTransitions.includes(requestedStatus)) {
        throw new ApiRequestError(
          'BAD_REQUEST',
          400,
          `Cannot change tenant status from ${currentStatus} to ${requestedStatus}.`,
        );
      }

      // 8. Update only if the status has not changed since it was read.
      const [updated] = await tx
        .update(tenants)
        .set({
          status: requestedStatus,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(tenants.id, tenantId),
            eq(tenants.status, currentStatus),
          ),
        )
        .returning();

      // Another request may have changed the tenant in the meantime.
      if (!updated) {
        throw new ApiRequestError(
          'CONFLICT',
          409,
          'The tenant was changed by another request. Refresh and try again.',
        );
      }

      // 9. Record the successful lifecycle transition.
      await tx.insert(auditLogs).values({
        tenantId: updated.id,
        actorUserId,
        action: 'TENANT_STATUS_CHANGED',
        entityType: 'tenant',
        entityId: updated.id,
        previousValue: {
          status: currentStatus,
        },
        newValue: {
          status: requestedStatus,
        },
        ipAddress,
        userAgent,
        requestId,
      });

      return updated;
    });

    // 10. Return the updated tenant.
    return apiOk({
      message: `Tenant ${requestedStatus} successfully.`,
      tenant: updatedTenant,
    });
  
    
  } catch (error) {
  return handleApiError('Failed to update tenant lifecycle.', error);
}
}
  
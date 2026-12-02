
import { z } from 'zod';

import {
  searchAuditLogs,
  type AuditLogScope,
} from '@/features/audit/services/auditService';
import {
  apiError,
  apiOk,
  handleApiError,
} from '@/lib/api/response';
import {
  requireTenantPermission,
  TenantAccessError,
} from '@/lib/authorization/guards';
import { getCurrentUser } from '@/lib/auth/session';
import { requireTenantContext } from '@/lib/tenancy/tenantContext';

const routeName = '/api/audit-logs';

const auditLogQuerySchema = z
  .object({
    actorUserId: z.string().uuid().optional(),
    action: z.string().trim().min(1).max(160).optional(),
    entityType: z.string().trim().min(1).max(120).optional(),
    entityId: z.string().uuid().optional(),
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .superRefine((filters, context) => {
    if (
      filters.from &&
      filters.to &&
      new Date(filters.from) > new Date(filters.to)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['from'],
        message: 'The start date must not be after the end date.',
      });
    }
  });

export async function GET(request: Request) {
  try {
    let user;

    try {
      user = await getCurrentUser();
    } catch {
      return apiError(
        'UNAUTHORIZED',
        'Authentication required.',
        401,
      );
    }

    if (!user) {
      return apiError(
        'UNAUTHORIZED',
        'Authentication required.',
        401,
      );
    }

    // Every administrator must have explicit audit.read permission.
    if (!user.permissions.includes('audit.read')) {
      throw new TenantAccessError(
        'You do not have permission to view audit logs.',
      );
    }

    let scope: AuditLogScope;

    const isPlatformAdmin = user.permissions.includes(
      'platform.tenants.manage',
    );

    if (isPlatformAdmin) {
      // Platform administrators can view logs across all tenants.
      // They do not need an active tenant selection.
      scope = { type: 'all' };
    } else {
      // Tenant administrators must have an explicitly selected tenant.
      const tenant = await requireTenantContext();

      if (
        !user.activeTenantId ||
        user.activeTenantId !== tenant.tenantId
      ) {
        throw new TenantAccessError(
          'Select an authorised tenant before viewing audit logs.',
        );
      }

      await requireTenantPermission(
        tenant.tenantId,
        'audit.read',
      );

      scope = {
        type: 'tenant',
        tenantId: tenant.tenantId,
      };
    }

    const searchParams = new URL(request.url).searchParams;

    // Reject duplicate parameters rather than silently choosing one.
    const parameterNames = [...searchParams.keys()];
    const duplicateParameter = parameterNames.find(
      (name, index) => parameterNames.indexOf(name) !== index,
    );

    if (duplicateParameter) {
      return apiError(
        'BAD_REQUEST',
        'Duplicate query parameters are not allowed.',
        400,
      );
    }

    const input = auditLogQuerySchema.parse(
      Object.fromEntries(searchParams.entries()),
    );

    const result = await searchAuditLogs(scope, {
      actorUserId: input.actorUserId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      from: input.from ? new Date(input.from) : undefined,
      to: input.to ? new Date(input.to) : undefined,
      page: input.page,
      pageSize: input.pageSize,
    });

    return apiOk(result);
  } catch (error) {
    return handleApiError(`GET ${routeName}`, error);
  }
}


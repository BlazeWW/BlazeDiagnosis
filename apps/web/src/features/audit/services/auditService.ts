

import {
  and,
  count,
  desc,
  eq,
  gte,
  lte,
} from 'drizzle-orm';

import { db } from '@/db/client';
import { auditLogs } from '@/db/schema';

export type AuditLogFilters = {
  actorUserId?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
};

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export async function writeAuditLog(input: {
  tenantId?: string;
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  previousValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}) {
  const [auditLog] = await db
    .insert(auditLogs)
    .values(input)
    .returning();

  return auditLog;
}

export async function writeAuditEvent(input: {
  tenantId?: string;
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  previousValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}) {
  return writeAuditLog(input);
}
export type AuditLogScope =
  | {
      type: 'all';
    }
  | {
      type: 'tenant';
      tenantId: string;
    };

export async function searchAuditLogs(
  scope: AuditLogScope,
  filters: AuditLogFilters = {},
) {
  const page = Math.max(
    1,
    Math.floor(filters.page ?? DEFAULT_PAGE),
  );

  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(
      1,
      Math.floor(filters.pageSize ?? DEFAULT_PAGE_SIZE),
    ),
  );

  const conditions = [
    ...(scope.type === 'tenant'
      ? [eq(auditLogs.tenantId, scope.tenantId)]
      : []),
    ...(filters.actorUserId
      ? [eq(auditLogs.actorUserId, filters.actorUserId)]
      : []),
    ...(filters.action
      ? [eq(auditLogs.action, filters.action)]
      : []),
    ...(filters.entityType
      ? [eq(auditLogs.entityType, filters.entityType)]
      : []),
    ...(filters.entityId
      ? [eq(auditLogs.entityId, filters.entityId)]
      : []),
    ...(filters.from
      ? [gte(auditLogs.createdAt, filters.from)]
      : []),
    ...(filters.to
      ? [lte(auditLogs.createdAt, filters.to)]
      : []),
  ];

  const whereClause = conditions.length
    ? and(...conditions)
    : undefined;

  const logs = await db
    .select({
      id: auditLogs.id,
      tenantId: auditLogs.tenantId,
      actorUserId: auditLogs.actorUserId,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .where(whereClause)
    .orderBy(
      desc(auditLogs.createdAt),
      desc(auditLogs.id),
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  const [countResult] = await db
    .select({ total: count() })
    .from(auditLogs)
    .where(whereClause);

  const total = Number(countResult?.total ?? 0);

  return {
    logs,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}
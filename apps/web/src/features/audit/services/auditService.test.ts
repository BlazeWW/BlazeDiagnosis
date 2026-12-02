
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mocks } = vi.hoisted(() => ({
  mocks: {
    select: vi.fn(),
    eq: vi.fn(),
    and: vi.fn(),
    gte: vi.fn(),
    lte: vi.fn(),
    desc: vi.fn(),
    count: vi.fn(),
    auditLogs: {
      id: { name: 'id' },
      tenantId: { name: 'tenantId' },
      actorUserId: { name: 'actorUserId' },
      action: { name: 'action' },
      entityType: { name: 'entityType' },
      entityId: { name: 'entityId' },
      createdAt: { name: 'createdAt' },
    },
    db: {
      select: vi.fn(),
    },
  },
}));

vi.mock('drizzle-orm', () => ({
  and: mocks.and,
  count: mocks.count,
  desc: mocks.desc,
  eq: mocks.eq,
  gte: mocks.gte,
  lte: mocks.lte,
}));

vi.mock('@/db/client', () => ({
  db: mocks.db,
}));

vi.mock('@/db/schema', () => ({
  auditLogs: mocks.auditLogs,
}));

import { searchAuditLogs } from './auditService';

type QueryBuilder = {
  from: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  orderBy: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  offset: ReturnType<typeof vi.fn>;
  then: (
    resolve: (value: unknown) => unknown,
    reject?: (reason: unknown) => unknown,
  ) => Promise<unknown>;
};

const tenantId = 'tenant-123';

const tenantScope = {
  type: 'tenant' as const,
  tenantId,
};

const platformScope = {
  type: 'all' as const,
};

const sampleLogs = [
  {
    id: 'log-001',
    tenantId,
    actorUserId: 'user-001',
    action: 'customer.created',
    entityType: 'customer',
    entityId: 'customer-001',
    createdAt: new Date('2026-11-30T10:00:00.000Z'),
  },
  {
    id: 'log-002',
    tenantId: 'tenant-456',
    actorUserId: 'user-002',
    action: 'invoice.created',
    entityType: 'invoice',
    entityId: 'invoice-001',
    createdAt: new Date('2026-11-29T09:00:00.000Z'),
  },
];

let queryBuilders: QueryBuilder[];

function createQueryBuilder(result: unknown): QueryBuilder {
  const builder = {} as QueryBuilder;

  builder.from = vi.fn().mockReturnValue(builder);
  builder.where = vi.fn().mockReturnValue(builder);
  builder.orderBy = vi.fn().mockReturnValue(builder);
  builder.limit = vi.fn().mockReturnValue(builder);
  builder.offset = vi.fn().mockReturnValue(builder);

  // Makes the mocked query builder awaitable, like a Drizzle query.
  builder.then = (resolve, reject) =>
    Promise.resolve(result).then(resolve, reject);

  return builder;
}

function getWhereConditions(
  queryIndex = 0,
): unknown[] {
  const query = queryBuilders[queryIndex];
  const whereClause = query?.where.mock.calls[0]?.[0];

  return whereClause?.conditions ?? [];
}

function getCondition(
  operator: string,
  columnName: string,
  queryIndex = 0,
): Record<string, unknown> | undefined {
  return getWhereConditions(queryIndex).find((condition) => {
    const candidate = condition as {
      operator?: string;
      column?: { name?: string };
    };

    return (
      candidate.operator === operator &&
      candidate.column?.name === columnName
    );
  }) as Record<string, unknown> | undefined;
}

describe('searchAuditLogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    queryBuilders = [];

    mocks.eq.mockImplementation((column, value) => ({
      operator: 'eq',
      column,
      value,
    }));

    mocks.gte.mockImplementation((column, value) => ({
      operator: 'gte',
      column,
      value,
    }));

    mocks.lte.mockImplementation((column, value) => ({
      operator: 'lte',
      column,
      value,
    }));

    mocks.and.mockImplementation((...conditions) => ({
      operator: 'and',
      conditions,
    }));

    mocks.desc.mockImplementation((column) => ({
      operator: 'desc',
      column,
    }));

    mocks.count.mockReturnValue({ type: 'count' });

    mocks.db.select.mockImplementation(() => {
      const result =
        queryBuilders.length === 0
          ? sampleLogs
          : [{ total: 2 }];

      const builder = createQueryBuilder(result);

      queryBuilders.push(builder);

      return builder;
    });
  });

  it('always scopes tenant queries to the selected tenant', async () => {
    await searchAuditLogs(tenantScope);

    const tenantCondition = getCondition('eq', 'tenantId');

    expect(tenantCondition).toBeDefined();
    expect(tenantCondition?.value).toBe(tenantId);
  });

  it('does not restrict platform-wide queries to one tenant', async () => {
    await searchAuditLogs(platformScope);

    const logQuery = queryBuilders[0];

    expect(logQuery.where).toHaveBeenCalledWith(undefined);
    expect(getCondition('eq', 'tenantId')).toBeUndefined();
  });

  it('selects only the seven permitted audit log fields', async () => {
    await searchAuditLogs(tenantScope);

    const selectedFields = mocks.db.select.mock.calls[0][0];

    expect(Object.keys(selectedFields)).toEqual([
      'id',
      'tenantId',
      'actorUserId',
      'action',
      'entityType',
      'entityId',
      'createdAt',
    ]);

    expect(selectedFields).not.toHaveProperty('previousValue');
    expect(selectedFields).not.toHaveProperty('newValue');
    expect(selectedFields).not.toHaveProperty('ipAddress');
    expect(selectedFields).not.toHaveProperty('userAgent');
    expect(selectedFields).not.toHaveProperty('requestId');
  });

  it('applies the actor filter', async () => {
    await searchAuditLogs(tenantScope, {
      actorUserId: 'user-001',
    });

    const actorCondition = getCondition('eq', 'actorUserId');

    expect(actorCondition).toBeDefined();
    expect(actorCondition?.value).toBe('user-001');
  });

  it('applies the action filter', async () => {
    await searchAuditLogs(tenantScope, {
      action: 'customer.created',
    });

    const actionCondition = getCondition('eq', 'action');

    expect(actionCondition).toBeDefined();
    expect(actionCondition?.value).toBe('customer.created');
  });

  it('applies the entity type filter', async () => {
    await searchAuditLogs(tenantScope, {
      entityType: 'customer',
    });

    const entityTypeCondition = getCondition('eq', 'entityType');

    expect(entityTypeCondition).toBeDefined();
    expect(entityTypeCondition?.value).toBe('customer');
  });

  it('applies the entity ID filter', async () => {
    await searchAuditLogs(tenantScope, {
      entityId: 'customer-001',
    });

    const entityIdCondition = getCondition('eq', 'entityId');

    expect(entityIdCondition).toBeDefined();
    expect(entityIdCondition?.value).toBe('customer-001');
  });

  it('applies both from and to date filters', async () => {
    const from = new Date('2026-11-01T00:00:00.000Z');
    const to = new Date('2026-11-30T23:59:59.999Z');

    await searchAuditLogs(tenantScope, {
      from,
      to,
    });

    const fromCondition = getCondition('gte', 'createdAt');
    const toCondition = getCondition('lte', 'createdAt');

    expect(fromCondition).toBeDefined();
    expect(fromCondition?.value).toEqual(from);

    expect(toCondition).toBeDefined();
    expect(toCondition?.value).toEqual(to);
  });

  it('applies filters to platform-wide queries without adding a tenant condition', async () => {
    await searchAuditLogs(platformScope, {
      action: 'customer.created',
    });

    const actionCondition = getCondition('eq', 'action');

    expect(actionCondition).toBeDefined();
    expect(actionCondition?.value).toBe('customer.created');
    expect(getCondition('eq', 'tenantId')).toBeUndefined();
  });

  it('applies the correct pagination limit and offset', async () => {
    await searchAuditLogs(tenantScope, {
      page: 3,
      pageSize: 10,
    });

    const logQuery = queryBuilders[0];

    expect(logQuery.limit).toHaveBeenCalledWith(10);
    expect(logQuery.offset).toHaveBeenCalledWith(20);
  });

  it('never allows a page size greater than 100', async () => {
    await searchAuditLogs(tenantScope, {
      page: 1,
      pageSize: 500,
    });

    const logQuery = queryBuilders[0];

    expect(logQuery.limit).toHaveBeenCalledWith(100);
  });

  it('returns the correct total count and total pages', async () => {
    mocks.db.select
      .mockImplementationOnce(() => {
        const builder = createQueryBuilder(sampleLogs);
        queryBuilders.push(builder);
        return builder;
      })
      .mockImplementationOnce(() => {
        const builder = createQueryBuilder([{ total: 45 }]);
        queryBuilders.push(builder);
        return builder;
      });

    const result = await searchAuditLogs(tenantScope, {
      page: 2,
      pageSize: 10,
    });

    expect(result.pagination).toEqual({
      page: 2,
      pageSize: 10,
      total: 45,
      totalPages: 5,
    });

    expect(queryBuilders).toHaveLength(2);

    // The count query must use the same tenant-scoped conditions.
    const logWhereClause =
      queryBuilders[0].where.mock.calls[0]?.[0];

    const countWhereClause =
      queryBuilders[1].where.mock.calls[0]?.[0];

    expect(countWhereClause).toBe(logWhereClause);

    expect(countWhereClause.conditions).toContainEqual(
      expect.objectContaining({
        operator: 'eq',
        column: mocks.auditLogs.tenantId,
        value: tenantId,
      }),
    );
  });

  it('uses the same platform-wide scope for the count query', async () => {
    mocks.db.select
      .mockImplementationOnce(() => {
        const builder = createQueryBuilder(sampleLogs);
        queryBuilders.push(builder);
        return builder;
      })
      .mockImplementationOnce(() => {
        const builder = createQueryBuilder([{ total: 2 }]);
        queryBuilders.push(builder);
        return builder;
      });

    await searchAuditLogs(platformScope);

    expect(queryBuilders).toHaveLength(2);

    expect(queryBuilders[0].where).toHaveBeenCalledWith(undefined);
    expect(queryBuilders[1].where).toHaveBeenCalledWith(undefined);
  });

  it('returns an empty logs array and zero total when no records exist', async () => {
    mocks.db.select
      .mockImplementationOnce(() => {
        const builder = createQueryBuilder([]);
        queryBuilders.push(builder);
        return builder;
      })
      .mockImplementationOnce(() => {
        const builder = createQueryBuilder([{ total: 0 }]);
        queryBuilders.push(builder);
        return builder;
      });

    const result = await searchAuditLogs(tenantScope);

    expect(result.logs).toEqual([]);

    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0,
    });
  });
});


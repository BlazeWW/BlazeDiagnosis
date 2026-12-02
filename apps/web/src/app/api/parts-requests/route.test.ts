import { beforeEach, describe, expect, it, vi } from 'vitest';

import { jsonRequest, readJson } from '@/test/apiRouteTestUtils';

import { TenantAccessError } from '@/lib/authorization/guards';

const tenantContextMock = vi.hoisted(() => ({
  requireTenantContext: vi.fn(),
}));
const dbMock = vi.hoisted(() => ({
  insert: vi.fn(),
  select: vi.fn(),
}));

const guardsMock = vi.hoisted(() => ({
  requireTenantPermission: vi.fn(),
}));

vi.mock('@/lib/tenancy/tenantContext', () => tenantContextMock);
vi.mock('@/db/client', () => ({ db: dbMock }));
vi.mock('@/lib/authorization/guards', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/authorization/guards')>()),
  ...guardsMock,
}));

import { GET, POST } from './route';

describe('/api/parts-requests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantContextMock.requireTenantContext.mockResolvedValue({
      tenantId: 'tenant-1',
    });
    guardsMock.requireTenantPermission.mockResolvedValue(undefined);
  });

  it('returns the tenant parts catalog', async () => {
    dbMock.select.mockReturnValue({
      from: vi.fn(() => ({
        where: vi.fn(() =>
          Promise.resolve([{ id: 'part-1', name: 'Oil filter' }]),
        ),
      })),
    });

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(readJson(response)).resolves.toEqual({
      data: { catalog: [{ id: 'part-1', name: 'Oil filter' }] },
      meta: { count: 1 },
      success: true,
    });
  });

  it('creates a catalog part entry', async () => {
    dbMock.insert.mockReturnValue({
      values: vi.fn(() => ({
        returning: vi.fn(() => Promise.resolve([{ id: 'part-1' }])),
      })),
    });

    const response = await POST(
      jsonRequest('http://localhost/api/parts-requests', {
        name: 'Oil filter',
        partNumber: 'OF-123',
      }),
    );

    expect(response.status).toBe(201);
    await expect(readJson(response)).resolves.toEqual({
      data: { partId: 'part-1' },
      success: true,
    });
  });

  it('rejects invalid catalog part payloads', async () => {
    const response = await POST(
      jsonRequest('http://localhost/api/parts-requests', {
        name: '',
      }),
    );

    expect(response.status).toBe(422);
    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
      success: false,
    });
  });

  it('rejects requests when tenant access is denied', async () => {
    tenantContextMock.requireTenantContext.mockRejectedValue(
      new TenantAccessError(),
    );

    const response = await GET();

    expect(response.status).toBe(403);
    await expect(readJson(response)).resolves.toMatchObject({
      error: { code: 'FORBIDDEN' },
      success: false,
    });
  });
});
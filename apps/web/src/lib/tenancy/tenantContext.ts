
import { db } from '@/db/client';
import { tenants, tenantDomains } from '@/db/schema/tenants';
import { requireUser } from '@/lib/auth/session';
import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';

export type TenantContext = {
  tenantId: string;
  source: 'session' | 'host' | 'platform_override';
};

async function tenantExists(tenantId: string): Promise<boolean> {
  const result = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  return result.length > 0;
}

export async function resolveTenantFromRequest(): Promise<TenantContext | null> {
  const user = await requireUser().catch(() => null);

  if (user?.activeTenantId) {
    if (!(await tenantExists(user.activeTenantId))) {
      throw new Error('The selected tenant does not exist.');
    }

    return {
      tenantId: user.activeTenantId,
      source: 'session',
    };
  }

  const headerList = await headers();
  const host = headerList.get('host');

  if (!host) {
    return null;
  }

  const match = await db
    .select({ tenantId: tenantDomains.tenantId })
    .from(tenantDomains)
    .where(eq(tenantDomains.domain, host))
    .limit(1);

  if (match.length > 0) {
    const tenantId = match[0].tenantId;

    if (!(await tenantExists(tenantId))) {
      throw new Error('The domain references an invalid tenant.');
    }

    return {
      tenantId,
      source: 'host',
    };
  }

  return null;
}

export async function requireTenantContext(): Promise<TenantContext> {
  const tenant = await resolveTenantFromRequest();

  if (tenant) {
    return tenant;
  }

  if (process.env.NODE_ENV === 'development') {
    const mockTenantId = process.env.MOCK_TENANT_ID?.trim();

    if (!mockTenantId) {
      throw new Error(
        'MOCK_TENANT_ID must be configured for development.',
      );
    }

    if (!(await tenantExists(mockTenantId))) {
      throw new Error(
        'MOCK_TENANT_ID does not exist in the tenants table.',
      );
    }

    return {
      tenantId: mockTenantId,
      source: 'platform_override',
    };
  }

  throw new Error('Tenant context required.');
}

export function assertSameTenant(
  resourceTenantId: string,
  context: TenantContext,
) {
  if (resourceTenantId !== context.tenantId) {
    throw new Error('Cross-tenant access denied.');
  }
}

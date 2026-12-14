import type { tenants } from '@/db/schema';

// Shared IDs keep tenant relationships consistent across fixtures
export const TENANT_A_ID = '00000000-0000-0000-0000-000000000001';
export const TENANT_B_ID = '00000000-0000-0000-0000-000000000099';

// Uses the actual tenant database structure
export type TenantFixture = typeof tenants.$inferSelect;

// Creates a reusable tenant fixture
export function createTenantFixture(
  overrides: Partial<TenantFixture> = {},
): TenantFixture {
  const now = new Date();

  return {
    id: TENANT_A_ID,
    name: 'Tenant A',
    slug: 'tenant-a',
    legalName: null,
    status: 'trial',
    defaultLocale: 'en',
    timezone: 'Africa/Johannesburg',
    currency: 'ZAR',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
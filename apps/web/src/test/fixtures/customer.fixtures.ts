import type { customers } from '@/db/schema';

import { TENANT_A_ID } from './tenant.fixtures';

// Uses the actual customer database structure
export type CustomerFixture = typeof customers.$inferSelect;

// Creates a reusable customer fixture
export function createCustomerFixture(
    overrides: Partial<CustomerFixture> = {},
): CustomerFixture {
    const now = new Date();

    return {
        id: '00000000-0000-0000-0000-000000000002',
        tenantId: TENANT_A_ID,
        userId: null,
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane.doe@tenant-a.test',
        phone: '0123456789',
        preferredLocale: 'en',
        notes: null,
        createdAt: now,
        updatedAt: now,
        isArchived: false,
        ...overrides,
    };
}
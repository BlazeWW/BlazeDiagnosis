import type {
  AuthenticatedUser,
  TenantMembership,
} from '@/lib/auth/session';
import type { Permission, SystemRole } from '@/lib/constants/roles';

import { TENANT_A_ID } from './tenant.fixtures';

// Creates a reusable tenant membership fixture
export function createTenantMembershipFixture(
  overrides: Partial<TenantMembership> = {},
): TenantMembership {
  return {
    tenantId: TENANT_A_ID,
    role: 'site_manager',
    permissions: ['customers.read', 'customers.write', 'vehicles.read', 'vehicles.write'],
    status: 'active',
    ...overrides,
  };
}

// Creates a reusable authenticated user fixture
export function createAuthenticatedUserFixture(
  overrides: Partial<AuthenticatedUser> = {},
): AuthenticatedUser {
  return {
    id: '00000000-0000-0000-0000-000000000010',
    email: 'manager@tenant-a.test',
    name: 'Tenant A Manager',
    activeTenantId: TENANT_A_ID,
    tenantRole: 'site_manager',
    roles: ['site_manager'],
    permissions: ['customers.read', 'customers.write', 'vehicles.read', 'vehicles.write'],
    tenantMemberships: [createTenantMembershipFixture()],
    ...overrides,
  };
}

// Creates a user with a selected role and permissions
export function createUserWithRoleFixture(
  role: SystemRole,
  userPermissions: Permission[],
  tenantId = TENANT_A_ID,
): AuthenticatedUser {
  const membership = createTenantMembershipFixture({
    tenantId,
    role,
    permissions: userPermissions,
  });

  return createAuthenticatedUserFixture({
    activeTenantId: tenantId,
    tenantRole: role,
    roles: [role],
    permissions: userPermissions,
    tenantMemberships: [membership],
  });
}
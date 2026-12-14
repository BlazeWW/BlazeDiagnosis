import { describe, expect, it } from 'vitest';

import {
  createAuthenticatedUserFixture,
  createTenantMembershipFixture,
  createUserWithRoleFixture,
} from './auth.fixtures';
import { TENANT_A_ID, TENANT_B_ID } from './tenant.fixtures';

describe('Authentication fixtures', () => {
  it('creates a user with the default tenant permissions', () => {
    const user = createAuthenticatedUserFixture();

    expect(user.activeTenantId).toBe(TENANT_A_ID);
    expect(user.tenantRole).toBe('site_manager');
    expect(user.permissions).toContain('customers.read');
  });

  it('preserves explicitly assigned permissions', () => {
    const user = createUserWithRoleFixture(
      'mechanic',
      ['jobs.read', 'jobs.update_status'],
    );

    expect(user.tenantRole).toBe('mechanic');
    expect(user.permissions).toEqual([
      'jobs.read',
      'jobs.update_status',
    ]);
    expect(user.permissions).not.toContain('customers.write');
  });

  it('supports different tenant memberships', () => {
    const membership = createTenantMembershipFixture({
      tenantId: TENANT_B_ID,
      role: 'mechanic',
      permissions: ['jobs.read'],
      status: 'suspended',
    });

    expect(membership.tenantId).toBe(TENANT_B_ID);
    expect(membership.status).toBe('suspended');
    expect(membership.permissions).toEqual(['jobs.read']);
  });
});
import { describe, expect, it } from 'vitest';

import {
  evaluateTenantOnboarding,
  TENANT_ONBOARDING_FIXTURES,
  type TenantOnboardingFixture,
} from './tenantOnboarding';

describe('evaluateTenantOnboarding', () => {
  it('identifies completed, blocked, and pending steps and halts resume on a blocker', () => {
    const summary = evaluateTenantOnboarding(TENANT_ONBOARDING_FIXTURES[0]);

    expect(summary.tenantId).toBe('tenant-bloem-01');
    expect(summary.totalSteps).toBe(4);
    expect(summary.completedCount).toBe(1);
    expect(summary.blockedCount).toBe(1);
    expect(summary.failedCount).toBe(0);
    expect(summary.pendingCount).toBe(2);
    expect(summary.resumeStep).toBeNull();
    expect(summary.activeBlocker).toContain('Custom branding feature flag');
    expect(summary.isReadyForGoLive).toBe(false);
  });

  it('keeps failed steps distinct from completed and never marks them ready for go-live', () => {
    const summary = evaluateTenantOnboarding(TENANT_ONBOARDING_FIXTURES[1]);

    expect(summary.failedCount).toBe(1);
    expect(summary.completedCount).toBe(1);
    expect(summary.resumeStep).toBeNull();
    expect(summary.activeBlocker).toContain('Last save attempt failed');
    expect(summary.isReadyForGoLive).toBe(false);
  });

  it('returns the next actionable step when earlier steps are completed without blockers', () => {
    const fixture: TenantOnboardingFixture = {
      tenantId: 'tenant-resume-03',
      tenantName: 'Karoo Fleet Works',
      tenantSlug: 'karoo-fleet',
      isPersistedFromServer: false,
      steps: [
        {
          key: 'tenant_identity',
          title: 'Tenant identity & profile',
          summary: 'Confirm trading name, slug, and legal entity details.',
          status: 'completed',
          requiredGuard: 'platform.tenants.manage',
        },
        {
          key: 'branding',
          title: 'White-label branding & prefixes',
          summary: 'Configure logo, brand colors, and quote/invoice prefixes.',
          status: 'completed',
          requiredGuard: 'tenant.settings.update + custom_branding',
        },
        {
          key: 'initial_roles',
          title: 'Initial staff roles & seats',
          summary: 'Assign initial station admin, advisor, and technician roles.',
          status: 'in_progress',
          requiredGuard: 'platform.tenants.manage + max_staff_seats',
          href: '/en/platform/tenants',
        },
        {
          key: 'environment_choices',
          title: 'Locale, timezone & currency',
          summary: 'Set default locale, Africa/Johannesburg timezone, and ZAR currency.',
          status: 'pending',
          requiredGuard: 'tenant.settings.update',
        },
      ],
    };

    const summary = evaluateTenantOnboarding(fixture);

    expect(summary.completedCount).toBe(2);
    expect(summary.pendingCount).toBe(2);
    expect(summary.activeBlocker).toBeNull();
    expect(summary.resumeStep?.key).toBe('initial_roles');
    expect(summary.isReadyForGoLive).toBe(false);
  });

  it('marks ready for go-live only when every step is completed without blockers or failures', () => {
    const fixture: TenantOnboardingFixture = {
      tenantId: 'tenant-ready-04',
      tenantName: 'Mangaung Motor Care',
      tenantSlug: 'mangaung-motor',
      isPersistedFromServer: true,
      steps: [
        {
          key: 'tenant_identity',
          title: 'Tenant identity & profile',
          summary: 'Confirm trading name, slug, and legal entity details.',
          status: 'completed',
          requiredGuard: 'platform.tenants.manage',
        },
        {
          key: 'branding',
          title: 'White-label branding & prefixes',
          summary: 'Configure logo, brand colors, and quote/invoice prefixes.',
          status: 'completed',
          requiredGuard: 'tenant.settings.update + custom_branding',
        },
        {
          key: 'initial_roles',
          title: 'Initial staff roles & seats',
          summary: 'Assign initial station admin, advisor, and technician roles.',
          status: 'completed',
          requiredGuard: 'platform.tenants.manage + max_staff_seats',
        },
        {
          key: 'environment_choices',
          title: 'Locale, timezone & currency',
          summary: 'Set default locale, Africa/Johannesburg timezone, and ZAR currency.',
          status: 'completed',
          requiredGuard: 'tenant.settings.update',
        },
      ],
    };

    const summary = evaluateTenantOnboarding(fixture);

    expect(summary.completedCount).toBe(4);
    expect(summary.resumeStep).toBeNull();
    expect(summary.activeBlocker).toBeNull();
    expect(summary.isReadyForGoLive).toBe(true);
  });
});
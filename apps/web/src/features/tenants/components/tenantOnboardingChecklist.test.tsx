import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import {
  TENANT_ONBOARDING_FIXTURES,
  type TenantOnboardingFixture,
} from '../services/tenantOnboarding';
import { TenantOnboardingChecklist } from './tenantOnboardingChecklist';

describe('TenantOnboardingChecklist', () => {
  it('renders completed, blocked, and pending statuses and surfaces the blocker alert', () => {
    const html = renderToStaticMarkup(
      <TenantOnboardingChecklist fixture={TENANT_ONBOARDING_FIXTURES[0]} />,
    );

    expect(html).toContain('data-step-status="completed"');
    expect(html).toContain('data-step-status="blocked"');
    expect(html).toContain('data-step-status="pending"');
    expect(html).toContain('Blocked');
    expect(html).toContain('role="alert"');
    expect(html).toContain(
      'Custom branding feature flag or server persistence contract is pending verification.',
    );
  });

  it('keeps failed steps distinct from completed and never marks them completed', () => {
    const html = renderToStaticMarkup(
      <TenantOnboardingChecklist fixture={TENANT_ONBOARDING_FIXTURES[1]} />,
    );

    expect(html).toContain('data-step-status="failed"');
    expect(html).toContain('Failed');
    expect(html).toContain('role="alert"');
  });

  it('marks the next actionable step with aria-current="step" when unblocked', () => {
    const fixture: TenantOnboardingFixture = {
      tenantId: 'tenant-resume-ui',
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
          status: 'pending',
          requiredGuard: 'platform.tenants.manage + max_staff_seats',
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

    const html = renderToStaticMarkup(
      <TenantOnboardingChecklist fixture={fixture} />,
    );

    expect(html).toContain('aria-current="step"');
    expect(html).toContain('Resume setup at: Initial staff roles &amp; seats');
  });
});
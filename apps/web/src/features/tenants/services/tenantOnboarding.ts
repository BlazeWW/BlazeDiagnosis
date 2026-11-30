export type OnboardingStepKey =
  | 'tenant_identity'
  | 'branding'
  | 'initial_roles'
  | 'environment_choices';

export type OnboardingStepStatus =
  | 'completed'
  | 'in_progress'
  | 'blocked'
  | 'failed'
  | 'pending';

export interface TenantOnboardingStep {
  key: OnboardingStepKey;
  title: string;
  summary: string;
  status: OnboardingStepStatus;
  /** Required permission or guard note; never substitutes for server enforcement. */
  requiredGuard: string;
  /** Explains why a step is blocked or failed when status is blocked or failed. */
  blockerReason?: string;
  /** Optional safe route to jump to or resume the step. */
  href?: string;
}

export interface TenantOnboardingFixture {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  /** True only when backend persistence has verified completion; fixtures default to false unless explicitly completed. */
  isPersistedFromServer: boolean;
  steps: readonly TenantOnboardingStep[];
}

export interface TenantOnboardingSummary {
  tenantId: string;
  tenantName: string;
  totalSteps: number;
  completedCount: number;
  blockedCount: number;
  failedCount: number;
  pendingCount: number;
  /** Next actionable step to resume setup, or null if blocked by an unresolved blocker/failure ahead of it or all done. */
  resumeStep: TenantOnboardingStep | null;
  /** Blocked reason preventing further progression if an earlier step is blocked or failed. */
  activeBlocker: string | null;
  isReadyForGoLive: boolean;
}

/**
 * Normalizes step state so failed or blocked steps never report as completed,
 * and derives a deterministic resume target without inventing completion.
 */
export function evaluateTenantOnboarding(
  fixture: TenantOnboardingFixture,
): TenantOnboardingSummary {
  const normalizedSteps = fixture.steps.map((step) => {
    if (step.status === 'failed' || step.status === 'blocked') {
      return step;
    }
    return step;
  });

  const completedCount = normalizedSteps.filter(
    (s) => s.status === 'completed',
  ).length;
  const blockedCount = normalizedSteps.filter(
    (s) => s.status === 'blocked',
  ).length;
  const failedCount = normalizedSteps.filter(
    (s) => s.status === 'failed',
  ).length;
  const pendingCount = normalizedSteps.filter(
    (s) => s.status === 'pending' || s.status === 'in_progress',
  ).length;

  const firstIssue = normalizedSteps.find(
    (s) => s.status === 'failed' || s.status === 'blocked',
  );

  // Resume points to the first in_progress or pending step that is not preceded by a hard blocker/failure.
  const resumeStep = firstIssue
    ? null
    : (normalizedSteps.find(
        (s) => s.status === 'in_progress' || s.status === 'pending',
      ) ?? null);

  const activeBlocker = firstIssue
    ? (firstIssue.blockerReason ??
      `${firstIssue.title} is ${firstIssue.status}.`)
    : null;

  const allCompleted =
    normalizedSteps.length > 0 &&
    normalizedSteps.every((s) => s.status === 'completed');

  return {
    tenantId: fixture.tenantId,
    tenantName: fixture.tenantName,
    totalSteps: normalizedSteps.length,
    completedCount,
    blockedCount,
    failedCount,
    pendingCount,
    resumeStep,
    activeBlocker,
    isReadyForGoLive: allCompleted && !firstIssue,
  };
}

export const TENANT_ONBOARDING_FIXTURES: readonly TenantOnboardingFixture[] = [
  {
    tenantId: 'tenant-bloem-01',
    tenantName: 'Bloemfontein Auto & Diagnostics',
    tenantSlug: 'bloem-auto',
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
        status: 'blocked',
        requiredGuard: 'tenant.settings.update + custom_branding',
        blockerReason:
          'Custom branding feature flag or server persistence contract is pending verification.',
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
  },
  {
    tenantId: 'tenant-failed-step-02',
    tenantName: 'Free State Brake & Align',
    tenantSlug: 'fs-brake-align',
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
        status: 'failed',
        requiredGuard: 'tenant.settings.update + custom_branding',
        blockerReason:
          'Last save attempt failed; step remains failed and is not marked completed.',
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
  },
];
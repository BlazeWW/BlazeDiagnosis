'use client';

import type { Route } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type {
  OnboardingStepStatus,
  TenantOnboardingFixture,
  TenantOnboardingStep,
} from '../services/tenantOnboarding';
import { evaluateTenantOnboarding } from '../services/tenantOnboarding';

export interface TenantOnboardingChecklistProps {
  fixture: TenantOnboardingFixture;
  className?: string;
  onSelectStep?: (step: TenantOnboardingStep) => void;
}

const STATUS_LABELS: Record<OnboardingStepStatus, string> = {
  completed: 'Completed',
  in_progress: 'In progress',
  blocked: 'Blocked',
  failed: 'Failed',
  pending: 'Pending',
};

const STATUS_STYLES: Record<OnboardingStepStatus, string> = {
  completed: 'bg-emerald-500/15 text-emerald-900 border-emerald-500/30',
  in_progress: 'bg-sky-500/15 text-sky-900 border-sky-500/30',
  blocked: 'bg-amber-500/15 text-amber-950 border-amber-500/30',
  failed: 'bg-destructive/15 text-destructive border-destructive/30',
  pending: 'bg-muted text-muted-foreground border-border',
};

function resolveEffectiveStatus(step: TenantOnboardingStep): OnboardingStepStatus {
  if (step.status === 'failed' || step.status === 'blocked') {
    return step.status;
  }
  return step.status;
}

export function TenantOnboardingChecklist({
  fixture,
  className,
  onSelectStep,
}: TenantOnboardingChecklistProps) {
  const summary = evaluateTenantOnboarding(fixture);

  return (
    <Card
      aria-label={`Tenant onboarding checklist for ${summary.tenantName}`}
      className={cn(className)}
      data-tenant-id={summary.tenantId}
    >
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base sm:text-lg">
              Tenant onboarding — {summary.tenantName}
            </CardTitle>
            <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
              {summary.completedCount}/{summary.totalSteps} completed
            </span>
            <span className="inline-flex items-center rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              {fixture.isPersistedFromServer ? 'Server persisted' : 'Fixture mode'}
            </span>
          </div>
          <CardDescription>
            Slug: <span className="font-mono text-xs">{fixture.tenantSlug}</span> ·
            Track identity, branding, initial roles, and environment choices without
            invented completion.
          </CardDescription>
        </div>

        {summary.resumeStep ? (
          summary.resumeStep.href ? (
            <Button asChild size="sm">
              <Link href={summary.resumeStep.href as Route}>
                Resume: {summary.resumeStep.title}
              </Link>
            </Button>
          ) : (
            <Button
              onClick={() => onSelectStep?.(summary.resumeStep!)}
              size="sm"
              type="button"
            >
              Resume: {summary.resumeStep.title}
            </Button>
          )
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        {summary.activeBlocker ? (
          <div
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-950"
            role="alert"
          >
            <p className="font-medium">Setup progression paused</p>
            <p className="mt-0.5 text-xs sm:text-sm">{summary.activeBlocker}</p>
          </div>
        ) : summary.resumeStep ? (
          <div
            aria-live="polite"
            className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-950"
          >
            <p className="font-medium">
              Resume setup at: {summary.resumeStep.title}
            </p>
            <p className="mt-0.5 text-xs sm:text-sm">
              {summary.resumeStep.summary}
            </p>
          </div>
        ) : summary.isReadyForGoLive ? (
          <div
            aria-live="polite"
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-950"
          >
            All onboarding steps are completed.
          </div>
        ) : null}

        <ol className="m-0 list-none space-y-3 p-0">
          {fixture.steps.map((step, index) => {
            const effectiveStatus = resolveEffectiveStatus(step);
            const isResumeTarget = summary.resumeStep?.key === step.key;
            const showProblem =
              effectiveStatus === 'failed' || effectiveStatus === 'blocked';

            return (
              <li
                aria-current={isResumeTarget ? 'step' : undefined}
                className={cn(
                  'rounded-lg border p-3.5 transition-colors',
                  isResumeTarget
                    ? 'border-sky-500/50 bg-sky-500/5'
                    : 'border-border bg-card',
                )}
                data-step-key={step.key}
                data-step-status={effectiveStatus}
                key={step.key}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Step {index + 1}
                      </span>
                      <span className="font-medium text-foreground">
                        {step.title}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
                          STATUS_STYLES[effectiveStatus],
                        )}
                      >
                        {STATUS_LABELS[effectiveStatus]}
                      </span>
                      {isResumeTarget ? (
                        <span className="rounded-full bg-sky-600/15 px-2 py-0.5 text-xs font-medium text-sky-900">
                          Next to resume
                        </span>
                      ) : null}
                    </div>

                    <p className="text-sm text-muted-foreground">{step.summary}</p>
                    <p className="text-xs text-muted-foreground">
                      Guard boundary: <span className="font-mono">{step.requiredGuard}</span>
                    </p>
                  </div>

                  {onSelectStep ? (
                    <Button
                      className="self-start sm:self-center"
                      onClick={() => onSelectStep(step)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {showProblem ? 'Inspect issue' : 'Open step'}
                    </Button>
                  ) : null}
                </div>

                {showProblem && step.blockerReason ? (
                  <p
                    className={cn(
                      'mt-2.5 rounded-md border px-3 py-2 text-xs sm:text-sm',
                      effectiveStatus === 'failed'
                        ? 'border-destructive/30 bg-destructive/10 text-destructive'
                        : 'border-amber-500/30 bg-amber-500/10 text-amber-950',
                    )}
                    role={effectiveStatus === 'failed' ? 'alert' : undefined}
                  >
                    {step.blockerReason}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
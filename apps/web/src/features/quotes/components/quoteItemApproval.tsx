'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  createMockQuoteApprovalAdapter,
  SAFE_APPROVAL_ERROR_MESSAGES,
} from '@/features/quotes/services/quoteApprovalAdapter';
import {
  buildSubmission,
  clearItemDecision,
  createDecisionMap,
  decideItem,
  findUndecidedItems,
  lineTotalCents,
  reconcileDecisionsWithRevision,
  summariseApproval,
  type DecisionMap,
} from '@/features/quotes/services/quoteApprovalState';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatMoney } from '@/lib/formatting/money';
import { cn } from '@/lib/utils';
import type {
  QuoteApprovalErrorCode,
  QuoteApprovalOutcome,
  QuoteApprovalSnapshot,
  QuoteApprovalSnapshotItem,
  QuoteApprovalViewer,
  QuoteItemDecision,
} from '@/types/quoteApprovals';
import type { QuoteLineCategory } from '@/types/quotes';

/**
 * BD-024: customer-facing item-level quote approvals.
 *
 * Mobile-first layout: one card per quote item with its own cost, an approve and a
 * decline choice, a running approved/declined total, and a review step so a choice
 * can be corrected before it is confirmed.
 */

const categoryLabels: Record<QuoteLineCategory, string> = {
  consumable: 'Consumable',
  diagnostic: 'Diagnostic',
  labor: 'Labour',
  optional_service: 'Optional service',
  part: 'Part',
};

const requirementLabels: Record<
  QuoteApprovalSnapshotItem['approvalRequirement'],
  string
> = {
  optional: 'Optional',
  recommended: 'Recommended',
  required: 'Work required',
};

const outcomeLabels: Record<QuoteApprovalOutcome['status'], string> = {
  approved: 'All items approved',
  declined: 'All items declined',
  partially_approved: 'Approved and declined items recorded',
};

type ApprovalError = {
  code: QuoteApprovalErrorCode;
  context: 'load' | 'submit';
  message: string;
};

type Step = 'choosing' | 'reviewing' | 'confirmed';

function formatCents(cents: number): string {
  return formatMoney(cents / 100);
}

export type QuoteItemApprovalViewProps = {
  decisions: DecisionMap;
  error: ApprovalError | null;
  onBack: () => void;
  onChangeDecision: (itemId: string) => void;
  onClear: (itemId: string) => void;
  onConfirm: () => void;
  onDecide: (itemId: string, decision: QuoteItemDecision) => void;
  onRetry?: () => void;
  onReview: () => void;
  outcome: QuoteApprovalOutcome | null;
  quote: QuoteApprovalSnapshot;
  revisionNotice: string | null;
  step: Step;
  submitting: boolean;
};

export function QuoteItemApprovalView({
  decisions,
  error,
  onBack,
  onChangeDecision,
  onClear,
  onConfirm,
  onDecide,
  onRetry,
  onReview,
  outcome,
  quote,
  revisionNotice,
  step,
  submitting,
}: QuoteItemApprovalViewProps) {
  const summary = summariseApproval(quote, decisions);
  const loadFailed = error?.context === 'load';

  return (
    <Card className="min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>Approve or decline quote items</CardTitle>
          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground">
            Version {quote.version}
          </span>
        </div>
        <CardDescription>
          {quote.quoteNumber} · {quote.vehicleDescription}. Every item shows its own
          cost so you can decide on the work you want.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        {error ? (
          <div
            className="rounded-lg border border-destructive/40 bg-destructive/10 p-4"
            role="alert"
          >
            <p className="font-semibold text-foreground">
              {loadFailed
                ? 'This quote cannot be opened'
                : 'Your decisions were not sent'}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
            {onRetry ? (
              <Button
                className="mt-3"
                onClick={onRetry}
                size="sm"
                type="button"
                variant="outline"
              >
                Try again
              </Button>
            ) : null}
          </div>
        ) : null}

        {step === 'confirmed' && outcome ? (
          <section
            aria-live="polite"
            className="grid gap-3 rounded-lg border border-border bg-muted/40 p-4"
          >
            <h3 className="text-base font-semibold text-foreground">
              Decisions sent
            </h3>
            <p className="text-sm text-muted-foreground">
              {summary.approvedCount} approved and {summary.declinedCount} declined
              for {quote.quoteNumber}. {outcomeLabels[outcome.status]}.
            </p>
            <ul className="grid gap-2">
              {outcome.decisions.map((decision) => {
                const item = quote.items.find(
                  (candidate) => candidate.id === decision.itemId,
                );

                return (
                  <li
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-3 text-sm"
                    key={decision.itemId}
                  >
                    <span className="text-foreground">
                      {item ? item.description : 'Quote item'}
                    </span>
                    <span className="font-semibold text-foreground">
                      {decision.decision === 'approve' ? 'Approved' : 'Declined'}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-muted-foreground">
              Demo data: this confirmation is stored by the typed mock adapter until
              the live approval API is connected.
            </p>
          </section>
        ) : null}

        {step === 'choosing' && !loadFailed ? (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              onReview();
            }}
          >
            {revisionNotice ? (
              <p
                className="rounded-lg border border-border bg-muted/60 p-3 text-sm text-foreground"
                role="status"
              >
                {revisionNotice}
              </p>
            ) : null}

            <p className="text-sm text-muted-foreground">
              Choose approve or decline for every item. You can change any choice
              before you confirm.
            </p>

            <div className="grid gap-3">
              {quote.items.map((item) => (
                <QuoteItemCard
                  decision={decisions[item.id]}
                  item={item}
                  key={item.id}
                  onClear={onClear}
                  onDecide={onDecide}
                  quoteId={quote.quoteId}
                />
              ))}
            </div>

            <div className="sticky bottom-0 grid gap-3 rounded-xl border border-border bg-card/95 p-4 backdrop-blur">
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">Approved items</dt>
                  <dd className="text-base font-semibold text-foreground">
                    {formatCents(summary.approvedTotalCents)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Declined items</dt>
                  <dd className="text-base font-semibold text-foreground">
                    {formatCents(summary.declinedTotalCents)}
                  </dd>
                </div>
              </dl>
              <p aria-live="polite" className="text-sm text-muted-foreground">
                {summary.complete
                  ? `All ${summary.itemCount} items are decided. Review your choices before confirming.`
                  : `${summary.undecidedCount} of ${summary.itemCount} items still need a decision.`}
              </p>
              <Button
                className="w-full"
                disabled={!summary.complete}
                size="lg"
                type="submit"
              >
                Review and confirm
              </Button>
            </div>
          </form>
        ) : null}

        {step === 'reviewing' ? (
          <section aria-labelledby="quote-approval-review" className="grid gap-4">
            <div className="grid gap-1">
              <h3
                className="text-base font-semibold text-foreground"
                id="quote-approval-review"
              >
                Review your decisions
              </h3>
              <p className="text-sm text-muted-foreground">
                Check each choice. Change anything that is wrong, then confirm once.
              </p>
            </div>

            <ul className="grid gap-2">
              {quote.items.map((item) => {
                const decision = decisions[item.id];

                if (!decision) {
                  return null;
                }

                return (
                  <li
                    className="grid gap-2 rounded-lg border border-border bg-card p-3 sm:grid-cols-[1fr_auto] sm:items-center"
                    key={item.id}
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {item.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatCents(lineTotalCents(item))} ·{' '}
                        {decision === 'approve' ? 'Approved' : 'Declined'}
                      </p>
                    </div>
                    <Button
                      aria-label={`Change decision for ${item.description}`}
                      onClick={() => onChangeDecision(item.id)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Change
                    </Button>
                  </li>
                );
              })}
            </ul>

            <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Approved items</dt>
                <dd className="text-base font-semibold text-foreground">
                  {formatCents(summary.approvedTotalCents)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Declined items</dt>
                <dd className="text-base font-semibold text-foreground">
                  {formatCents(summary.declinedTotalCents)}
                </dd>
              </div>
            </dl>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                className="w-full"
                disabled={submitting}
                onClick={onConfirm}
                size="lg"
                type="button"
              >
                {submitting ? 'Sending decisions…' : 'Confirm decisions'}
              </Button>
              <Button
                className="w-full"
                disabled={submitting}
                onClick={onBack}
                size="lg"
                type="button"
                variant="outline"
              >
                Back to items
              </Button>
            </div>
          </section>
        ) : null}
      </CardContent>
    </Card>
  );
}

function QuoteItemCard({
  decision,
  item,
  onClear,
  onDecide,
  quoteId,
}: {
  decision: QuoteItemDecision | undefined;
  item: QuoteApprovalSnapshotItem;
  onClear: (itemId: string) => void;
  onDecide: (itemId: string, decision: QuoteItemDecision) => void;
  quoteId: string;
}) {
  const costId = `quote-item-cost-${item.id}`;
  const groupName = `quote-item-decision-${quoteId}-${item.id}`;
  const choices: { label: string; value: QuoteItemDecision }[] = [
    { label: 'Approve item', value: 'approve' },
    { label: 'Decline item', value: 'decline' },
  ];

  return (
    <fieldset
      aria-describedby={costId}
      className="grid gap-3 rounded-xl border border-border bg-card p-4"
    >
      <legend className="px-1 text-sm font-semibold text-foreground">
        {item.description}
      </legend>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {categoryLabels[item.category]} ·{' '}
        {requirementLabels[item.approvalRequirement]}
      </p>
      <p className="text-sm text-muted-foreground" id={costId}>
        {item.quantity} × {formatMoney(item.unitPrice)} plus {item.taxRate}% VAT ={' '}
        <span className="font-semibold text-foreground">
          {formatCents(lineTotalCents(item))}
        </span>
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {choices.map((choice) => (
          <label
            className={cn(
              'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm font-medium',
              decision === choice.value
                ? 'border-primary bg-muted text-foreground'
                : 'border-input bg-card text-foreground',
            )}
            key={choice.value}
          >
            <input
              checked={decision === choice.value}
              className="size-4"
              name={groupName}
              onChange={() => onDecide(item.id, choice.value)}
              type="radio"
              value={choice.value}
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {decision
            ? `Your choice: ${decision === 'approve' ? 'approved' : 'declined'}`
            : 'No decision yet'}
        </p>
        {decision ? (
          <Button
            aria-label={`Change choice for ${item.description}`}
            onClick={() => onClear(item.id)}
            size="sm"
            type="button"
            variant="ghost"
          >
            Change choice
          </Button>
        ) : null}
      </div>
    </fieldset>
  );
}

export type QuoteItemApprovalProps = {
  quote: QuoteApprovalSnapshot;
  viewer: QuoteApprovalViewer;
};

export function QuoteItemApproval({ quote, viewer }: QuoteItemApprovalProps) {
  const adapter = useMemo(
    () => createMockQuoteApprovalAdapter({ quote, viewer }),
    [quote, viewer],
  );
  const [snapshot, setSnapshot] = useState<QuoteApprovalSnapshot>(quote);
  const [decisions, setDecisions] = useState<DecisionMap>(createDecisionMap);
  const [error, setError] = useState<ApprovalError | null>(null);
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('choosing');
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<QuoteApprovalOutcome | null>(null);

  useEffect(() => {
    let cancelled = false;

    void adapter.loadQuote(quote.quoteId).then((result) => {
      if (cancelled) {
        return;
      }

      if (result.ok) {
        setSnapshot(result.quote);
        return;
      }

      setError({
        code: result.error.code,
        context: 'load',
        message: result.error.message,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [adapter, quote.quoteId]);

  const handleDecide = useCallback(
    (itemId: string, decision: QuoteItemDecision) => {
      setDecisions((current) => decideItem(current, itemId, decision));
      setError(null);
    },
    [],
  );

  const handleClear = useCallback((itemId: string) => {
    setDecisions((current) => clearItemDecision(current, itemId));
  }, []);

  const handleChangeDecision = useCallback((itemId: string) => {
    setDecisions((current) => clearItemDecision(current, itemId));
    setStep('choosing');
  }, []);

  const submitDecisions = useCallback(async () => {
    if (findUndecidedItems(snapshot, decisions).length > 0) {
      setStep('choosing');
      setError({
        code: 'incomplete_decisions',
        context: 'submit',
        message: SAFE_APPROVAL_ERROR_MESSAGES.incomplete_decisions,
      });
      return;
    }

    setSubmitting(true);
    setError(null);

    // Selections stay in state while the request runs, so a retry sends the same
    // choices without the customer re-entering them.
    const result = await adapter.submitDecisions(
      buildSubmission(snapshot, decisions),
    );

    setSubmitting(false);

    if (result.ok) {
      setOutcome(result.approval);
      setRevisionNotice(null);
      setStep('confirmed');
      return;
    }

    setError({
      code: result.error.code,
      context: 'submit',
      message: result.error.message,
    });

    if (result.error.code === 'stale_quote' && result.latest) {
      const reconciliation = reconcileDecisionsWithRevision(
        snapshot,
        decisions,
        result.latest,
      );
      const needsDecision =
        reconciliation.changedItemIds.length + reconciliation.removedItemIds.length;

      setSnapshot(result.latest);
      setDecisions(reconciliation.decisions);
      setStep('choosing');
      setRevisionNotice(
        needsDecision > 0
          ? `The station revised this quote to version ${result.latest.version}. ${needsDecision} item(s) changed, so they need a new decision. Your other choices were kept.`
          : `The station revised this quote to version ${result.latest.version}. Your choices were kept.`,
      );
    }
  }, [adapter, decisions, snapshot]);

  return (
    <QuoteItemApprovalView
      decisions={decisions}
      error={error}
      onBack={() => setStep('choosing')}
      onChangeDecision={handleChangeDecision}
      onClear={handleClear}
      onConfirm={() => {
        void submitDecisions();
      }}
      onDecide={handleDecide}
      onRetry={
        error?.context === 'submit' && error.code === 'unavailable'
          ? () => {
              void submitDecisions();
            }
          : undefined
      }
      onReview={() => {
        if (findUndecidedItems(snapshot, decisions).length > 0) {
          setError({
            code: 'incomplete_decisions',
            context: 'submit',
            message: SAFE_APPROVAL_ERROR_MESSAGES.incomplete_decisions,
          });
          return;
        }

        setError(null);
        setStep('reviewing');
      }}
      outcome={outcome}
      quote={snapshot}
      revisionNotice={revisionNotice}
      step={step}
      submitting={submitting}
    />
  );
}
import { calculateLineCents } from '@/lib/money/cents';
import type {
  QuoteApprovalSnapshot,
  QuoteApprovalSnapshotItem,
  QuoteApprovalSubmission,
  QuoteItemDecision,
} from '@/types/quoteApprovals';

/**
 * BD-024: pure selection logic for item-level approvals.
 *
 * Kept free of React and network access so every rule below is covered by tests.
 * Line totals reuse lib/money/cents (BD-025), so this screen cannot disagree with
 * the stored quote totals.
 */

export type DecisionMap = Readonly<Record<string, QuoteItemDecision>>;

export type QuoteApprovalSummary = {
  approvedCount: number;
  approvedTotalCents: number;
  complete: boolean;
  decidedCount: number;
  declinedCount: number;
  declinedTotalCents: number;
  itemCount: number;
  undecidedCount: number;
  undecidedTotalCents: number;
};

export type RevisionReconciliation = {
  changedItemIds: string[];
  decisions: DecisionMap;
  removedItemIds: string[];
};

/** Line total in cents, including this line's VAT. */
export function lineTotalCents(item: QuoteApprovalSnapshotItem): number {
  return calculateLineCents({
    quantity: item.quantity,
    taxRate: item.taxRate,
    unitPrice: item.unitPrice,
  }).total;
}

export function createDecisionMap(): DecisionMap {
  return {};
}

export function decideItem(
  decisions: DecisionMap,
  itemId: string,
  decision: QuoteItemDecision,
): DecisionMap {
  return { ...decisions, [itemId]: decision };
}

export function clearItemDecision(
  decisions: DecisionMap,
  itemId: string,
): DecisionMap {
  if (!(itemId in decisions)) {
    return decisions;
  }

  const next: Record<string, QuoteItemDecision> = { ...decisions };
  delete next[itemId];

  return next;
}

function requiresDecision(item: QuoteApprovalSnapshotItem): boolean {
  return item.currentStatus !== 'not_required';
}

export function findUndecidedItems(
  quote: QuoteApprovalSnapshot,
  decisions: DecisionMap,
): QuoteApprovalSnapshotItem[] {
  return quote.items.filter(
    (item) => requiresDecision(item) && !decisions[item.id],
  );
}

export function summariseApproval(
  quote: QuoteApprovalSnapshot,
  decisions: DecisionMap,
): QuoteApprovalSummary {
  const summary: QuoteApprovalSummary = {
    approvedCount: 0,
    approvedTotalCents: 0,
    complete: false,
    decidedCount: 0,
    declinedCount: 0,
    declinedTotalCents: 0,
    itemCount: quote.items.filter(requiresDecision).length,
    undecidedCount: 0,
    undecidedTotalCents: 0,
  };

  for (const item of quote.items) {
    if (!requiresDecision(item)) {
      continue;
    }

    const total = lineTotalCents(item);
    const decision = decisions[item.id];

    if (decision === 'approve') {
      summary.approvedCount += 1;
      summary.approvedTotalCents += total;
    } else if (decision === 'decline') {
      summary.declinedCount += 1;
      summary.declinedTotalCents += total;
    } else {
      summary.undecidedCount += 1;
      summary.undecidedTotalCents += total;
    }
  }

  summary.decidedCount = summary.approvedCount + summary.declinedCount;
  summary.complete = summary.itemCount > 0 && summary.undecidedCount === 0;

  return summary;
}

export function buildSubmission(
  quote: QuoteApprovalSnapshot,
  decisions: DecisionMap,
): QuoteApprovalSubmission {
  return {
    decisions: quote.items.flatMap((item) => {
      const decision = decisions[item.id];

      return requiresDecision(item) && decision
        ? [{ decision, itemId: item.id }]
        : [];
    }),
    expectedVersion: quote.version,
    quoteId: quote.quoteId,
  };
}

function revisionKey(item: QuoteApprovalSnapshotItem): string {
  return [item.description, item.quantity, item.unitPrice, item.taxRate].join('|');
}

/**
 * Carries existing choices onto a revised quote after a stale-quote response.
 * A choice is only kept for an item that still exists with the same description,
 * quantity, price and VAT rate. Changed or removed items need a fresh decision,
 * so a customer never approves a price they have not seen.
 */
export function reconcileDecisionsWithRevision(
  previous: QuoteApprovalSnapshot,
  decisions: DecisionMap,
  revised: QuoteApprovalSnapshot,
): RevisionReconciliation {
  const previousKeys = new Map(
    previous.items.map((item) => [item.id, revisionKey(item)]),
  );
  const revisedKeys = new Map(
    revised.items.map((item) => [item.id, revisionKey(item)]),
  );
  const changedItemIds: string[] = [];
  const removedItemIds: string[] = [];
  const kept: Record<string, QuoteItemDecision> = {};

  for (const [itemId, decision] of Object.entries(decisions)) {
    const revisedKey = revisedKeys.get(itemId);

    if (!revisedKey) {
      removedItemIds.push(itemId);
      continue;
    }

    if (previousKeys.get(itemId) !== revisedKey) {
      changedItemIds.push(itemId);
      continue;
    }

    kept[itemId] = decision;
  }

  return { changedItemIds, decisions: kept, removedItemIds };
}
import { describe, expect, it } from 'vitest';

import {
  buildSubmission,
  clearItemDecision,
  createDecisionMap,
  decideItem,
  findUndecidedItems,
  lineTotalCents,
  reconcileDecisionsWithRevision,
  summariseApproval,
} from './quoteApprovalState';
import { customerQuoteApprovalFixture } from './quoteApprovalFixtures';

const quote = customerQuoteApprovalFixture;

describe('quote approval selection state', () => {
  it('starts with every item undecided', () => {
    const summary = summariseApproval(quote, createDecisionMap());

    expect(summary.itemCount).toBe(5);
    expect(summary.undecidedCount).toBe(5);
    expect(summary.decidedCount).toBe(0);
    expect(summary.complete).toBe(false);
    // R6 842.50 including 15% VAT, matching the demo quote on the customer page.
    expect(summary.undecidedTotalCents).toBe(684250);
  });

  it('moves an item total from undecided to approved', () => {
    const before = summariseApproval(quote, createDecisionMap());
    const after = summariseApproval(quote, decideItem(createDecisionMap(), 'line-001', 'approve'));

    expect(after.approvedCount).toBe(1);
    expect(after.undecidedCount).toBe(4);
    expect(after.approvedTotalCents).toBe(lineTotalCents(quote.items[0]));
    expect(after.undecidedTotalCents).toBe(
      before.undecidedTotalCents - after.approvedTotalCents,
    );
  });

  it('replaces a previous choice when the customer corrects it', () => {
    const approved = decideItem(createDecisionMap(), 'line-002', 'approve');
    const corrected = decideItem(approved, 'line-002', 'decline');
    const summary = summariseApproval(quote, corrected);

    expect(summary.approvedCount).toBe(0);
    expect(summary.declinedCount).toBe(1);
    expect(corrected['line-002']).toBe('decline');
  });

  it('clears a choice back to undecided', () => {
    const decided = decideItem(createDecisionMap(), 'line-003', 'decline');
    const cleared = clearItemDecision(decided, 'line-003');

    expect(cleared['line-003']).toBeUndefined();
    expect(summariseApproval(quote, cleared).undecidedCount).toBe(5);
  });

  it('is complete only when every item has a decision', () => {
    let decisions = createDecisionMap();

    for (const item of quote.items.slice(0, 4)) {
      decisions = decideItem(decisions, item.id, 'approve');
    }

    expect(summariseApproval(quote, decisions).complete).toBe(false);
    expect(findUndecidedItems(quote, decisions)).toHaveLength(1);

    decisions = decideItem(decisions, quote.items[4].id, 'decline');

    expect(summariseApproval(quote, decisions).complete).toBe(true);
    expect(findUndecidedItems(quote, decisions)).toHaveLength(0);
  });

  it('builds one submission entry per decided item with the reviewed version', () => {
    const decisions = decideItem(
      decideItem(createDecisionMap(), 'line-001', 'approve'),
      'line-005',
      'decline',
    );

    const submission = buildSubmission(quote, decisions);

    expect(submission.quoteId).toBe('quote-001');
    expect(submission.expectedVersion).toBe('2');
    expect(submission.decisions).toEqual([
      { decision: 'approve', itemId: 'line-001' },
      { decision: 'decline', itemId: 'line-005' },
    ]);
  });

  it('calculates line totals with the shared cents rules', () => {
    // 1 x R1 180.00 plus 15% VAT = R1 357.00
    expect(lineTotalCents(quote.items[0])).toBe(135700);
    // 2 x R380.00 plus 15% VAT = R874.00
    expect(lineTotalCents(quote.items[1])).toBe(87400);
  });

  it('keeps unchanged choices and drops choices for changed or removed items', () => {
    const decisions = {
      'line-001': 'approve',
      'line-003': 'decline',
      'line-005': 'approve',
    } as const;

    const revised = {
      ...quote,
      items: [
        // unchanged item: the choice is kept
        quote.items[0],
        quote.items[1],
        quote.items[3],
        // same id, price went up from R1 660 to R1 780
        { ...quote.items[4], unitPrice: 1780 },
        // line-003 was removed from the revised quote
      ],
      version: '3',
    };

    const result = reconcileDecisionsWithRevision(quote, decisions, revised);

    expect(result.decisions).toEqual({ 'line-001': 'approve' });
    expect(result.changedItemIds).toEqual(['line-005']);
    expect(result.removedItemIds).toEqual(['line-003']);
  });
});
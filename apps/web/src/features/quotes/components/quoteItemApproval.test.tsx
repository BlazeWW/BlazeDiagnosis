import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { SAFE_APPROVAL_ERROR_MESSAGES } from '@/features/quotes/services/quoteApprovalAdapter';
import { customerQuoteApprovalFixture } from '@/features/quotes/services/quoteApprovalFixtures';

import {
  QuoteItemApprovalView,
  type QuoteItemApprovalViewProps,
} from './quoteItemApproval';

const noop = () => {
  /* no interaction in static markup */
};

function render(overrides: Partial<QuoteItemApprovalViewProps> = {}) {
  const props: QuoteItemApprovalViewProps = {
    decisions: {},
    error: null,
    onBack: noop,
    onChangeDecision: noop,
    onClear: noop,
    onConfirm: noop,
    onDecide: noop,
    onReview: noop,
    outcome: null,
    quote: customerQuoteApprovalFixture,
    revisionNotice: null,
    step: 'choosing',
    submitting: false,
    ...overrides,
  };

  return renderToStaticMarkup(<QuoteItemApprovalView {...props} />);
}

function countChoices(markup: string, value: 'approve' | 'decline') {
  return markup.match(new RegExp(`value="${value}"`, 'g'))?.length ?? 0;
}

describe('QuoteItemApprovalView on a small screen', () => {
  it('shows every item with its own cost and one choice group', () => {
    const markup = render();

    for (const item of customerQuoteApprovalFixture.items) {
      expect(markup).toContain(item.description);
    }

    expect(markup).toContain('plus 15% VAT');
    expect(markup.match(/<fieldset/g)).toHaveLength(5);
    expect(countChoices(markup, 'approve')).toBe(5);
    expect(countChoices(markup, 'decline')).toBe(5);
    expect(markup).toContain('Approve item');
    expect(markup).toContain('Decline item');
    expect(markup).toContain(
      'name="quote-item-decision-quote-001-line-001"',
    );
  });

  it('labels each choice group and keeps the confirm action blocked until every item is decided', () => {
    const markup = render();

    expect(markup).toContain('No decision yet');
    expect(markup).toContain('5 of 5 items still need a decision.');
    expect(markup).toContain('Review and confirm');
    expect(markup).toContain('disabled=""');
  });

  it('enables the review action when all items are decided and reflects approved and declined totals', () => {
    const markup = render({
      decisions: {
        'line-001': 'approve',
        'line-002': 'approve',
        'line-003': 'decline',
        'line-004': 'approve',
        'line-005': 'decline',
      },
    });

    expect(markup).toContain('All 5 items are decided. Review your choices before confirming.');
    expect(markup).not.toContain('disabled=""');
    expect(markup).toContain('Approved items');
    expect(markup).toContain('Declined items');
    expect(markup).toContain('Your choice: approved');
    expect(markup).toContain('Your choice: declined');
    expect(markup).toContain('Change choice for Front brake pads (set)');
  });

  it('uses a mobile-first option layout and a sticky summary bar', () => {
    const markup = render();

    expect(markup).toContain('sticky bottom-0');
    expect(markup).toContain('sm:grid-cols-2');
    expect(markup).toContain('min-h-11');
  });

  it('shows the review step so a decision can be corrected before submission', () => {
    const markup = render({
      decisions: { 'line-001': 'approve', 'line-005': 'decline' },
      step: 'reviewing',
    });

    expect(markup).toContain('Review your decisions');
    expect(markup).toContain('Confirm decisions');
    expect(markup).toContain('Back to items');
    expect(markup).toContain('Change decision for Front brake pads (set)');
    expect(markup).toContain('Change decision for Rear calliper replacement');
  });

  it('announces a safe error with a retry action and no approval claim', () => {
    const markup = render({
      decisions: { 'line-001': 'approve' },
      error: {
        code: 'unavailable',
        context: 'submit',
        message: SAFE_APPROVAL_ERROR_MESSAGES.unavailable,
      },
      onRetry: noop,
    });

    expect(markup).toContain('role="alert"');
    expect(markup).toContain('Your decisions were not sent');
    expect(markup).toContain(SAFE_APPROVAL_ERROR_MESSAGES.unavailable);
    expect(markup).toContain('Try again');
    expect(markup).not.toContain('Decisions sent');
  });

  it('renders only the safe error when the quote cannot be opened', () => {
    const markup = render({
      error: {
        code: 'expired',
        context: 'load',
        message: SAFE_APPROVAL_ERROR_MESSAGES.expired,
      },
    });

    expect(markup).toContain('This quote cannot be opened');
    expect(markup).toContain(SAFE_APPROVAL_ERROR_MESSAGES.expired);
    expect(markup).not.toContain('value="approve"');
    expect(markup).not.toContain('Review and confirm');
  });

  it('confirms the decisions that were sent', () => {
    const markup = render({
      outcome: {
        decidedAt: '2026-11-26T09:00:00.000Z',
        decisions: [
          { decision: 'approve', itemId: 'line-001' },
          { decision: 'decline', itemId: 'line-002' },
        ],
        quoteId: 'quote-001',
        status: 'partially_approved',
        version: '2',
      },
      step: 'confirmed',
    });

    expect(markup).toContain('Decisions sent');
    expect(markup).toContain('Approved and declined items recorded');
    expect(markup).toContain('Approved');
    expect(markup).toContain('Declined');
    expect(markup).toContain('typed mock adapter');
  });

  it('explains a revised quote without losing the kept choices', () => {
    const markup = render({
      decisions: { 'line-001': 'approve' },
      revisionNotice:
        'The station revised this quote to version 3. 1 item(s) changed, so they need a new decision. Your other choices were kept.',
    });

    expect(markup).toContain('role="status"');
    expect(markup).toContain('revised this quote to version 3');
    expect(markup).toContain('Your choice: approved');
  });
});
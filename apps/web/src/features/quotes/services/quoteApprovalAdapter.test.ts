import { describe, expect, it } from 'vitest';

import type {
  QuoteApprovalDecision,
  QuoteApprovalSnapshot,
} from '@/types/quoteApprovals';

import {
  createMockQuoteApprovalAdapter,
  SAFE_APPROVAL_ERROR_MESSAGES,
} from './quoteApprovalAdapter';
import {
  createQuoteApprovalFixture,
  customerQuoteApprovalFixture,
  demoApprovalViewer,
} from './quoteApprovalFixtures';

const fixedNow = () => new Date('2026-11-26T09:00:00.000Z');

function decisionsFor(
  quote: QuoteApprovalSnapshot,
  decision: 'approve' | 'decline',
): QuoteApprovalDecision[] {
  return quote.items.map((item) => ({ decision, itemId: item.id }));
}

function submissionFor(
  quote: QuoteApprovalSnapshot,
  decisions: QuoteApprovalDecision[],
  expectedVersion = quote.version,
) {
  return { decisions, expectedVersion, quoteId: quote.quoteId };
}

function createAdapter(
  overrides: Partial<Parameters<typeof createMockQuoteApprovalAdapter>[0]> = {},
) {
  return createMockQuoteApprovalAdapter({
    now: fixedNow,
    quote: customerQuoteApprovalFixture,
    viewer: demoApprovalViewer,
    ...overrides,
  });
}

describe('quoteApprovalAdapter contract', () => {
  it('loads a sent quote for the customer who owns it', async () => {
    const adapter = createAdapter();

    const result = await adapter.loadQuote(customerQuoteApprovalFixture.quoteId);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.quote.quoteNumber).toBe('Q-2026-001');
      expect(result.quote.items).toHaveLength(5);
      expect(result.quote.version).toBe('2');
    }
  });

  it('reports another tenant quote as not found and records nothing', async () => {
    const otherTenantViewer = {
      ...demoApprovalViewer,
      tenantId: 'tenant-other-999',
    };
    const adapter = createAdapter({ viewer: otherTenantViewer });

    const load = await adapter.loadQuote(customerQuoteApprovalFixture.quoteId);
    const submit = await adapter.submitDecisions(
      submissionFor(
        customerQuoteApprovalFixture,
        decisionsFor(customerQuoteApprovalFixture, 'approve'),
      ),
    );

    expect(load.ok).toBe(false);
    expect(submit.ok).toBe(false);

    if (!load.ok && !submit.ok) {
      expect(load.error.code).toBe('not_found');
      expect(submit.error.code).toBe('not_found');
      expect(submit.error.message).toBe(SAFE_APPROVAL_ERROR_MESSAGES.not_found);
    }

    expect(adapter.hasPersistedApproval()).toBe(false);
    expect(adapter.getRecordedDecisions()).toEqual([]);
  });

  it('rejects a viewer without approval permission and keeps no approval', async () => {
    const adapter = createAdapter({
      viewer: { ...demoApprovalViewer, canApprove: false },
    });

    const submit = await adapter.submitDecisions(
      submissionFor(
        customerQuoteApprovalFixture,
        decisionsFor(customerQuoteApprovalFixture, 'approve'),
      ),
    );

    expect(submit.ok).toBe(false);

    if (!submit.ok) {
      expect(submit.error.code).toBe('unauthorized');
      expect(submit.error.message).toBe(SAFE_APPROVAL_ERROR_MESSAGES.unauthorized);
    }

    expect(adapter.hasPersistedApproval()).toBe(false);
    expect(adapter.getRecordedSubmissions()).toEqual([]);
  });

  it('rejects a customer who is not the quote customer', async () => {
    const adapter = createAdapter({
      viewer: { ...demoApprovalViewer, customerId: 'customer-demo-002' },
    });

    const load = await adapter.loadQuote(customerQuoteApprovalFixture.quoteId);

    expect(load.ok).toBe(false);

    if (!load.ok) {
      expect(load.error.code).toBe('unauthorized');
    }
  });

  it('rejects an expired quote with a safe message and no approval', async () => {
    const expiredQuote = createQuoteApprovalFixture({
      expiresAt: '2026-11-25T09:00:00.000Z',
    });
    const adapter = createAdapter({ quote: expiredQuote });

    const submit = await adapter.submitDecisions(
      submissionFor(expiredQuote, decisionsFor(expiredQuote, 'approve')),
    );

    expect(submit.ok).toBe(false);

    if (!submit.ok) {
      expect(submit.error.code).toBe('expired');
      expect(submit.error.message).toBe(SAFE_APPROVAL_ERROR_MESSAGES.expired);
      expect(submit.error.message).not.toContain('expiresAt');
    }

    expect(adapter.hasPersistedApproval()).toBe(false);
  });

  it('requires a decision for every item', async () => {
    const decisions = decisionsFor(customerQuoteApprovalFixture, 'approve').slice(0, 2);
    const adapter = createAdapter();

    const submit = await adapter.submitDecisions(
      submissionFor(customerQuoteApprovalFixture, decisions),
    );

    expect(submit.ok).toBe(false);

    if (!submit.ok) {
      expect(submit.error.code).toBe('incomplete_decisions');
    }

    expect(adapter.hasPersistedApproval()).toBe(false);
  });

  it('returns the revised quote when the submitted version is stale', async () => {
    const adapter = createAdapter();

    const submit = await adapter.submitDecisions(
      submissionFor(
        customerQuoteApprovalFixture,
        decisionsFor(customerQuoteApprovalFixture, 'approve'),
        '1',
      ),
    );

    expect(submit.ok).toBe(false);

    if (!submit.ok) {
      expect(submit.error.code).toBe('stale_quote');
      expect(submit.latest?.version).toBe('2');
    }

    expect(adapter.hasPersistedApproval()).toBe(false);

    const retry = await adapter.submitDecisions(
      submissionFor(
        customerQuoteApprovalFixture,
        decisionsFor(customerQuoteApprovalFixture, 'approve'),
      ),
    );

    expect(retry.ok).toBe(true);
  });

  it('records an approval when every item is approved and reports approved', async () => {
    const adapter = createAdapter();
    const decisions = decisionsFor(customerQuoteApprovalFixture, 'approve');

    const result = await adapter.submitDecisions(
      submissionFor(customerQuoteApprovalFixture, decisions),
    );

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.approval.status).toBe('approved');
      expect(result.approval.decisions).toHaveLength(5);
      expect(result.approval.decidedAt).toBe('2026-11-26T09:00:00.000Z');
    }

    expect(adapter.hasPersistedApproval()).toBe(true);
    expect(adapter.getRecordedDecisions()).toHaveLength(5);
    expect(adapter.getRecordedSubmissions()).toHaveLength(1);
  });

  it('reports partial approval for mixed decisions', async () => {
    const [first, ...rest] = decisionsFor(customerQuoteApprovalFixture, 'approve');
    const adapter = createAdapter();

    const result = await adapter.submitDecisions(
      submissionFor(customerQuoteApprovalFixture, [
        { decision: 'decline', itemId: first.itemId },
        ...rest,
      ]),
    );

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.approval.status).toBe('partially_approved');
    }
  });

  it('reports declined when every item is declined', async () => {
    const adapter = createAdapter();

    const result = await adapter.submitDecisions(
      submissionFor(
        customerQuoteApprovalFixture,
        decisionsFor(customerQuoteApprovalFixture, 'decline'),
      ),
    );

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.approval.status).toBe('declined');
    }
  });

  it('treats an unknown line item as a stale quote', async () => {
    const adapter = createAdapter();
    const decisions = [
      ...decisionsFor(customerQuoteApprovalFixture, 'approve').slice(0, 4),
      { decision: 'approve' as const, itemId: 'line-999' },
    ];

    const result = await adapter.submitDecisions(
      submissionFor(customerQuoteApprovalFixture, decisions),
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.error.code).toBe('stale_quote');
    }

    expect(adapter.hasPersistedApproval()).toBe(false);
  });

  it('keeps no approval after a transport failure and accepts the retry', async () => {
    const adapter = createAdapter({ transportFailureOnce: true });
    const submission = submissionFor(
      customerQuoteApprovalFixture,
      decisionsFor(customerQuoteApprovalFixture, 'approve'),
    );

    const failed = await adapter.submitDecisions(submission);

    expect(failed.ok).toBe(false);

    if (!failed.ok) {
      expect(failed.error.code).toBe('unavailable');
    }

    expect(adapter.hasPersistedApproval()).toBe(false);

    const retried = await adapter.submitDecisions(submission);

    expect(retried.ok).toBe(true);
    expect(adapter.getRecordedDecisions()).toHaveLength(5);
  });

  it('exposes the contract a server adapter must implement', () => {
    const adapter = createAdapter();

    expect(adapter.kind).toBe('mock');
    expect(typeof adapter.loadQuote).toBe('function');
    expect(typeof adapter.submitDecisions).toBe('function');
  });
});
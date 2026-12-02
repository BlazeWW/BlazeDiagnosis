import type {
  QuoteApprovalAdapter,
  QuoteApprovalDecision,
  QuoteApprovalErrorCode,
  QuoteApprovalFailure,
  QuoteApprovalLoadResult,
  QuoteApprovalSnapshot,
  QuoteApprovalStatus,
  QuoteApprovalSubmission,
  QuoteApprovalSubmitResult,
  QuoteApprovalViewer,
} from '@/types/quoteApprovals';

/**
 * BD-024: item-level quote approvals behind a typed adapter.
 *
 * The mock adapter below is the delivery path until the live approval API exists
 * (see BD-022/BD-023). It enforces the same guards a server route must enforce:
 * tenant scope, customer identity, approval permission, expiry and quote version.
 * A failed submission never records an approval.
 */

export const SAFE_APPROVAL_ERROR_MESSAGES: Record<QuoteApprovalErrorCode, string> = {
  expired: 'This quote has expired. Ask your service station for a revised quote.',
  incomplete_decisions: 'Choose approve or decline for every item before confirming.',
  not_found: 'We could not find this quote. Open the link your service station sent you.',
  stale_quote:
    'Your service station revised this quote while you were reviewing it. Check the changes and confirm again.',
  unauthorized: 'You do not have permission to approve this quote.',
  unavailable:
    'Approvals are unavailable right now. Try again in a moment; your choices stay on this screen.',
};

export function quoteApprovalFailure(
  code: QuoteApprovalErrorCode,
  latest?: QuoteApprovalSnapshot,
): QuoteApprovalFailure {
  return {
    error: { code, message: SAFE_APPROVAL_ERROR_MESSAGES[code] },
    ...(latest ? { latest } : {}),
    ok: false,
  };
}

export type MockQuoteApprovalAdapterOptions = {
  now?: () => Date;
  quote: QuoteApprovalSnapshot;
  /** Simulates one transport failure so retry behaviour can be exercised. */
  transportFailureOnce?: boolean;
  viewer: QuoteApprovalViewer;
};

export type MockQuoteApprovalAdapter = QuoteApprovalAdapter & {
  getRecordedDecisions: () => QuoteApprovalDecision[];
  getRecordedSubmissions: () => QuoteApprovalSubmission[];
  hasPersistedApproval: () => boolean;
  /** Simulates the station sending a revised quote while the customer reviews. */
  reviseQuote: (next: QuoteApprovalSnapshot) => void;
};

export function createMockQuoteApprovalAdapter(
  options: MockQuoteApprovalAdapterOptions,
): MockQuoteApprovalAdapter {
  const now = options.now ?? (() => new Date());
  const viewer = options.viewer;
  const recordedDecisions: QuoteApprovalDecision[] = [];
  const recordedSubmissions: QuoteApprovalSubmission[] = [];
  let currentQuote = options.quote;
  let persisted = false;
  let transportFailurePending = options.transportFailureOnce === true;

  function checkAccess(): QuoteApprovalFailure | null {
    // A quote owned by another tenant is reported as missing, never as forbidden.
    if (currentQuote.tenantId !== viewer.tenantId) {
      return quoteApprovalFailure('not_found');
    }

    if (currentQuote.customerId !== viewer.customerId || !viewer.canApprove) {
      return quoteApprovalFailure('unauthorized');
    }

    if (
      currentQuote.expiresAt !== null &&
      Date.parse(currentQuote.expiresAt) <= now().getTime()
    ) {
      return quoteApprovalFailure('expired');
    }

    return null;
  }

  const adapter: MockQuoteApprovalAdapter = {
    kind: 'mock',

    getRecordedDecisions: () => [...recordedDecisions],

    getRecordedSubmissions: () => [...recordedSubmissions],

    hasPersistedApproval: () => persisted,

    async loadQuote(quoteId: string): Promise<QuoteApprovalLoadResult> {
      if (quoteId !== currentQuote.quoteId) {
        return quoteApprovalFailure('not_found');
      }

      const failure = checkAccess();

      if (failure) {
        return failure;
      }

      return { ok: true, quote: currentQuote };
    },

    reviseQuote: (next: QuoteApprovalSnapshot) => {
      currentQuote = next;
    },

    async submitDecisions(
      submission: QuoteApprovalSubmission,
    ): Promise<QuoteApprovalSubmitResult> {
      if (submission.quoteId !== currentQuote.quoteId) {
        return quoteApprovalFailure('not_found');
      }

      const failure = checkAccess();

      if (failure) {
        return failure;
      }

      if (transportFailurePending) {
        transportFailurePending = false;
        return quoteApprovalFailure('unavailable');
      }

      if (submission.expectedVersion !== currentQuote.version) {
        return quoteApprovalFailure('stale_quote', currentQuote);
      }

      const decidableItems = currentQuote.items.filter(
        (item) => item.currentStatus !== 'not_required',
      );
      const decisionByItem = new Map<string, QuoteApprovalDecision>();

      for (const decision of submission.decisions) {
        decisionByItem.set(decision.itemId, decision);
      }

      const unknownItem = [...decisionByItem.keys()].some(
        (itemId) => !decidableItems.some((item) => item.id === itemId),
      );

      if (unknownItem) {
        return quoteApprovalFailure('stale_quote', currentQuote);
      }

      const missingDecision = decidableItems.some(
        (item) => !decisionByItem.has(item.id),
      );

      if (missingDecision) {
        return quoteApprovalFailure('incomplete_decisions');
      }

      const items = currentQuote.items.map((item) => {
        const decision = decisionByItem.get(item.id);

        if (!decision || item.currentStatus === 'not_required') {
          return item;
        }

        return {
          ...item,
          currentStatus: decision.decision === 'approve' ? 'approved' : 'declined',
        } as const;
      });

      // Mirrors the existing server rule in quoteService.recordQuoteLineDecision:
      // every line approved (or not required) => approved, every line declined =>
      // declined, otherwise partially approved.
      const everyApproved = items.every(
        (item) =>
          item.currentStatus === 'approved' || item.currentStatus === 'not_required',
      );
      const everyDeclined = items.every(
        (item) =>
          item.currentStatus === 'declined' || item.currentStatus === 'not_required',
      );
      const status: QuoteApprovalStatus = everyApproved
        ? 'approved'
        : everyDeclined
          ? 'declined'
          : 'partially_approved';

      const decisions = [...decisionByItem.values()];
      const decidedAt = now().toISOString();

      persisted = true;
      recordedDecisions.push(...decisions);
      recordedSubmissions.push(submission);
      currentQuote = { ...currentQuote, items, status };

      return {
        ok: true,
        approval: {
          decidedAt,
          decisions,
          quoteId: currentQuote.quoteId,
          status,
          version: currentQuote.version,
        },
      };
    },
  };

  return adapter;
}
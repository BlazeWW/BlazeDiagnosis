import type {
  QuoteApprovalRequirement,
  QuoteLineCategory,
} from '@/types/quotes';

/**
 * BD-024: customer-facing item-level quote approvals.
 *
 * These types are the contract between the approval UI and an approval adapter.
 * The mock adapter in `features/quotes/services/quoteApprovalAdapter.ts` implements
 * the same contract a future HTTP adapter must implement.
 */

export type QuoteItemDecision = 'approve' | 'decline';

export type QuoteApprovalItemStatus =
  | 'pending'
  | 'approved'
  | 'declined'
  | 'not_required';

export type QuoteApprovalStatus = 'approved' | 'declined' | 'partially_approved';

export type QuoteApprovalSnapshotItem = {
  approvalRequirement: QuoteApprovalRequirement;
  category: QuoteLineCategory;
  currentStatus: QuoteApprovalItemStatus;
  description: string;
  id: string;
  quantity: number;
  taxRate: number;
  /** Unit price in rand, excluding VAT. Line totals are calculated with lib/money/cents. */
  unitPrice: number;
};

export type QuoteApprovalSnapshot = {
  customerId: string;
  /** ISO timestamp, or null when the station has not set an expiry. */
  expiresAt: string | null;
  items: QuoteApprovalSnapshotItem[];
  quoteId: string;
  quoteNumber: string;
  status: QuoteApprovalStatus | 'sent';
  tenantId: string;
  vehicleDescription: string;
  version: string;
};

/** Identity supplied by the server session. Never take these values from the browser. */
export type QuoteApprovalViewer = {
  canApprove: boolean;
  customerId: string;
  tenantId: string;
};

export type QuoteApprovalDecision = {
  decision: QuoteItemDecision;
  itemId: string;
  reason?: string;
};

export type QuoteApprovalSubmission = {
  decisions: QuoteApprovalDecision[];
  /** The quote version the customer was looking at, so a revised quote is detected. */
  expectedVersion: string;
  quoteId: string;
};

export type QuoteApprovalOutcome = {
  decidedAt: string;
  decisions: QuoteApprovalDecision[];
  quoteId: string;
  status: QuoteApprovalStatus;
  version: string;
};

export type QuoteApprovalErrorCode =
  | 'expired'
  | 'incomplete_decisions'
  | 'not_found'
  | 'stale_quote'
  | 'unauthorized'
  | 'unavailable';

export type QuoteApprovalFailure = {
  error: {
    code: QuoteApprovalErrorCode;
    /** Customer-safe text. Never include internal detail, SQL or stack traces. */
    message: string;
  };
  /** Present for `stale_quote` so the screen can show the revised quote. */
  latest?: QuoteApprovalSnapshot;
  ok: false;
};

export type QuoteApprovalLoadResult =
  | { ok: true; quote: QuoteApprovalSnapshot }
  | QuoteApprovalFailure;

export type QuoteApprovalSubmitResult =
  | { ok: true; approval: QuoteApprovalOutcome }
  | QuoteApprovalFailure;

export interface QuoteApprovalAdapter {
  readonly kind: 'http' | 'mock';
  loadQuote(quoteId: string): Promise<QuoteApprovalLoadResult>;
  submitDecisions(
    submission: QuoteApprovalSubmission,
  ): Promise<QuoteApprovalSubmitResult>;
}

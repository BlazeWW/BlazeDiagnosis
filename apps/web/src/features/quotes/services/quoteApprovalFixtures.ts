import type {
  QuoteApprovalSnapshot,
  QuoteApprovalViewer,
} from '@/types/quoteApprovals';

/**
 * BD-024 fixtures. Amounts match the existing demo quote on the customer page
 * (five items, R6 842.50 including 15% VAT) and are not real customer data.
 */

export const demoApprovalViewer: QuoteApprovalViewer = {
  canApprove: true,
  customerId: 'customer-demo-001',
  tenantId: 'tenant-demo-001',
};

export const customerQuoteApprovalFixture: QuoteApprovalSnapshot = {
  customerId: demoApprovalViewer.customerId,
  expiresAt: null,
  items: [
    {
      approvalRequirement: 'required',
      category: 'part',
      currentStatus: 'pending',
      description: 'Front brake pads (set)',
      id: 'line-001',
      quantity: 1,
      taxRate: 15,
      unitPrice: 1180,
    },
    {
      approvalRequirement: 'required',
      category: 'labor',
      currentStatus: 'pending',
      description: 'Brake disc machining',
      id: 'line-002',
      quantity: 2,
      taxRate: 15,
      unitPrice: 380,
    },
    {
      approvalRequirement: 'recommended',
      category: 'consumable',
      currentStatus: 'pending',
      description: 'Brake fluid flush',
      id: 'line-003',
      quantity: 1,
      taxRate: 15,
      unitPrice: 240,
    },
    {
      approvalRequirement: 'recommended',
      category: 'diagnostic',
      currentStatus: 'pending',
      description: 'Brake diagnostics and road test',
      id: 'line-004',
      quantity: 1,
      taxRate: 15,
      unitPrice: 450,
    },
    {
      approvalRequirement: 'optional',
      category: 'part',
      currentStatus: 'pending',
      description: 'Rear calliper replacement',
      id: 'line-005',
      quantity: 2,
      taxRate: 15,
      unitPrice: 1660,
    },
  ],
  quoteId: 'quote-001',
  quoteNumber: 'Q-2026-001',
  status: 'sent',
  tenantId: demoApprovalViewer.tenantId,
  vehicleDescription: '2020 Toyota Hilux 2.8 GD-6 · BLAZE 123 GP',
  version: '2',
};

export function createQuoteApprovalFixture(
  overrides: Partial<QuoteApprovalSnapshot> = {},
): QuoteApprovalSnapshot {
  return {
    ...customerQuoteApprovalFixture,
    quoteId: 'quote-fixture',
    ...overrides,
  };
}
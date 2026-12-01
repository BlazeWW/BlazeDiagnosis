"use client";
import { AppShell } from '@/components/common/appShell';
import {
  FeatureChecklist,
  FeatureMetricGrid,
  FeatureRecordList,
} from '@/components/common/featureDashboard';
import { MobileQuoteApproval } from '@/features/quotes/components/mobile-quote-approval';
import { customerChecklist, customerQuoteRecords } from '@/lib/sampleWorkflows';

export default function CustomerQuotesPage() {
  return (
    <AppShell
      description="Mobile-first quote review with item-level approvals and approval history."
      surface="customer"
      title="Quotes"
    >
      <FeatureMetricGrid
        items={[
          { description: 'Waiting for a decision', label: 'Approval required', value: '1' },
          { description: 'Approved quote items', label: 'Approved', value: '8' },
          { description: 'Declined but retained in history', label: 'Declined', value: '2' },
          { description: 'Available to invoice', label: 'Approved value', value: 'R4,920' },
        ]}
      />

        <MobileQuoteApproval
        quoteNumber="Quote Q-2026-001 · Toyota Hilux"
        quoteStatus="sent"
        initialItems={[
          { id: 'q1-pads', description: 'Front brake pad set', quantity: 1, unitPrice: 1180, type: 'part', isApproved: false },
          { id: 'q1-discs', description: 'Front brake discs', quantity: 1, unitPrice: 1870, type: 'part', isApproved: false },
          { id: 'q1-labour', description: 'Brake fitment labour', quantity: 1, unitPrice: 1450, type: 'labor', isApproved: false },
          { id: 'q1-diag', description: 'Brake system diagnostics', quantity: 1, unitPrice: 850, type: 'diagnostic', isApproved: false },
          { id: 'q1-fluid', description: 'Brake fluid + consumables', quantity: 1, unitPrice: 600, type: 'consumable', isApproved: false },
        ]}
       onConfirm={async (items) => {
       const approved = items.filter((i) => i.decision === 'approved').length;
       const declined = items.filter((i) => i.decision === 'declined').length;
       alert(`Decisions saved! Approved: ${approved}, Declined: ${declined}`);
       }} 
      />

      <FeatureRecordList
        description="Customers can review active quotes and see exactly which items are approved, declined, or still pending."
        items={customerQuoteRecords}
        title="Quote decisions"
      />

      <FeatureChecklist
        description="The next step is connecting this surface to the production quote approval workflow."
        items={customerChecklist}
        title="Quote approval checklist"
      />
    </AppShell>
  );
}

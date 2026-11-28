
import { and, eq, or } from 'drizzle-orm';
import writeAudit from '@/lib/auditWriter';
import { db } from '@/db/client';
import {
  invoiceLineItems,
  invoices,
  quoteLineItems,
  quotes,
} from '@/db/schema';
import { requireTenantPermission } from '@/lib/authorization/guards';
import { calculateDocumentTotals, centsToString } from '@/lib/money/cents';
import { createInvoiceNotificationRecord } from '@/features/notifications/services/notificationService';

/**
 * Creates a new invoice from an approved quote.
 *
 * Reads approved or billable quote line items, calculates invoice totals,
 * writes the invoice and line items, logs an audit event, and creates
 * a notification for the recipient.
 */
export async function createInvoiceFromApprovedQuote(
  tenantId: string,
  quoteId: string,
  userId: string,
  options?: {
    actorUserId?: string;
    notificationRecipientUserId?: string;
  },
) {
  await requireTenantPermission(tenantId, 'invoices.create');

  // Return the transaction result so the caller receives the created invoice.
  return db.transaction(async (tx) => {
    // 1. Fetch the quote using tenant-aware constraints.
    const [quote] = await tx
      .select()
      .from(quotes)
      .where(
        and(
          eq(quotes.tenantId, tenantId),
          eq(quotes.id, quoteId),
        ),
      )
      .limit(1);

    if (!quote) {
      throw new Error('Quote not found.');
    }

    // 2. Prevent invoicing a quote that has already been processed.
    if (quote.status === 'locked') {
      throw new Error(
        'This quote has already been processed and locked.',
      );
    }

    const actorUserId = options?.actorUserId ?? userId;
    const notificationRecipientUserId =
      options?.notificationRecipientUserId ?? quote.customerId;

    // 3. Retrieve only approved or billable line items.
    const billableItems = await tx
      .select()
      .from(quoteLineItems)
      .where(
        and(
          eq(quoteLineItems.tenantId, tenantId),
          eq(quoteLineItems.quoteId, quoteId),
          or(
            eq(quoteLineItems.approvalStatus, 'approved'),
            eq(quoteLineItems.approvalStatus, 'not_required'),
          ),
        ),
      );

    if (billableItems.length === 0) {
      throw new Error(
        'Cannot create an invoice without approved or billable quote items.',
      );
    }

    // 4. Calculate totals using the shared money module.
    const totals = calculateDocumentTotals(
      billableItems.map((item) => ({
        discount: item.discount,
        quantity: item.quantity,
        taxRate: item.taxRate,
        unitPrice: item.unitPrice,
      })),
    );

    // 5. Create the invoice.
    const [invoice] = await tx
      .insert(invoices)
      .values({
        tenantId,
        jobCardId: quote.jobCardId,
        customerId: quote.customerId,
        invoiceNumber: `INV-${Date.now()}`,
        status: 'draft',
        subtotal: centsToString(totals.subtotal),
        taxTotal: centsToString(totals.taxTotal),
        discountTotal: centsToString(totals.discountTotal),
        total: centsToString(totals.total),
      })
      .returning();

    if (!invoice) {
      throw new Error('Failed to create invoice.');
    }

    // 6. Create invoice line items.
    await tx.insert(invoiceLineItems).values(
      billableItems.map((item) => ({
        tenantId,
        invoiceId: invoice.id,
        quoteLineItemId: item.id,
        category: item.category,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: item.taxRate,
        total: item.total,
      })),
    );

    // 7. Lock the quote to prevent double invoicing.
    await tx
      .update(quotes)
      .set({ status: 'locked' })
      .where(
        and(
          eq(quotes.id, quoteId),
          eq(quotes.tenantId, tenantId),
        ),
      );

    // 8. Record the audit event.
    await writeAudit.writeAudit({
      userId: actorUserId,
      action: 'CREATE',
      resource: 'INVOICE',
      resourceId: invoice.id,
      description: `Generated invoice ${invoice.invoiceNumber} from approved quote ${quoteId}. Total: R${invoice.total}`,
    });

    // 9. Create the notification using the same transaction.
    if (notificationRecipientUserId) {
      await createInvoiceNotificationRecord(
  {
    tenantId,
    recipientUserId: notificationRecipientUserId,
    invoiceId: invoice.id,
    eventType: 'invoice_created',
  },
  tx,
);
    }

    // 10. Return the created invoice to the caller.
    return invoice;
  });
}

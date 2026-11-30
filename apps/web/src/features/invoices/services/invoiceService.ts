
import { and, eq, or } from 'drizzle-orm';

import { db } from '@/db/client';
import { invoiceLineItems, invoices, quoteLineItems, quotes } from '@/db/schema';
import { createInvoiceNotificationRecord } from '@/features/notifications/services/notificationService';
import { requireTenantPermission } from '@/lib/authorization/guards';
import writeAudit from '@/lib/auditWriter';
import { calculateDocumentTotals, centsToString } from '@/lib/money/cents';

import { allocateInvoiceNumber } from './invoiceNumbering';

const INVOICEABLE_STATUSES = ['approved', 'partially_approved'] as const;

/**
 * Creates an invoice from an approved quote.
 *
 * The quote row is locked for the duration of the transaction. A retry returns
 * the invoice already associated with the quote. Invoice numbering, invoice
 * lines, quote locking, audit logging, and notification creation all happen
 * within the same transaction.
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

  return db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.tenantId, tenantId), eq(quotes.id, quoteId)))
      .limit(1)
      .for('update');

    if (!quote) {
      throw new Error('Quote not found.');
    }

    // Idempotency: return the invoice created by an earlier request.
    const [existingInvoice] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.tenantId, tenantId), eq(invoices.quoteId, quoteId)))
      .limit(1);

    if (existingInvoice) {
      return existingInvoice;
    }

    if (quote.status === 'locked') {
      throw new Error('This quote has already been processed and locked.');
    }

    if (!(INVOICEABLE_STATUSES as readonly string[]).includes(quote.status)) {
      throw new Error('Only approved quotes can be invoiced.');
    }

    const actorUserId = options?.actorUserId ?? userId;
    const notificationRecipientUserId =
      options?.notificationRecipientUserId ?? quote.customerId;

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

    const totals = calculateDocumentTotals(
      billableItems.map((item) => ({
        discount: item.discount,
        quantity: item.quantity,
        taxRate: item.taxRate,
        unitPrice: item.unitPrice,
      })),
    );

    // Allocate a sequential, tenant-scoped invoice number within this transaction.
    const issuedAt = new Date();
    const invoiceNumber = await allocateInvoiceNumber(tx, tenantId, issuedAt);

    const [invoice] = await tx
      .insert(invoices)
      .values({
        tenantId,
        jobCardId: quote.jobCardId,
        customerId: quote.customerId,
        quoteId,
        invoiceNumber,
        status: 'issued',
        issuedAt,
        subtotal: centsToString(totals.subtotal),
        taxTotal: centsToString(totals.taxTotal),
        discountTotal: centsToString(totals.discountTotal),
        total: centsToString(totals.total),
      })
      .returning();

    if (!invoice) {
      throw new Error('Failed to create invoice.');
    }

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

    await tx
      .update(quotes)
      .set({ status: 'locked' })
      .where(and(eq(quotes.id, quoteId), eq(quotes.tenantId, tenantId)));

    await writeAudit.writeAudit({
      userId: actorUserId,
      action: 'CREATE',
      resource: 'INVOICE',
      resourceId: invoice.id,
      description: `Issued invoice ${invoice.invoiceNumber} from quote ${quoteId}. Total: R${invoice.total}`,
    });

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

    return invoice;
  });
}

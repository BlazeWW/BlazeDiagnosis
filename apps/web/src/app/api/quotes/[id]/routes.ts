
import { z } from 'zod';

import {
  getQuoteWithItems,
  updateQuoteDraft,
} from '@/features/quotes';
import { apiError, apiOk, handleApiError } from '@/lib/api/response';
import { requireTenantContext } from '@/lib/tenancy/tenantContext';
import type { ApiRouteContext } from '@/types/api';

const routeName = '/api/quotes/[id]';

const quoteIdSchema = z.string().uuid('A valid quote ID is required.');

const updateQuoteSchema = z.object({
  customerId: z.string().uuid('A valid customer ID is required.'),
  jobCardId: z.string().uuid('A valid job card ID is required.'),
  lineItems: z.array(
    z.object({
      description: z.string().trim().min(1, 'Line item description is required.'),
      quantity: z.number().positive('Quantity must be greater than zero.'),
      type: z.enum([
        'part',
        'labor',
        'diagnostic',
        'consumable',
        'optional_service',
      ]).default('part'),
      unitPrice: z.number().positive('Unit price must be greater than zero.'),
    }),
  ).default([]),
});

function handleQuoteError(route: string, error: unknown) {
  if (error instanceof Error) {
    if (error.message === 'Quote not found.') {
      return apiError('NOT_FOUND', 'Quote not found.', 404);
    }

    if (
      error.message ===
      'The selected job card or customer is invalid for this tenant.'
    ) {
      return apiError(
        'BAD_REQUEST',
        'The selected customer and job card are invalid for this tenant.',
        422,
      );
    }

    if (error.message === 'Only draft quotes can be updated.') {
      return apiError(
        'BAD_REQUEST',
        'Only draft quotes can be updated.',
        409,
      );
    }
  }

  return handleApiError(route, error);
}

/**
 * GET /api/quotes/:id
 * Retrieves one quote and its line items.
 */
export async function GET(
  _request: Request,
  { params }: ApiRouteContext,
) {
  try {
    const { id } = await params;
    const quoteId = quoteIdSchema.parse(id);

    const tenant = await requireTenantContext();

    const quote = await getQuoteWithItems(
      tenant.tenantId,
      quoteId,
    );

    if (!quote) {
      return apiError('NOT_FOUND', 'Quote not found.', 404, {
        id: quoteId,
      });
    }

    return apiOk({ quote });
  } catch (error) {
    return handleQuoteError(`GET ${routeName}`, error);
  }
}

/**
 * PUT /api/quotes/:id
 * Updates an existing draft quote and its line items.
 */
export async function PUT(
  request: Request,
  { params }: ApiRouteContext,
) {
  try {
    const { id } = await params;
    const quoteId = quoteIdSchema.parse(id);

    const tenant = await requireTenantContext();

    const input = updateQuoteSchema.parse(await request.json());

    const result = await updateQuoteDraft(
      tenant.tenantId,
      quoteId,
      input,
    );

    return apiOk(result);
  } catch (error) {
    return handleQuoteError(`PUT ${routeName}`, error);
  }
}


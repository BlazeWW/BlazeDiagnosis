
import { z } from 'zod';

import { createQuoteRevision } from '@/features/quotes';
import {
  ApiRequestError,
  apiCreated,
  handleApiError,
} from '@/lib/api/response';
import { requireTenantContext } from '@/lib/tenancy/tenantContext';
import { requireUser } from '@/lib/auth/session';

const routeName = '/api/quotes/[id]/revisions';

const paramsSchema = z.object({
    id: z.string().uuid('A valid quote ID is required.'),
});

const revisionSchema = z.object({
    reason: z
        .string()
        .trim()
        .min(1, 'A revision reason is required.')
        .max(1000, 'Revision reason cannot exceed 1000 characters.'),
});

type RouteContext = {
    params: Promise<{ id: string }>;
};

export async function POST(
    request: Request,
    context: RouteContext,
) {
    try {
        // Get authenticated tenant.
        const tenant = await requireTenantContext();

        // Get authenticated user.
        const user = await requireUser();

        // Validate quote ID.
        const { id: quoteId } = paramsSchema.parse(
            await context.params,
        );

        // Validate request body.
        const input = revisionSchema.parse(await request.json());

        // Create the revision using authenticated identity.
        let revision;

try {
  revision = await createQuoteRevision(
    tenant.tenantId,
    quoteId,
    user.id,
    input.reason,
  );
} catch (error) {
  if (error instanceof Error && error.message === 'Quote not found.') {
    throw new ApiRequestError(
      'NOT_FOUND',
      404,
      'Quote not found.',
    );
  }

  throw error;
}

        return apiCreated(revision);
    } catch (error) {
        return handleApiError(`POST ${routeName}`, error);
    }
}

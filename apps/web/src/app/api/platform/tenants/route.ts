
import { z } from 'zod';
import { requirePermission } from '@/lib/authorization/guards';
import { createTenant } from '@/features/tenants/services/tenantService';
import {
  apiCreated,
  handleApiError,
} from '@/lib/api/response';

const createTenantSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Slug must contain lowercase letters, numbers and hyphens.',
    ),
  legalName: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  try {
    let body: unknown;
await requirePermission('platform.tenants.manage');
    try {
      body = await request.json();
    } catch {
      return Response.json(
        {
          success: false,
          error: {
            code: 'BAD_REQUEST',
            message: 'Request body must contain valid JSON.',
          },
        },
        { status: 400 },
      );
    }

    const result = createTenantSchema.safeParse(body);

    if (!result.success) {
      return Response.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Please check the tenant details.',
            details: result.error.flatten(),
          },
        },
        { status: 422 },
      );
    }

    // createTenant performs the platform permission check.
    const tenant = await createTenant({
      name: result.data.name,
      slug: result.data.slug,
      legalName: result.data.legalName || undefined,
    });

    return apiCreated({
      message: 'Tenant created successfully.',
      tenant,
    });
  } catch (error) {
    return handleApiError('POST /api/platform/tenants', error);
  }
}

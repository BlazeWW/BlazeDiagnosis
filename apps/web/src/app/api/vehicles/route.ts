import { and, asc , eq , ilike , or } from 'drizzle-orm';

import { db } from '@/db/client';
import { vehicles } from '@/db/schema/vehicles';
import { createVehicleSchema } from '@/features/vehicles/schemas/vehicleSchema';
import { createVehicle , searchVehicles } from '@/features/vehicles/services/vehicleService';
import { apiCreated, apiOk, handleApiError } from '@/lib/api/response';
import { requireTenantContext } from '@/lib/tenancy/tenantContext';

const routeName = '/api/vehicles';

export async function GET(request: Request) {
  try {
    const tenant = await requireTenantContext();

    const { searchParams } = new URL(request.url);

    const query = searchParams.get('q') ?? '';
    const page = Number(searchParams.get('page') ?? '1');
    const pageSize = Number(searchParams.get('pageSize') ?? '10');

    const data = await searchVehicles(
      tenant.tenantId,
      query,
      page,
      pageSize,
    );

    return apiOk({ vehicles: data }, { meta: { count: data.length } });
  } catch (error) {
    return handleApiError(`GET ${routeName}`, error);
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireTenantContext();
    const input = createVehicleSchema.parse(await request.json());
    const vehicle = await createVehicle(tenant.tenantId, input);

    return apiCreated({ vehicle });
  } catch (error) {
    return handleApiError(`POST ${routeName}`, error);
  }
}

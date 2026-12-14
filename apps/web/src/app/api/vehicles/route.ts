import { and, asc, desc, eq, ilike, or } from 'drizzle-orm';

import { db } from '@/db/client';
import { vehicles } from '@/db/schema/vehicles';
import { createVehicleSchema } from '@/features/vehicles/schemas/vehicleSchema';
import { createVehicle } from '@/features/vehicles/services/vehicleService';
import { ApiRequestError, apiCreated, apiOk, handleApiError } from '@/lib/api/response';
import { requireTenantContext } from '@/lib/tenancy/tenantContext';
import { requireTenantPermission, TenantAccessError } from '@/lib/authorization/guards';
import { escapeLikeSearch } from '@/lib/search/escapeLikeSearch';

const routeName = '/api/vehicles';

export async function GET(request: Request) {
  try {
    const tenant = await requireTenantContext();
    await requireTenantPermission(tenant.tenantId, 'vehicles.read');
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('q') ?? '').trim();
    const pattern = `%${escapeLikeSearch(search)}%`;
    const fuel = (searchParams.get('fuel') ?? '').trim();
    const condition = and(
      eq(vehicles.tenantId, tenant.tenantId),
      eq(vehicles.isArchived, false),
      search ? or(
        ilike(vehicles.registrationNumber, pattern),
        ilike(vehicles.vin, pattern),
        ilike(vehicles.make, pattern),
        ilike(vehicles.model, pattern),
      ) : undefined,
      fuel ? ilike(vehicles.fuelType, `%${escapeLikeSearch(fuel)}%`) : undefined,
    );
    if (searchParams.has('page')) {
      const rawPage = searchParams.get('page') ?? '';
      const rawPageSize = searchParams.get('pageSize') ?? '25';
      const sort = searchParams.get('sort') ?? 'asc';
      const page = Number(rawPage);
      const pageSize = Number(rawPageSize);
      if (!/^\d+$/.test(rawPage) || !/^\d+$/.test(rawPageSize) ||
        !Number.isSafeInteger(page) || page < 1 ||
        !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100 ||
        !Number.isSafeInteger((page - 1) * pageSize) ||
        (sort !== 'asc' && sort !== 'desc')) {
        throw new ApiRequestError('VALIDATION_ERROR', 400, 'Invalid pagination parameters.');
      }
      const rows = await db.select().from(vehicles).where(condition)
        .orderBy(
          sort === 'desc' ? desc(vehicles.make) : asc(vehicles.make),
          sort === 'desc' ? desc(vehicles.model) : asc(vehicles.model),
          asc(vehicles.id),
        )
        .limit(pageSize + 1).offset((page - 1) * pageSize);
      const data = rows.slice(0, pageSize);
      const hasMore = rows.length > pageSize;
      return apiOk({ vehicles: data, hasMore }, { meta: { count: data.length, page, pageSize, hasMore } });
    }
    const data = await db
      .select()
      .from(vehicles)
      .where(condition)
      .orderBy(asc(vehicles.make), asc(vehicles.model), asc(vehicles.id));

    return apiOk({ vehicles: data }, { meta: { count: data.length } });
  } catch (error) {
    return handleApiError(`GET ${routeName}`, error);
  }
}

export async function POST(request: Request) {
  try {
    const tenant = await requireTenantContext();
    const rawBody = await request.json();

    if (rawBody.tenantId && rawBody.tenantId !== tenant.tenantId) {
      throw new TenantAccessError('Submitted tenant ID conflicts with authenticated session tenant.');
    }

    const input = createVehicleSchema.parse(rawBody);
    const vehicle = await createVehicle(tenant.tenantId, input);

    return apiCreated({ vehicle });
  } catch (error) {
    return handleApiError(`POST ${routeName}`, error);
  }
}



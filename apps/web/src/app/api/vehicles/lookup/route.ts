import {
  apiOk,
  handleApiError,
  handleMissingSearchParam,
  MissingSearchParamError,
  requireSearchParam,
} from '@/lib/api/response';

import { requireTenantPermission } from '@/lib/authorization/guards';
import { lookupVehicleByVin } from '@/lib/providers/vehicle/registry';
import { requireTenantContext } from '@/lib/tenancy/tenantContext';

const routeName = '/api/vehicles/lookup';

export async function GET(request: Request) {
  try {
    const tenant = await requireTenantContext();
    await requireTenantPermission(
      tenant.tenantId,
      'vehicles.read',
    )

    const { searchParams } = new URL(request.url);

    const vin = requireSearchParam(searchParams, 'vin');
    if (vin.length < 7) {
      throw new Error('VIN must be at least 7 characters.');
    }

    const result = await lookupVehicleByVin(vin);

    return apiOk(result);
  } catch (error) {
    if (error instanceof MissingSearchParamError) {
      return handleMissingSearchParam(error);
    }

    return handleApiError(`GET ${routeName}`, error);
  }
}

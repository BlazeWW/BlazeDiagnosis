import { createCustomerSchema } from '@/features/customers/schemas/customerSchema';
import {
  createCustomer,
  searchCustomers,
  searchCustomersPage,
} from '@/features/customers/services/customerService';
import { ApiRequestError, apiCreated, apiOk, handleApiError } from '@/lib/api/response';
import { requireTenantContext } from '@/lib/tenancy/tenantContext';
import { TenantAccessError } from '@/lib/authorization/guards';

const routeName = '/api/customers';

export async function GET(request: Request) {
  try {
    const tenant = await requireTenantContext();
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') ?? '';
    if (searchParams.has('page')) {
      const rawPage = searchParams.get('page') ?? '';
      const rawPageSize = searchParams.get('pageSize') ?? '25';
      const sort = searchParams.get('sort') ?? 'asc';
      const contact = searchParams.get('contact') ?? 'all';
      const page = Number(rawPage);
      const pageSize = Number(rawPageSize);
      if (!/^\d+$/.test(rawPage) || !/^\d+$/.test(rawPageSize) ||
        !Number.isSafeInteger(page) || page < 1 ||
        !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100 ||
        !Number.isSafeInteger((page - 1) * pageSize) ||
        (sort !== 'asc' && sort !== 'desc') ||
        (contact !== 'all' && contact !== 'email' && contact !== 'phone')) {
        throw new ApiRequestError('VALIDATION_ERROR', 400, 'Invalid pagination parameters.');
      }
      const result = await searchCustomersPage(tenant.tenantId, query, page, pageSize, sort, contact);
      return apiOk(result, { meta: { count: result.customers.length, page, pageSize, hasMore: result.hasMore } });
    }
    const customers = await searchCustomers(tenant.tenantId, query);

    return apiOk({ customers }, { meta: { count: customers.length } });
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

    const input = createCustomerSchema.parse(rawBody);
    const customer = await createCustomer(tenant.tenantId, input);

    return apiCreated({ customer });
  } catch (error) {
    return handleApiError(`POST ${routeName}`, error);
  }
}


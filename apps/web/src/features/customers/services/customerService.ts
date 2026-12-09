import { and, asc, desc, eq, ilike, ne, or, sql } from 'drizzle-orm';

import { db } from '@/db/client';
import { customers } from '@/db/schema';
import { createVehicle } from '@/features/vehicles/services/vehicleService';
import { ApiRequestError } from '@/lib/api/response';
import { requireTenantPermission } from '@/lib/authorization/guards';
import { escapeLikeSearch } from '@/lib/search/escapeLikeSearch';

import type {
  CreateCustomerInput,
  UpdateCustomerInput,
} from '../schemas/customerSchema';
import type { CustomerVehicleIntakeInput } from '../schemas/customerVehicleIntakeSchema';

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function assertUniqueCustomerContacts(
  tenantId: string,
  contacts: { email?: string | null; phone?: string | null },
  excludeCustomerId?: string,
  transaction?: DbTransaction,
) {
  const client = transaction ?? db;
  if (contacts.phone) {
    const [existingPhone] = await client
      .select({ id: customers.id })
      .from(customers)
      .where(
        and(
          eq(customers.tenantId, tenantId),
          eq(customers.isArchived, false),
          eq(customers.phone, contacts.phone),
          excludeCustomerId ? ne(customers.id, excludeCustomerId) : undefined,
        ),
      )
      .limit(1);

    if (existingPhone) {
      throw new ApiRequestError(
        'CONFLICT',
        409,
        'A customer with the same phone number already exists in this tenant.',
      );
    }
  }

  if (contacts.email) {
    const [existingEmail] = await client
      .select({ id: customers.id })
      .from(customers)
      .where(
        and(
          eq(customers.tenantId, tenantId),
          eq(customers.isArchived, false),
          eq(customers.email, contacts.email),
          excludeCustomerId ? ne(customers.id, excludeCustomerId) : undefined,
        ),
      )
      .limit(1);

    if (existingEmail) {
      throw new ApiRequestError(
        'CONFLICT',
        409,
        'A customer with the same email address already exists in this tenant.',
      );
    }
  }
}

export async function createCustomer(
  tenantId: string,
  input: CreateCustomerInput,
  transaction?: DbTransaction,
) {
  await requireTenantPermission(tenantId, 'customers.write');
  const client = transaction ?? db;

  await assertUniqueCustomerContacts(tenantId, {
    email: input.email,
    phone: input.phone,
  }, undefined, transaction);

  const [customer] = await client
    .insert(customers)
    .values({
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      notes: input.notes,
      phone: input.phone,
      preferredLocale: input.preferredLocale,
      tenantId,
    })
    .returning();

  return customer;
}

export async function searchCustomers(tenantId: string, query: string) {
  await requireTenantPermission(tenantId, 'customers.read');

  return db
    .select()
    .from(customers)
    .where(
      and(
        eq(customers.tenantId, tenantId),
        eq(customers.isArchived, false),
        customerSearchCondition(query),
      ),
    );
}

function customerSearchCondition(query: string) {
  const search = query.trim();
  if (!search) return undefined;
  const pattern = `%${escapeLikeSearch(search)}%`;
  return or(
    ilike(customers.firstName, pattern),
    ilike(customers.lastName, pattern),
    ilike(sql`${customers.firstName} || ' ' || ${customers.lastName}`, pattern),
    ilike(customers.email, pattern),
    ilike(customers.phone, pattern),
  );
}

export async function searchCustomersPage(
  tenantId: string,
  query: string,
  page: number,
  pageSize: number,
  sort: 'asc' | 'desc' = 'asc',
  contact: 'all' | 'email' | 'phone' = 'all',
) {
  await requireTenantPermission(tenantId, 'customers.read');
  const matches = customerSearchCondition(query);
  const rows = await db
    .select()
    .from(customers)
    .where(and(
      eq(customers.tenantId, tenantId),
      eq(customers.isArchived, false),
      matches,
      contact === 'email' ? ne(customers.email, '') : undefined,
      contact === 'phone' ? ne(customers.phone, '') : undefined,
    ))
    .orderBy(
      sort === 'desc' ? desc(customers.lastName) : asc(customers.lastName),
      sort === 'desc' ? desc(customers.firstName) : asc(customers.firstName),
      asc(customers.id),
    )
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  return { customers: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export async function getCustomerById(tenantId: string, customerId: string) {
  await requireTenantPermission(tenantId, 'customers.read');

  const [customer] = await db
    .select()
    .from(customers)
    .where(
      and(
        eq(customers.tenantId, tenantId),
        eq(customers.id, customerId),
        eq(customers.isArchived, false),
      ),
    )
    .limit(1);

  return customer ?? null;
}

export async function updateCustomer(
  tenantId: string,
  customerId: string,
  input: UpdateCustomerInput,
) {
  await requireTenantPermission(tenantId, 'customers.write');

  const existing = await getCustomerById(tenantId, customerId);
  if (!existing) {
    throw new ApiRequestError('NOT_FOUND', 404, 'Customer not found.');
  }

  await assertUniqueCustomerContacts(
    tenantId,
    {
      email: input.email,
      phone: input.phone,
    },
    customerId,
  );

  const data = {
    ...(input.email !== undefined && { email: input.email }),
    ...(input.firstName !== undefined && { firstName: input.firstName }),
    ...(input.lastName !== undefined && { lastName: input.lastName }),
    ...(input.notes !== undefined && { notes: input.notes }),
    ...(input.phone !== undefined && { phone: input.phone }),
    ...(input.preferredLocale !== undefined && {
      preferredLocale: input.preferredLocale,
    }),
    updatedAt: new Date(),
  };

  const [customer] = await db
    .update(customers)
    .set(data)
    .where(
      and(
        eq(customers.tenantId, tenantId),
        eq(customers.id, customerId),
        eq(customers.isArchived, false),
      ),
    )
    .returning();

  if (!customer) {
    throw new ApiRequestError('NOT_FOUND', 404, 'Customer not found.');
  }

  return customer;
}

export async function deleteCustomer(tenantId: string, customerId: string) {
  await requireTenantPermission(tenantId, 'customers.write');

  const [archived] = await db
    .update(customers)
    .set({
      isArchived: true,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(customers.tenantId, tenantId),
        eq(customers.id, customerId),
        eq(customers.isArchived, false),
      ),
    )
    .returning({ id: customers.id });

  if (!archived) {
    throw new ApiRequestError('NOT_FOUND', 404, 'Customer not found.');
  }
}

export async function createCustomerVehicleIntake(
  tenantId: string,
  input: CustomerVehicleIntakeInput,
) {
  return db.transaction(async (transaction) => {
    const customer = await createCustomer(tenantId, {
      email: input.customer.email || undefined,
      firstName: input.customer.firstName,
      lastName: input.customer.lastName,
      notes: [
        input.customer.notes,
        input.customer.address,
        input.customer.companyName,
      ]
        .filter(Boolean)
        .join('\n'),
      phone: input.customer.phone || undefined,
      preferredLocale: 'en',
    }, transaction);

    const vehicle = await createVehicle(tenantId, {
      color: input.vehicle.color || undefined,
      engineDetails: input.vehicle.engineDetails || undefined,
      fuelType: input.vehicle.fuelType || undefined,
      make: input.vehicle.make,
      mileage:
        typeof input.vehicle.mileage === 'number'
          ? input.vehicle.mileage
          : undefined,
      model: input.vehicle.model,
      notes: input.vehicle.notes || undefined,
      primaryCustomerId: customer.id,
      registrationNumber: input.vehicle.registrationNumber,
      transmission: input.vehicle.transmission || undefined,
      vin: input.vehicle.vin || undefined,
      year:
        typeof input.vehicle.year === 'number' ? input.vehicle.year : undefined,
    }, transaction);

    return { customer, vehicle };
  });
}


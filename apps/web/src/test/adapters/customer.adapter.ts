import type {
  CreateCustomerInput,
  UpdateCustomerInput,
} from '@/features/customers/schemas/customerSchema';
import { ApiRequestError } from '@/lib/api/response';
import {
  createCustomerFixture,
  type CustomerFixture,
} from '@/test/fixtures/customer.fixtures';

// Defines the operations supported by the in-memory customer adapter
export type CustomerAdapter = {
  createCustomer(
    tenantId: string,
    input: CreateCustomerInput,
  ): Promise<CustomerFixture>;
  searchCustomers(
    tenantId: string,
    query: string,
  ): Promise<CustomerFixture[]>;
  getCustomerById(
    tenantId: string,
    customerId: string,
  ): Promise<CustomerFixture | null>;
  updateCustomer(
    tenantId: string,
    customerId: string,
    input: UpdateCustomerInput,
  ): Promise<CustomerFixture>;
  deleteCustomer(
    tenantId: string,
    customerId: string,
  ): Promise<void>;
};

// Creates an isolated in-memory customer adapter for tests
export function createInMemoryCustomerAdapter(
  initialCustomers: CustomerFixture[] = [],
): CustomerAdapter {
  const customers = [...initialCustomers];
  let nextId = 100;

  function findCustomer(tenantId: string, customerId: string) {
    return customers.find(
      (customer) =>
        customer.tenantId === tenantId &&
        customer.id === customerId &&
        !customer.isArchived,
    );
  }

  function assertUniqueContacts(
  tenantId: string,
  contacts: { email?: string | null; phone?: string | null },
  excludeCustomerId?: string,
) {
  // Check whether the phone number already exists in this tenant
  if (contacts.phone) {
    const duplicatePhone = customers.find(
      (customer) =>
        customer.tenantId === tenantId &&
        !customer.isArchived &&
        customer.id !== excludeCustomerId &&
        customer.phone === contacts.phone,
    );

    if (duplicatePhone) {
      throw new ApiRequestError(
        'CONFLICT',
        409,
        'A customer with the same phone number already exists in this tenant.',
      );
    }
  }

  // Check whether the email address already exists in this tenant
  if (contacts.email) {
    const duplicateEmail = customers.find(
      (customer) =>
        customer.tenantId === tenantId &&
        !customer.isArchived &&
        customer.id !== excludeCustomerId &&
        customer.email === contacts.email,
    );

    if (duplicateEmail) {
      throw new ApiRequestError(
        'CONFLICT',
        409,
        'A customer with the same email address already exists in this tenant.',
      );
    }
  }
}

  return {
    async createCustomer(tenantId, input) {
      assertUniqueContacts(tenantId, {
        email: input.email,
        phone: input.phone,
      });

      const customer = createCustomerFixture({
        id: `00000000-0000-0000-0000-${String(nextId++).padStart(12, '0')}`,
        tenantId,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email ?? null,
        phone: input.phone ?? null,
        notes: input.notes ?? null,
        preferredLocale: input.preferredLocale,
      });

      customers.push(customer);
      return customer;
    },

    async searchCustomers(tenantId, query) {
      const searchTerm = query.trim().toLowerCase();

      return customers.filter(
        (customer) =>
          customer.tenantId === tenantId &&
          !customer.isArchived &&
          (!searchTerm ||
            `${customer.firstName} ${customer.lastName} ${customer.email ?? ''} ${customer.phone ?? ''}`
              .toLowerCase()
              .includes(searchTerm)),
      );
    },

    async getCustomerById(tenantId, customerId) {
      return findCustomer(tenantId, customerId) ?? null;
    },

    async updateCustomer(tenantId, customerId, input) {
      const customer = findCustomer(tenantId, customerId);

      if (!customer) {
        throw new ApiRequestError('NOT_FOUND', 404, 'Customer not found.');
      }

      assertUniqueContacts(
        tenantId,
        { email: input.email, phone: input.phone },
        customerId,
      );

      Object.assign(customer, input, { updatedAt: new Date() });
      return customer;
    },

    async deleteCustomer(tenantId, customerId) {
      const customer = findCustomer(tenantId, customerId);

      if (!customer) {
        throw new ApiRequestError('NOT_FOUND', 404, 'Customer not found.');
      }

      customer.isArchived = true;
      customer.updatedAt = new Date();
    },
  };
}


import { describe, expect, it } from 'vitest';

import { createInMemoryCustomerAdapter } from './customer.adapter';
import { createCustomerFixture } from '@/test/fixtures/customer.fixtures';
import {
  TENANT_A_ID,
  TENANT_B_ID,
} from '@/test/fixtures/tenant.fixtures';

describe('In-memory customer adapter', () => {
  it('keeps customers isolated between tenants', async () => {
    const tenantACustomer = createCustomerFixture();
    const tenantBCustomer = createCustomerFixture({
      id: '00000000-0000-0000-0000-000000000099',
      tenantId: TENANT_B_ID,
      firstName: 'John',
      lastName: 'Smith',
      email: 'john.smith@tenant-b.test',
    });

    const adapter = createInMemoryCustomerAdapter([
      tenantACustomer,
      tenantBCustomer,
    ]);

    expect(
      await adapter.getCustomerById(TENANT_A_ID, tenantACustomer.id),
    ).toEqual(tenantACustomer);

    expect(
      await adapter.getCustomerById(TENANT_A_ID, tenantBCustomer.id),
    ).toBeNull();

    expect(await adapter.searchCustomers(TENANT_A_ID, '')).toHaveLength(1);
  });

  it('rejects updates to another tenant customer', async () => {
    const tenantBCustomer = createCustomerFixture({
      id: '00000000-0000-0000-0000-000000000099',
      tenantId: TENANT_B_ID,
    });

    const adapter = createInMemoryCustomerAdapter([tenantBCustomer]);

    await expect(
      adapter.updateCustomer(TENANT_A_ID, tenantBCustomer.id, {
        firstName: 'Updated',
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
  });

  it('creates a customer for the specified tenant', async () => {
    const adapter = createInMemoryCustomerAdapter();

    const customer = await adapter.createCustomer(TENANT_B_ID, {
      firstName: 'John',
      lastName: 'Smith',
      email: 'john.smith@tenant-b.test',
      phone: '0123456789',
      preferredLocale: 'en',
    });

    expect(customer.tenantId).toBe(TENANT_B_ID);
    expect(customer.firstName).toBe('John');
    expect(customer.isArchived).toBe(false);
  });

  it('rejects duplicate customer email addresses within the same tenant', async () => {
    const existingCustomer = createCustomerFixture();

    const adapter = createInMemoryCustomerAdapter([existingCustomer]);

    await expect(
      adapter.createCustomer(TENANT_A_ID, {
        firstName: 'Another',
        lastName: 'Customer',
        email: existingCustomer.email!,
        preferredLocale: 'en',
      }),
    ).rejects.toMatchObject({
      code: 'CONFLICT',
      status: 409,
    });
  });

    it('rejects duplicate customer phone numbers within the same tenant', async () => {
    const existingCustomer = createCustomerFixture();

    const adapter = createInMemoryCustomerAdapter([existingCustomer]);

    await expect(
      adapter.createCustomer(TENANT_A_ID, {
        firstName: 'Another',
        lastName: 'Customer',
        phone: existingCustomer.phone!,
        preferredLocale: 'en',
      }),
    ).rejects.toMatchObject({
      code: 'CONFLICT',
      status: 409,
    });
  });

    it('updates a customer belonging to the specified tenant', async () => {
    const existingCustomer = createCustomerFixture();
    const adapter = createInMemoryCustomerAdapter([existingCustomer]);

    const updatedCustomer = await adapter.updateCustomer(
      TENANT_A_ID,
      existingCustomer.id,
      { firstName: 'Updated' },
    );

    expect(updatedCustomer.firstName).toBe('Updated');
    expect(updatedCustomer.tenantId).toBe(TENANT_A_ID);
  });

    it('rejects updates that introduce duplicate customer contact details', async () => {
    const existingCustomer = createCustomerFixture({
      id: '00000000-0000-0000-0000-000000000010',
    });

    const customerToUpdate = createCustomerFixture({
      id: '00000000-0000-0000-0000-000000000011',
      email: 'another.customer@tenant-a.test',
      phone: '0111111111',
    });

    const adapter = createInMemoryCustomerAdapter([
      existingCustomer,
      customerToUpdate,
    ]);

    await expect(
      adapter.updateCustomer(TENANT_A_ID, customerToUpdate.id, {
        email: existingCustomer.email,
      }),
    ).rejects.toMatchObject({
      code: 'CONFLICT',
      status: 409,
    });
  });

    it('searches customers by name, email, and phone number', async () => {
    const customer = createCustomerFixture();
    const adapter = createInMemoryCustomerAdapter([customer]);

    expect(await adapter.searchCustomers(TENANT_A_ID, 'Jane')).toHaveLength(1);
    expect(
      await adapter.searchCustomers(TENANT_A_ID, 'jane.doe@tenant-a.test'),
    ).toHaveLength(1);
    expect(
      await adapter.searchCustomers(TENANT_A_ID, '0123456789'),
    ).toHaveLength(1);
    expect(await adapter.searchCustomers(TENANT_A_ID, 'Unknown')).toHaveLength(0);
  });

    it('archives a customer when it is deleted', async () => {
    const customer = createCustomerFixture();
    const adapter = createInMemoryCustomerAdapter([customer]);

    await adapter.deleteCustomer(TENANT_A_ID, customer.id);

    expect(
      await adapter.getCustomerById(TENANT_A_ID, customer.id),
    ).toBeNull();

    expect(
      await adapter.searchCustomers(TENANT_A_ID, ''),
    ).toHaveLength(0);
  });
});

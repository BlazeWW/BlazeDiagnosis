import { describe, expect, it } from 'vitest';

import { createCustomerSchema, updateCustomerSchema } from './customerSchema';
import { customerVehicleIntakeSchema } from './customerVehicleIntakeSchema';

describe('customer schemas', () => {
  it('defaults preferred locale when creating a customer', () => {
    expect(
      createCustomerSchema.parse({ firstName: 'Ben', lastName: 'Henning' }),
    ).toMatchObject({
      firstName: 'Ben',
      lastName: 'Henning',
      preferredLocale: 'en',
    });
  });

  it('rejects customers with a missing first or last name', () => {
    expect(() =>
      createCustomerSchema.parse({ lastName: 'Henning' }),
    ).toThrow();

    expect(() =>
      createCustomerSchema.parse({ firstName: 'Ben' }),
    ).toThrow();
  });

  it('allows partial customer updates', () => {
    expect(updateCustomerSchema.parse({ firstName: 'Jane' })).toEqual({
      firstName: 'Jane',
    });
  });

  it('rejects invalid customer email addresses', () => {
    expect(() =>
      createCustomerSchema.parse({
        email: 'not-an-email',
        firstName: 'Ben',
        lastName: 'Henning',
      }),
    ).toThrow();
  });

  it('coerces vehicle intake numeric strings from wizard form payloads', () => {
    const parsed = customerVehicleIntakeSchema.parse({
      customer: {
        email: '',
        firstName: 'Jane',
        lastName: 'Customer',
        phone: '0820000000',
      },
      vehicle: {
        make: 'Toyota',
        mileage: '125000',
        model: 'Hilux',
        registrationNumber: 'CA123456',
        year: '2020',
      },
    });

    expect(parsed.customer.email).toBeUndefined();
    expect(parsed.vehicle.mileage).toBe(125000);
    expect(parsed.vehicle.year).toBe(2020);
  });

  it('requires a reachable contact and rejects whitespace-only names', () => {
    const customer = { firstName: ' ', lastName: 'Customer', email: '', phone: '' };
    const result = customerVehicleIntakeSchema.safeParse({
      customer,
      vehicle: { make: 'Toyota', model: 'Hilux', registrationNumber: 'CA123456' },
    });
    expect(result.success).toBe(false);
  });

  it('rejects an incomplete VIN and out-of-range year', () => {
    const result = customerVehicleIntakeSchema.safeParse({
      customer: { firstName: 'Jane', lastName: 'Customer', phone: '0820000000' },
      vehicle: { make: 'Toyota', model: 'Hilux', registrationNumber: 'CA123456', vin: 'SHORT', year: '1800' },
    });
    expect(result.success).toBe(false);
  });
});


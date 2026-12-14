import type { vehicles } from '@/db/schema';

import { TENANT_A_ID } from './tenant.fixtures';

// Uses the actual vehicle database structure.
export type VehicleFixture = typeof vehicles.$inferSelect;

// Creates a reusable vehicle fixture.
export function createVehicleFixture(
  overrides: Partial<VehicleFixture> = {},
): VehicleFixture {
  const now = new Date();

  return {
    id: '00000000-0000-0000-0000-000000000003',
    tenantId: TENANT_A_ID,
    primaryCustomerId: '00000000-0000-0000-0000-000000000002',
    vin: '1HGCM82633A004352',
    registrationNumber: 'ABC123FS',
    make: 'Toyota',
    model: 'Corolla',
    year: 2022,
    mileage: 25000,
    engineDetails: '1.8L petrol',
    fuelType: 'Petrol',
    transmission: 'Automatic',
    color: 'White',
    notes: null,
    createdAt: now,
    updatedAt: now,
    isArchived: false,
    ...overrides,
  };
}
import { describe, expect, it } from 'vitest';

import { createInMemoryVehicleAdapter } from './vehicle.adapter';
import { createVehicleFixture } from '@/test/fixtures/vehicle.fixtures';
import {
  TENANT_A_ID,
  TENANT_B_ID,
} from '@/test/fixtures/tenant.fixtures';

describe('In-memory vehicle adapter', () => {
  it('keeps vehicles isolated between tenants', async () => {
    const tenantAVehicle = createVehicleFixture();

    const tenantBVehicle = createVehicleFixture({
      id: '00000000-0000-0000-0000-000000000098',
      tenantId: TENANT_B_ID,
      make: 'Honda',
      model: 'Civic',
    });

    const adapter = createInMemoryVehicleAdapter([
      tenantAVehicle,
      tenantBVehicle,
    ]);

    expect(
      await adapter.getVehicleById(TENANT_A_ID, tenantAVehicle.id),
    ).toEqual(tenantAVehicle);

    expect(
      await adapter.getVehicleById(TENANT_A_ID, tenantBVehicle.id),
    ).toBeUndefined();

    expect(
      await adapter.listVehiclesForCustomer(
        TENANT_A_ID,
        tenantAVehicle.primaryCustomerId,
      ),
    ).toHaveLength(1);
  });

  it('creates a vehicle for the specified tenant', async () => {
    const adapter = createInMemoryVehicleAdapter();

    const vehicle = await adapter.createVehicle(TENANT_B_ID, {
      primaryCustomerId: '00000000-0000-0000-0000-000000000099',
      make: 'Honda',
      model: 'Civic',
      vin: '2HGFC2F59MH123456',
    });

    expect(vehicle.tenantId).toBe(TENANT_B_ID);
    expect(vehicle.make).toBe('Honda');
    expect(vehicle.model).toBe('Civic');
    expect(vehicle.isArchived).toBe(false);
  });

  it('rejects duplicate VINs within the same tenant', async () => {
    const existingVehicle = createVehicleFixture();

    const adapter = createInMemoryVehicleAdapter([existingVehicle]);

    await expect(
      adapter.createVehicle(TENANT_A_ID, {
        primaryCustomerId: existingVehicle.primaryCustomerId,
        make: 'Honda',
        model: 'Civic',
        vin: existingVehicle.vin ?? undefined,
      }),
    ).rejects.toThrow(
      'A vehicle with the same VIN or registration number already exists in this tenant.',
    );
  });

    it('rejects duplicate registration numbers within the same tenant', async () => {
    const existingVehicle = createVehicleFixture();

    const adapter = createInMemoryVehicleAdapter([existingVehicle]);

    await expect(
      adapter.createVehicle(TENANT_A_ID, {
        primaryCustomerId: existingVehicle.primaryCustomerId,
        make: 'Honda',
        model: 'Civic',
        registrationNumber: existingVehicle.registrationNumber ?? undefined,
      }),
    ).rejects.toThrow(
      'A vehicle with the same VIN or registration number already exists in this tenant.',
    );
  });

    it('rejects updates that introduce duplicate vehicle details', async () => {
    const existingVehicle = createVehicleFixture({
      id: '00000000-0000-0000-0000-000000000010',
    });

    const vehicleToUpdate = createVehicleFixture({
      id: '00000000-0000-0000-0000-000000000011',
      vin: '2HGFC2F59MH123456',
      registrationNumber: 'XYZ789FS',
    });

    const adapter = createInMemoryVehicleAdapter([
      existingVehicle,
      vehicleToUpdate,
    ]);

    await expect(
      adapter.updateVehicle(TENANT_A_ID, vehicleToUpdate.id, {
        vin: existingVehicle.vin ?? undefined,
      }),
    ).rejects.toThrow(
      'A vehicle with the same VIN or registration number already exists in this tenant.',
    );
  });

  it('rejects updates to a vehicle belonging to another tenant', async () => {
    const tenantVehicle = createVehicleFixture({
      id: '00000000-0000-0000-0000-000000000098',
      tenantId: TENANT_B_ID,
    });

    const adapter = createInMemoryVehicleAdapter([tenantVehicle]);

    await expect(
      adapter.updateVehicle(TENANT_A_ID, tenantVehicle.id, {
        make: 'Ford',
      }),
    ).rejects.toThrow(
      'Vehicle not found, tenant mismatch, or vehicle is archived.',
    );
  });

  it('archives a vehicle when it is deleted', async () => {
    const vehicle = createVehicleFixture();
    const adapter = createInMemoryVehicleAdapter([vehicle]);

    await adapter.deleteVehicle(TENANT_A_ID, vehicle.id);

    expect(
      await adapter.getVehicleById(TENANT_A_ID, vehicle.id),
    ).toBeUndefined();
  });
});
import type { CreateVehicleInput } from '@/features/vehicles/schemas/vehicleSchema';
import {
  createVehicleFixture,
  type VehicleFixture,
} from '@/test/fixtures/vehicle.fixtures';

// Defines the operations supported by the in-memory vehicle adapter
export type VehicleAdapter = {
  createVehicle(
    tenantId: string,
    input: CreateVehicleInput,
  ): Promise<VehicleFixture>;
  listVehiclesForCustomer(
    tenantId: string,
    customerId: string,
  ): Promise<VehicleFixture[]>;
  getVehicleById(
    tenantId: string,
    vehicleId: string,
  ): Promise<VehicleFixture | undefined>;
  updateVehicle(
    tenantId: string,
    vehicleId: string,
    input: Partial<CreateVehicleInput>,
  ): Promise<VehicleFixture>;
  deleteVehicle(tenantId: string, vehicleId: string): Promise<void>;
};

// Creates an isolated in-memory vehicle adapter for tests
export function createInMemoryVehicleAdapter(
  initialVehicles: VehicleFixture[] = [],
): VehicleAdapter {
  const vehicles = [...initialVehicles];
  let nextId = 200;

  function findVehicle(tenantId: string, vehicleId: string) {
    return vehicles.find(
      (vehicle) =>
        vehicle.tenantId === tenantId &&
        vehicle.id === vehicleId &&
        !vehicle.isArchived,
    );
  }

  function assertUniqueDetails(
    tenantId: string,
    input: { vin?: string; registrationNumber?: string },
    excludeVehicleId?: string,
  ) {
    const duplicate = vehicles.find(
      (vehicle) =>
        vehicle.tenantId === tenantId &&
        !vehicle.isArchived &&
        vehicle.id !== excludeVehicleId &&
        ((input.vin && vehicle.vin === input.vin) ||
          (input.registrationNumber &&
            vehicle.registrationNumber === input.registrationNumber)),
    );

    if (duplicate) {
      throw new Error(
        'A vehicle with the same VIN or registration number already exists in this tenant.',
      );
    }
  }

  return {
    async createVehicle(tenantId, input) {
      assertUniqueDetails(tenantId, input);

      const vehicle = createVehicleFixture({
        id: `00000000-0000-0000-0000-${String(nextId++).padStart(12, '0')}`,
        tenantId,
        primaryCustomerId: input.primaryCustomerId,
        vin: input.vin ?? null,
        registrationNumber: input.registrationNumber ?? null,
        make: input.make,
        model: input.model,
        year: input.year ?? null,
        mileage: input.mileage ?? null,
        engineDetails: input.engineDetails ?? null,
        fuelType: input.fuelType ?? null,
        transmission: input.transmission ?? null,
        color: input.color ?? null,
        notes: input.notes ?? null,
      });

      vehicles.push(vehicle);
      return vehicle;
    },

    async listVehiclesForCustomer(tenantId, customerId) {
      return vehicles.filter(
        (vehicle) =>
          vehicle.tenantId === tenantId &&
          vehicle.primaryCustomerId === customerId,
      );
    },

    async getVehicleById(tenantId, vehicleId) {
      return findVehicle(tenantId, vehicleId);
    },

    async updateVehicle(tenantId, vehicleId, input) {
      const vehicle = findVehicle(tenantId, vehicleId);

      if (!vehicle) {
        throw new Error(
          'Vehicle not found, tenant mismatch, or vehicle is archived.',
        );
      }

      assertUniqueDetails(tenantId, input, vehicleId);

      Object.assign(vehicle, input, { updatedAt: new Date() });
      return vehicle;
    },

    async deleteVehicle(tenantId, vehicleId) {
      const vehicle = vehicles.find(
        (item) =>
          item.id === vehicleId && item.tenantId === tenantId,
      );

      if (vehicle) {
        vehicle.isArchived = true;
        vehicle.updatedAt = new Date();
      }
    },
  };
}

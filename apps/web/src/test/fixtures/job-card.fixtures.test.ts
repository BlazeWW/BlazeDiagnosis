
import { describe, expect, it } from 'vitest';

import {
  createCustomerFixture,
  createJobCardFixture,
  createVehicleFixture,
  TENANT_A_ID,
  TENANT_B_ID,
} from './index';

describe('Job-card fixtures', () => {
  it('creates a job card linked to the Tenant A customer and vehicle', () => {
    const jobCard = createJobCardFixture();
    const customer = createCustomerFixture();
    const vehicle = createVehicleFixture();

    expect(jobCard.tenantId).toBe(TENANT_A_ID);
    expect(jobCard.customerId).toBe(customer.id);
    expect(jobCard.vehicleId).toBe(vehicle.id);
    expect(jobCard.internalStatus).toBe('request_received');
  });

  it('supports separate records for different tenants without shared IDs', () => {
    const tenantACustomer = createCustomerFixture();
    const tenantAVehicle = createVehicleFixture({
      primaryCustomerId: tenantACustomer.id,
    });
    const tenantAJobCard = createJobCardFixture({
      customerId: tenantACustomer.id,
      vehicleId: tenantAVehicle.id,
    });

    const tenantBCustomer = createCustomerFixture({
      id: '00000000-0000-0000-0000-000000000097',
      tenantId: TENANT_B_ID,
      email: 'jane.doe@tenant-b.test',
    });
    const tenantBVehicle = createVehicleFixture({
      id: '00000000-0000-0000-0000-000000000096',
      tenantId: TENANT_B_ID,
      primaryCustomerId: tenantBCustomer.id,
    });
    const tenantBJobCard = createJobCardFixture({
      id: '00000000-0000-0000-0000-000000000095',
      tenantId: TENANT_B_ID,
      customerId: tenantBCustomer.id,
      vehicleId: tenantBVehicle.id,
      jobNumber: 'JOB-TENANT-B-001',
    });

    expect(tenantAJobCard.tenantId).toBe(TENANT_A_ID);
    expect(tenantBJobCard.tenantId).toBe(TENANT_B_ID);

    expect(tenantACustomer.id).not.toBe(tenantBCustomer.id);
    expect(tenantAVehicle.id).not.toBe(tenantBVehicle.id);
    expect(tenantAJobCard.id).not.toBe(tenantBJobCard.id);

    expect(tenantBJobCard.customerId).toBe(tenantBCustomer.id);
    expect(tenantBJobCard.vehicleId).toBe(tenantBVehicle.id);
  });
});

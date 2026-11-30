import type { jobCards } from '@/db/schema';

import { TENANT_A_ID } from './tenant.fixtures';

// Uses the actual job-card database structure.
export type JobCardFixture = typeof jobCards.$inferSelect;

// Creates a reusable job-card fixture.
export function createJobCardFixture(
  overrides: Partial<JobCardFixture> = {},
): JobCardFixture {
  const now = new Date();

  return {
    id: '00000000-0000-0000-0000-000000000004',
    tenantId: TENANT_A_ID,
    serviceRequestId: null,
    customerId: '00000000-0000-0000-0000-000000000002',
    vehicleId: '00000000-0000-0000-0000-000000000003',
    jobNumber: 'JOB-TENANT-A-001',
    internalStatus: 'request_received',
    customerStatus: 'request_received',
    statusVersion: 0,
    priority: 'normal',
    assignedMechanicId: null,
    assignedFloorManagerId: null,
    expectedCompletionAt: null,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
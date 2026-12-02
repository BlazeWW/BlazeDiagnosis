
import 'dotenv/config';

import { db } from './seedClient';
import { auditLogs } from './schema/audit';
import { tenants } from './schema/tenants';
import { users } from './schema/users';

const SYSTEM_TENANT_ID = '00000000-0000-0000-0000-000000000001';
const SECOND_TENANT_ID = '00000000-0000-0000-0000-000000000002';

const MOCK_USER_ID = '22222222-2222-2222-2222-222222222222';
const SECOND_USER_ID = '33333333-3333-3333-3333-333333333333';

const auditActions = [
  { action: 'customer.created', entityType: 'customer' },
  { action: 'vehicle.created', entityType: 'vehicle' },
  { action: 'job_card.created', entityType: 'job_card' },
  { action: 'quote.created', entityType: 'quote' },
  { action: 'quote.approved', entityType: 'quote' },
  { action: 'parts.requested', entityType: 'parts_request' },
  { action: 'invoice.created', entityType: 'invoice' },
  { action: 'invoice.paid', entityType: 'invoice' },
  { action: 'customer.updated', entityType: 'customer' },
  { action: 'job_card.status_changed', entityType: 'job_card' },
] as const;

function assertSafeSeedEnvironment() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed data cannot be inserted in production.');
  }

  if (process.env.ALLOW_DEMO_AUDIT_SEED !== 'true') {
    throw new Error(
      'Set ALLOW_DEMO_AUDIT_SEED=true to confirm that you want to insert demo data.',
    );
  }

  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured.');
  }

  const databaseHost = new URL(databaseUrl).hostname;

  const allowedHosts = ['localhost', '127.0.0.1', '::1', '[::1]'];

  if (!allowedHosts.includes(databaseHost)) {
    throw new Error(
      `Demo seeding is only allowed against a local database. Current host: ${databaseHost}`,
    );
  }
}

async function seedTenants() {
  console.log('Seeding demo tenants...');

  await db
    .insert(tenants)
    .values([
      {
        id: SYSTEM_TENANT_ID,
        name: 'Blaze Test Workshop A',
        slug: 'blaze-test-workshop-a',
      },
      {
        id: SECOND_TENANT_ID,
        name: 'Blaze Test Workshop B',
        slug: 'blaze-test-workshop-b',
      },
    ])
    .onConflictDoNothing();
}

async function seedUsers() {
  console.log('Seeding demo users...');

  await db
    .insert(users)
    .values([
      {
        id: MOCK_USER_ID,
        tenantId: SYSTEM_TENANT_ID,
        name: 'Demo Mechanic A',
        email: 'mechanic-a@blazediagnosis.local',
        role: 'mechanic',
      },
      {
        id: SECOND_USER_ID,
        tenantId: SECOND_TENANT_ID,
        name: 'Demo Mechanic B',
        email: 'mechanic-b@blazediagnosis.local',
        role: 'mechanic',
      },
    ])
    .onConflictDoNothing();
}

async function seedAuditLogs() {
  console.log('Seeding 30 demo audit events...');

  const auditEvents = Array.from({ length: 30 }, (_, index) => {
    const tenantA = index % 2 === 0;
    const event = auditActions[index % auditActions.length];

    const sequence = String(index + 1).padStart(12, '0');

    return {
      id: `00000000-0000-4000-8000-${sequence}`,
      tenantId: tenantA ? SYSTEM_TENANT_ID : SECOND_TENANT_ID,
      actorUserId: tenantA ? MOCK_USER_ID : SECOND_USER_ID,
      action: event.action,
      entityType: event.entityType,
      entityId: `aaaaaaaa-aaaa-4aaa-8aaa-${sequence}`,
      createdAt: new Date(
        Date.now() - (29 - index) * 12 * 60 * 60 * 1000,
      ),
      requestId: `bd049-demo-request-${index + 1}`,
    };
  });

  await db
    .insert(auditLogs)
    .values(auditEvents)
    .onConflictDoNothing();

  console.log('Demo audit events seeded.');
}

async function main() {
  assertSafeSeedEnvironment();

  await seedTenants();
  await seedUsers();
  await seedAuditLogs();

  console.log('Database seeding completed.');
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});



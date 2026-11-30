import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const url = (globalThis as typeof globalThis & {
  process?: { env?: Record<string, string | undefined> };
}).process?.env?.TEST_DATABASE_URL;
const A = 'aaaaaaaa-0000-0000-0000-000000000001';
const B = 'bbbbbbbb-0000-0000-0000-000000000002';
const custA = 'dddddddd-aaaa-0000-0000-000000000001';
const vehA = 'eeeeeeee-aaaa-0000-0000-000000000001';
const jobA = 'ffffffff-aaaa-0000-0000-000000000001';
const mechA = '11111111-aaaa-0000-0000-000000000001';

describe.skipIf(!url)('cross-tenant constraints (disposable DB)', () => {
  let pool: Pool;
  beforeAll(() => {
    if (/prod|staging|rds\.amazonaws|neon\.tech|supabase/i.test(url ?? '')) {
      throw new Error('Refusing to run against a non-disposable looking database URL');
    }
    pool = new Pool({ connectionString: url });
  });
  afterAll(async () => { await pool?.end(); });

  const rejects = async (sql: string, params: unknown[]) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await expect(client.query(sql, params)).rejects.toThrow();
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  };

  it('control: customer with non-existent tenant is rejected', () =>
    rejects(`INSERT INTO customers (tenant_id, first_name, last_name) VALUES ('deadbeef-0000-0000-0000-000000000000','g','g')`, []));

  it('rejects vehicle in tenant B pointing at customer in tenant A', () =>
    rejects(`INSERT INTO vehicles (tenant_id, primary_customer_id, make, model) VALUES ($1,$2,'x','x')`, [B, custA]));

  it('rejects job card in tenant B pointing at customer/vehicle in tenant A', () =>
    rejects(`INSERT INTO job_cards (tenant_id, customer_id, vehicle_id, job_number) VALUES ($1,$2,$3,'JC-X')`, [B, custA, vehA]));

  it('rejects invoice in tenant B pointing at job card in tenant A', () =>
    rejects(`INSERT INTO invoices (tenant_id, job_card_id, customer_id, invoice_number) VALUES ($1,$2,$3,'INV-X')`, [B, jobA, 'dddddddd-bbbb-0000-0000-000000000002']));

  it('rejects job card in tenant B assigned to a mechanic of tenant A', () =>
    rejects(`INSERT INTO job_cards (tenant_id, customer_id, vehicle_id, job_number, assigned_mechanic_id) VALUES ($1,'dddddddd-bbbb-0000-0000-000000000002','eeeeeeee-bbbb-0000-0000-000000000002','JC-Y',$2)`, [B, mechA]));

  it('rejects duplicate job_number within one tenant', () =>
    rejects(`INSERT INTO job_cards (tenant_id, customer_id, vehicle_id, job_number) VALUES ($1,$2,$3,'JC-A-0001')`, [A, custA, vehA]));

  it('rejects user with a non-existent tenant_id', () =>
    rejects(`INSERT INTO users (tenant_id, name, email, role) VALUES ('deadbeef-0000-0000-0000-000000000000','g','g@example.test','mechanic')`, []));
});

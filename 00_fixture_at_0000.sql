INSERT INTO tenants (id, name, slug) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Tenant A Garage', 'tenant-a'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Tenant B Garage', 'tenant-b');

INSERT INTO roles (id, tenant_id, key, name) VALUES
  ('cccccccc-0000-0000-0000-000000000001', NULL, 'mechanic', 'Mechanic'),
  ('cccccccc-0000-0000-0000-000000000002', NULL, 'station_admin', 'Station admin');

-- u3 has NULL name on purpose: 0001 does ALTER COLUMN name SET NOT NULL.
INSERT INTO users (id, email, name) VALUES
  ('11111111-aaaa-0000-0000-000000000001', 'mech.a@example.test', 'Mechanic A'),
  ('11111111-bbbb-0000-0000-000000000002', 'mech.b@example.test', 'Mechanic B'),
  ('11111111-aaaa-0000-0000-000000000003', 'admin.a@example.test', NULL);

INSERT INTO tenant_memberships (tenant_id, user_id, role_id) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-aaaa-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-bbbb-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-aaaa-0000-0000-000000000003', 'cccccccc-0000-0000-0000-000000000002');

INSERT INTO customers (id, tenant_id, first_name, last_name) VALUES
  ('dddddddd-aaaa-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'Ayanda', 'Test'),
  ('dddddddd-bbbb-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'Bongani', 'Test');

INSERT INTO vehicles (id, tenant_id, primary_customer_id, make, model, vin) VALUES
  ('eeeeeeee-aaaa-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'dddddddd-aaaa-0000-0000-000000000001', 'Toyota', 'Hilux', 'VIN-A-0001'),
  ('eeeeeeee-bbbb-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'dddddddd-bbbb-0000-0000-000000000002', 'VW', 'Polo', 'VIN-B-0002');

INSERT INTO job_cards (id, tenant_id, customer_id, vehicle_id, job_number) VALUES
  ('ffffffff-aaaa-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'dddddddd-aaaa-0000-0000-000000000001', 'eeeeeeee-aaaa-0000-0000-000000000001', 'JC-A-0001'),
  ('ffffffff-bbbb-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'dddddddd-bbbb-0000-0000-000000000002', 'eeeeeeee-bbbb-0000-0000-000000000002', 'JC-B-0001');

INSERT INTO invoices (id, tenant_id, job_card_id, customer_id, invoice_number) VALUES
  ('99999999-aaaa-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'ffffffff-aaaa-0000-0000-000000000001', 'dddddddd-aaaa-0000-0000-000000000001', 'INV-A-0001'),
  ('99999999-bbbb-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'ffffffff-bbbb-0000-0000-000000000002', 'dddddddd-bbbb-0000-0000-000000000002', 'INV-B-0001');

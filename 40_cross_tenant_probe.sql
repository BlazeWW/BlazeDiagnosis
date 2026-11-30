DO $$ BEGIN
  INSERT INTO vehicles (tenant_id, primary_customer_id, make, model)
  VALUES ('bbbbbbbb-0000-0000-0000-000000000002', 'dddddddd-aaaa-0000-0000-000000000001', 'X', 'X');
  RAISE NOTICE 'P1 vehicle(B) -> customer(A): ACCEPTED (defect)';
  DELETE FROM vehicles WHERE make = 'X' AND model = 'X';
EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'P1 vehicle(B) -> customer(A): REJECTED (good)';
END $$;

DO $$ BEGIN
  INSERT INTO job_cards (tenant_id, customer_id, vehicle_id, job_number)
  VALUES ('bbbbbbbb-0000-0000-0000-000000000002', 'dddddddd-aaaa-0000-0000-000000000001', 'eeeeeeee-aaaa-0000-0000-000000000001', 'JC-PROBE-2');
  RAISE NOTICE 'P2 job_card(B) -> customer(A)+vehicle(A): ACCEPTED (defect)';
  DELETE FROM job_cards WHERE job_number = 'JC-PROBE-2';
EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'P2 job_card(B) -> customer(A)+vehicle(A): REJECTED (good)';
END $$;

DO $$ BEGIN
  INSERT INTO invoices (tenant_id, job_card_id, customer_id, invoice_number)
  VALUES ('bbbbbbbb-0000-0000-0000-000000000002', 'ffffffff-aaaa-0000-0000-000000000001', 'dddddddd-bbbb-0000-0000-000000000002', 'INV-PROBE-3');
  RAISE NOTICE 'P3 invoice(B) -> job_card(A): ACCEPTED (defect)';
  DELETE FROM invoices WHERE invoice_number = 'INV-PROBE-3';
EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'P3 invoice(B) -> job_card(A): REJECTED (good)';
END $$;

DO $$ BEGIN
  INSERT INTO job_cards (tenant_id, customer_id, vehicle_id, job_number, assigned_mechanic_id)
  VALUES ('bbbbbbbb-0000-0000-0000-000000000002', 'dddddddd-bbbb-0000-0000-000000000002', 'eeeeeeee-bbbb-0000-0000-000000000002', 'JC-PROBE-4', '11111111-aaaa-0000-0000-000000000001');
  RAISE NOTICE 'P4 job_card(B) assigned to mechanic(A): ACCEPTED (defect)';
  DELETE FROM job_cards WHERE job_number = 'JC-PROBE-4';
EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'P4 job_card(B) assigned to mechanic(A): REJECTED (good)';
END $$;

DO $$ BEGIN
  INSERT INTO job_cards (tenant_id, customer_id, vehicle_id, job_number)
  VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'dddddddd-aaaa-0000-0000-000000000001', 'eeeeeeee-aaaa-0000-0000-000000000001', 'JC-A-0001');
  RAISE NOTICE 'P5 duplicate job_number in same tenant: ACCEPTED (defect)';
  DELETE FROM job_cards WHERE job_number = 'JC-A-0001' AND id <> 'ffffffff-aaaa-0000-0000-000000000001';
EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'P5 duplicate job_number in same tenant: REJECTED (good)';
END $$;

DO $$ BEGIN
  INSERT INTO invoices (tenant_id, job_card_id, customer_id, invoice_number)
  VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'ffffffff-aaaa-0000-0000-000000000001', 'dddddddd-aaaa-0000-0000-000000000001', 'INV-A-0001');
  RAISE NOTICE 'P6 duplicate invoice_number in same tenant: ACCEPTED (defect)';
  DELETE FROM invoices WHERE invoice_number = 'INV-A-0001' AND id <> '99999999-aaaa-0000-0000-000000000001';
EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'P6 duplicate invoice_number in same tenant: REJECTED (good)';
END $$;

DO $$ BEGIN
  INSERT INTO users (tenant_id, name, email, role)
  VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'Dup', 'mech.a@example.test', 'mechanic');
  RAISE NOTICE 'P7 duplicate user email: ACCEPTED (defect)';
  DELETE FROM users WHERE name = 'Dup';
EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'P7 duplicate user email: REJECTED (good; users_email_idx still present)';
END $$;

DO $$ BEGIN
  INSERT INTO users (tenant_id, name, email, role)
  VALUES ('deadbeef-0000-0000-0000-000000000000', 'Ghost', 'ghost@example.test', 'mechanic');
  RAISE NOTICE 'P8 user with non-existent tenant_id: ACCEPTED (defect)';
  DELETE FROM users WHERE name = 'Ghost';
EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'P8 user with non-existent tenant_id: REJECTED (good)';
END $$;

DO $$ BEGIN
  INSERT INTO customers (tenant_id, first_name, last_name)
  VALUES ('deadbeef-0000-0000-0000-000000000000', 'Ghost', 'Ghost');
  RAISE NOTICE 'P9 CONTROL customer with non-existent tenant: ACCEPTED (unexpected!)';
  DELETE FROM customers WHERE first_name = 'Ghost';
EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'P9 CONTROL customer with non-existent tenant: REJECTED (good, as expected)';
END $$;

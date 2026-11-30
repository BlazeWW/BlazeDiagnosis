-- Every query must return 0 rows. Any row = existing data that would make VALIDATE CONSTRAINT fail.
SELECT 'vehicles->customers' AS edge, v.id FROM vehicles v JOIN customers c ON c.id = v.primary_customer_id WHERE c.tenant_id <> v.tenant_id;
SELECT 'job_cards->customers', j.id FROM job_cards j JOIN customers c ON c.id = j.customer_id WHERE c.tenant_id <> j.tenant_id;
SELECT 'job_cards->vehicles', j.id FROM job_cards j JOIN vehicles v ON v.id = j.vehicle_id WHERE v.tenant_id <> j.tenant_id;
SELECT 'job_cards->users(mechanic)', j.id FROM job_cards j JOIN users u ON u.id = j.assigned_mechanic_id WHERE u.tenant_id <> j.tenant_id;
SELECT 'invoices->job_cards', i.id FROM invoices i JOIN job_cards j ON j.id = i.job_card_id WHERE j.tenant_id <> i.tenant_id;
SELECT 'invoices->customers', i.id FROM invoices i JOIN customers c ON c.id = i.customer_id WHERE c.tenant_id <> i.tenant_id;
SELECT 'quotes->job_cards', q.id FROM quotes q JOIN job_cards j ON j.id = q.job_card_id WHERE j.tenant_id <> q.tenant_id;
SELECT 'users.tenant_id orphan', u.id FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id WHERE t.id IS NULL;
-- Duplicate business keys (each would block its UNIQUE index):
SELECT 'dup job_number', tenant_id, job_number, count(*) FROM job_cards GROUP BY 2,3 HAVING count(*) > 1;
SELECT 'dup invoice_number', tenant_id, invoice_number, count(*) FROM invoices GROUP BY 2,3 HAVING count(*) > 1;
SELECT 'dup quote_number', tenant_id, quote_number, count(*) FROM quotes GROUP BY 2,3 HAVING count(*) > 1;
SELECT 'dup vin', tenant_id, vin, count(*) FROM vehicles WHERE vin IS NOT NULL GROUP BY 2,3 HAVING count(*) > 1;

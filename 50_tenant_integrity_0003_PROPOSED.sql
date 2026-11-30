BEGIN;

-- 1. users: tenant FK + composite target
ALTER TABLE users ADD CONSTRAINT users_tenant_id_tenants_id_fk FOREIGN KEY (tenant_id) REFERENCES tenants(id) NOT VALID;
ALTER TABLE users VALIDATE CONSTRAINT users_tenant_id_tenants_id_fk;
ALTER TABLE users ADD CONSTRAINT users_tenant_id_id_uq UNIQUE (tenant_id, id);

-- 2. composite parent keys
ALTER TABLE customers ADD CONSTRAINT customers_tenant_id_id_uq UNIQUE (tenant_id, id);
ALTER TABLE vehicles ADD CONSTRAINT vehicles_tenant_id_id_uq UNIQUE (tenant_id, id);
ALTER TABLE job_cards ADD CONSTRAINT job_cards_tenant_id_id_uq UNIQUE (tenant_id, id);
ALTER TABLE quotes ADD CONSTRAINT quotes_tenant_id_id_uq UNIQUE (tenant_id, id);
ALTER TABLE invoices ADD CONSTRAINT invoices_tenant_id_id_uq UNIQUE (tenant_id, id);

-- 3. composite child FKs (representative; extend to the 52 edges listed in evidence/audit-output.md)
ALTER TABLE vehicles ADD CONSTRAINT vehicles_tenant_customer_fk FOREIGN KEY (tenant_id, primary_customer_id) REFERENCES customers (tenant_id, id) NOT VALID;
ALTER TABLE job_cards ADD CONSTRAINT job_cards_tenant_customer_fk FOREIGN KEY (tenant_id, customer_id) REFERENCES customers (tenant_id, id) NOT VALID;
ALTER TABLE job_cards ADD CONSTRAINT job_cards_tenant_vehicle_fk FOREIGN KEY (tenant_id, vehicle_id) REFERENCES vehicles (tenant_id, id) NOT VALID;
ALTER TABLE job_cards ADD CONSTRAINT job_cards_tenant_mechanic_fk FOREIGN KEY (tenant_id, assigned_mechanic_id) REFERENCES users (tenant_id, id) NOT VALID;
ALTER TABLE invoices ADD CONSTRAINT invoices_tenant_job_card_fk FOREIGN KEY (tenant_id, job_card_id) REFERENCES job_cards (tenant_id, id) NOT VALID;
ALTER TABLE invoices ADD CONSTRAINT invoices_tenant_customer_fk FOREIGN KEY (tenant_id, customer_id) REFERENCES customers (tenant_id, id) NOT VALID;
ALTER TABLE quotes ADD CONSTRAINT quotes_tenant_job_card_fk FOREIGN KEY (tenant_id, job_card_id) REFERENCES job_cards (tenant_id, id) NOT VALID;

ALTER TABLE vehicles VALIDATE CONSTRAINT vehicles_tenant_customer_fk;
ALTER TABLE job_cards VALIDATE CONSTRAINT job_cards_tenant_customer_fk;
ALTER TABLE job_cards VALIDATE CONSTRAINT job_cards_tenant_vehicle_fk;
ALTER TABLE job_cards VALIDATE CONSTRAINT job_cards_tenant_mechanic_fk;
ALTER TABLE invoices VALIDATE CONSTRAINT invoices_tenant_job_card_fk;
ALTER TABLE invoices VALIDATE CONSTRAINT invoices_tenant_customer_fk;
ALTER TABLE quotes VALIDATE CONSTRAINT quotes_tenant_job_card_fk;

-- 4. business keys 
CREATE UNIQUE INDEX job_cards_tenant_job_number_uq ON job_cards (tenant_id, job_number);
CREATE UNIQUE INDEX invoices_tenant_invoice_number_uq ON invoices (tenant_id, invoice_number);
CREATE UNIQUE INDEX quotes_tenant_quote_number_uq ON quotes (tenant_id, quote_number);
CREATE UNIQUE INDEX vehicles_tenant_vin_uq ON vehicles (tenant_id, vin) WHERE vin IS NOT NULL;
CREATE UNIQUE INDEX tenant_suppliers_tenant_supplier_uq ON tenant_suppliers (tenant_id, supplier_id);

-- 5. FK-supporting indexes for the hottest joins 
CREATE INDEX job_cards_tenant_customer_idx ON job_cards (tenant_id, customer_id);
CREATE INDEX job_cards_tenant_vehicle_idx ON job_cards (tenant_id, vehicle_id);
CREATE INDEX invoices_tenant_job_card_idx ON invoices (tenant_id, job_card_id);
CREATE INDEX payments_tenant_invoice_idx ON payments (tenant_id, invoice_id);
CREATE INDEX invoice_line_items_tenant_invoice_idx ON invoice_line_items (tenant_id, invoice_id);

COMMIT;

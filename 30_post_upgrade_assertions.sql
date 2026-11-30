SELECT 'tenants preserved' AS check, count(*) = 2 AS ok FROM tenants
UNION ALL SELECT 'customers preserved', count(*) = 2 FROM customers
UNION ALL SELECT 'vehicles preserved', count(*) = 2 FROM vehicles
UNION ALL SELECT 'job_cards preserved', count(*) = 2 FROM job_cards
UNION ALL SELECT 'invoices preserved', count(*) = 2 FROM invoices
UNION ALL SELECT 'users preserved', count(*) = 3 FROM users
UNION ALL SELECT 'user A1 mapped to tenant A as mechanic', count(*) = 1 FROM users
  WHERE id = '11111111-aaaa-0000-0000-000000000001' AND tenant_id = 'aaaaaaaa-0000-0000-0000-000000000001' AND role = 'mechanic'
UNION ALL SELECT 'user B2 mapped to tenant B', count(*) = 1 FROM users
  WHERE id = '11111111-bbbb-0000-0000-000000000002' AND tenant_id = 'bbbbbbbb-0000-0000-0000-000000000002'
UNION ALL SELECT 'null-name user got a name', count(*) = 1 FROM users
  WHERE id = '11111111-aaaa-0000-0000-000000000003' AND name IS NOT NULL
UNION ALL SELECT 'legacy memberships archived not lost', count(*) = 3 FROM legacy_archive.tenant_memberships;

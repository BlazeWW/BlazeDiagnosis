import { config } from 'dotenv';
import { existsSync } from 'fs';
import { resolve } from 'path';
// Used only to allow the database client to initialise during tests.
// It does not create a real PostgreSQL connection.
process.env.DATABASE_URL ??=
  'postgresql://test:test@127.0.0.1:5432/blaze_diagnostics_test';
  
const envPath = resolve(process.cwd(), '.env.test');

if (existsSync(envPath)) {
    config({ path: envPath });
}

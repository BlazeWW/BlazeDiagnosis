require("dotenv").config({
  path: "./apps/web/.env.local"
});

const { Client } = require("pg");

async function testConnection() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    console.error("FAILED: DATABASE_URL was not loaded.");
    process.exitCode = 1;
    return;
  }

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 10000,
  });

  try {
    await client.connect();

    console.log("\nSUCCESS: PostgreSQL connection established.");

    const result = await client.query(`
      SELECT
        current_database() AS database_name,
        current_user AS database_user,
        version() AS postgres_version;
    `);

    console.table(result.rows);
  } catch (error) {
    console.error("\nFAILED: PostgreSQL connection could not be established.");
    console.error("Error code:", error.code ?? "Not provided");
    console.error("Error message:", error.message);
  } finally {
    await client.end().catch(() => {});
  }
}

testConnection();

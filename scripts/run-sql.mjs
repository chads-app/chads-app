import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Client } = pg;

const projectRoot = path.resolve(import.meta.dirname, "..");
const envPath = path.resolve(projectRoot, ".env.local");
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const sqlArg = process.argv[2];
if (!sqlArg) {
  console.error("Usage: node scripts/run-sql.mjs <path-to-sql-file>");
  process.exit(1);
}

const sqlPath = path.isAbsolute(sqlArg)
  ? sqlArg
  : path.resolve(projectRoot, sqlArg);
if (!fs.existsSync(sqlPath)) {
  console.error(`SQL file not found: ${sqlArg}`);
  process.exit(1);
}

const rawConnectionString =
  process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;

if (!rawConnectionString) {
  console.error("Missing POSTGRES_URL_NON_POOLING / POSTGRES_URL in .env.local");
  process.exit(1);
}

// Strip sslmode query param so node-postgres uses explicit TLS config cleanly with Supabase
const parsed = new URL(rawConnectionString);
parsed.searchParams.delete("sslmode");

const sql = fs.readFileSync(sqlPath, "utf8");
const client = new Client({
  connectionString: parsed.toString(),
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  await client.query(sql);
  console.log(`✓ Applied SQL successfully: ${sqlArg}`);
} catch (error) {
  console.error(`✗ Failed applying ${sqlArg}:`, error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}

#!/usr/bin/env node
/**
 * Bootstraps a fresh Supabase DEV/Staging database by applying all SQL migrations
 * in strict chronological order (001 -> latest).
 *
 * Usage:
 *   DEV_POSTGRES_URL="postgres://..." node scripts/setup-dev-db.mjs
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Client } = pg;

const connectionString =
  process.env.DEV_POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;

if (!connectionString) {
  console.error(
    "Error: define DEV_POSTGRES_URL con el connection string (direct/session pooler) de tu proyecto Supabase chads-dev."
  );
  process.exit(1);
}

const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");
const files = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const url = new URL(connectionString);
url.searchParams.delete("sslmode");

const client = new Client({
  connectionString: url.toString(),
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  console.log(`Conectado a ${url.hostname}. Aplicando ${files.length} migraciones...`);
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    await client.query(sql);
    console.log(`  ✓ ${file}`);
  }
  console.log("\n✓ Base de datos DEV inicializada correctamente.");
} catch (error) {
  console.error("\n✗ Error aplicando migraciones:", error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Pool } from "@neondatabase/serverless";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const schemaPath = resolve(process.cwd(), "sql/schema.sql");
  const schema = readFileSync(schemaPath, "utf8");
  const pool = new Pool({ connectionString: databaseUrl });

  try {
    await pool.query(schema);
  } finally {
    await pool.end();
  }

  const statements = schema
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  console.log(`Applied ${statements.length} schema statements.`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
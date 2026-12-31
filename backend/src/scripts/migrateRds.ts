import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { buildSslConfig } from '../services/rdsSync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  if (!env.db.host || !env.db.user || !env.db.name) {
    console.error('Missing DB_HOST, DB_USER, or DB_NAME in backend/.env');
    process.exit(1);
  }
  const schemaPath = path.resolve(__dirname, '../../../database/migrations/001_initial_schema.sql');
  const schemaSql = await fs.readFile(schemaPath, 'utf8');

  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    database: env.db.name,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
    ssl: buildSslConfig(),
  });

  try {
    if (!process.argv.includes('--counts')) {
      await conn.query(schemaSql);
    }
    const [tables] = await conn.query<mysql.RowDataPacket[]>('SHOW TABLES');
    console.log(`MIGRATION_OK: ${tables.length} tables ready in ${env.db.name} on ${env.db.host}`);
    if (process.argv.includes('--counts')) {
      for (const row of tables) {
        const name = String(Object.values(row)[0]);
        const [cntRows] = await conn.query<mysql.RowDataPacket[]>(`SELECT COUNT(*) AS n FROM \`${name}\``);
        console.log(`  ${name}: ${cntRows[0].n}`);
      }
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('MIGRATION_FAILED:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});

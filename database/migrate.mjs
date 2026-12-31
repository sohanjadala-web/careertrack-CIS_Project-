import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../backend/.env') });

const caPath = path.resolve(__dirname, '../backend/certs/rds-global-bundle.pem');

async function run() {
  const { DB_HOST, DB_PORT = '3306', DB_NAME, DB_USER, DB_PASSWORD, DB_SSL = 'true' } = process.env;
  if (!DB_HOST || !DB_NAME || !DB_USER) {
    console.error(
      'Missing RDS MySQL configuration. Set DB_HOST, DB_NAME, DB_USER (and DB_PASSWORD) in backend/.env before running migrations.'
    );
    process.exit(1);
  }

  const ssl =
    DB_SSL === 'true'
      ? fs.existsSync(caPath)
        ? { ca: fs.readFileSync(caPath, 'utf8'), rejectUnauthorized: true }
        : { rejectUnauthorized: true }
      : undefined;

  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: Number(DB_PORT),
    database: DB_NAME,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
    ssl,
  });

  try {
    const schemaPath = path.join(__dirname, 'migrations', '001_initial_schema.sql');
    const schemaSql = await fsp.readFile(schemaPath, 'utf8');
    console.log('Applying migration: 001_initial_schema.sql ...');
    await connection.query(schemaSql);

    if (process.argv.includes('--seed')) {
      const seedPath = path.join(__dirname, 'seeds', '001_seed_data.sql');
      const seedSql = await fsp.readFile(seedPath, 'utf8');
      console.log('Applying seed data: 001_seed_data.sql ...');
      await connection.query(seedSql);
    }

    console.log('Database migration completed successfully.');
  } finally {
    await connection.end();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

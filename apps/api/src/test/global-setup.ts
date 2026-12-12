import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import type { TestProject } from 'vitest/node';

const TEST_DATABASE = 'movienight_test';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

export default async function setup(project: TestProject): Promise<void> {
  const adminUrl =
    process.env.DATABASE_URL ?? 'postgres://movienight:movienight@localhost:5432/movienight';
  const testUrl = new URL(adminUrl);
  testUrl.pathname = `/${TEST_DATABASE}`;

  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${TEST_DATABASE}`);
  } finally {
    await admin.end();
  }

  const pool = new pg.Pool({ connectionString: testUrl.toString() });
  try {
    await migrate(drizzle(pool), {
      migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)),
    });
  } finally {
    await pool.end();
  }

  project.provide('databaseUrl', testUrl.toString());
}

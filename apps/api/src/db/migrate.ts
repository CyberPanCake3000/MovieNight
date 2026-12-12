import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadConfig } from '../config.js';
import { createDb, createPool } from './index.js';

const config = loadConfig();
const pool = createPool(config.DATABASE_URL, (error) => {
  console.error(error);
});

try {
  await migrate(createDb(pool), {
    migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)),
  });
  console.log('Migrations applied');
} finally {
  await pool.end();
}

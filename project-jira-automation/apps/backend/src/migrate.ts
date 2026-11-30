import { fileURLToPath } from 'node:url';
import {
  applyMigrations,
  createPool,
  loadMigrations,
  readDatabaseConfig,
} from './storage/database.js';

const migrationsDirectory = fileURLToPath(new URL('../migrations', import.meta.url));

const pool = createPool(readDatabaseConfig());
try {
  const migrations = await loadMigrations(migrationsDirectory);
  const applied = await applyMigrations(pool, migrations);
  console.info(
    applied.length === 0
      ? 'Database schema is up to date'
      : `Applied migrations: ${applied.join(', ')}`,
  );
} finally {
  await pool.end();
}

import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const readDatabaseConfig = (env: NodeJS.ProcessEnv = process.env): DatabaseConfig => {
  const password = env.DB_PASSWORD;
  if (!password) {
    throw new Error('DB_PASSWORD is required; set it in the protected runtime environment');
  }
  return {
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? '5432'),
    database: env.DB_NAME ?? 'jira_reporting',
    user: env.DB_USER ?? 'jira_app',
    password,
  };
};

export const createPool = (config: DatabaseConfig): Pool => {
  const pool = new Pool({
    ...config,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
  // Idle clients can fail when PostgreSQL stops; handle it so readiness reports the outage.
  pool.on('error', () => {
    console.error('Database connection error; readiness will report unavailable');
  });
  return pool;
};

export const loadMigrations = async (directory: string): Promise<Migration[]> => {
  const files = (await readdir(directory)).filter((file) => /^\d{4}_[a-z0-9_]+\.sql$/.test(file));
  files.sort();
  const migrations: Migration[] = [];
  for (const file of files) {
    const match = /^(\d{4})_([a-z0-9_]+)\.sql$/.exec(file);
    if (!match?.[1] || !match[2]) {
      throw new Error(`Invalid migration file name: ${file}`);
    }
    migrations.push({
      version: Number(match[1]),
      name: match[2],
      sql: await readFile(join(directory, file), 'utf8'),
    });
  }
  return migrations;
};

const withTransaction = async <T>(
  pool: Pool,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const applyMigrations = async (pool: Pool, migrations: Migration[]): Promise<number[]> => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const applied: number[] = [];
  for (const migration of migrations) {
    const alreadyApplied = await pool.query<QueryResultRow>(
      'SELECT 1 FROM schema_migrations WHERE version = $1',
      [migration.version],
    );
    if (alreadyApplied.rowCount === 1) {
      continue;
    }
    await withTransaction(pool, async (client) => {
      await client.query(migration.sql);
      await client.query('INSERT INTO schema_migrations (version, name) VALUES ($1, $2)', [
        migration.version,
        migration.name,
      ]);
    });
    applied.push(migration.version);
  }
  return applied;
};

export const checkDatabaseReady = async (pool: Pool): Promise<boolean> => {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
};

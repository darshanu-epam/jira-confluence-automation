import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadMigrations, readDatabaseConfig } from './database.js';

describe('readDatabaseConfig', () => {
  it('requires DB_PASSWORD without echoing other configuration', () => {
    expect(() => readDatabaseConfig({})).toThrowError(/DB_PASSWORD is required/);
  });

  it('applies local defaults when optional values are absent', () => {
    expect(readDatabaseConfig({ DB_PASSWORD: 'secret' })).toEqual({
      host: 'localhost',
      port: 5432,
      database: 'jira_reporting',
      user: 'jira_app',
      password: 'secret',
    });
  });
});

describe('loadMigrations', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'migrations-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('loads versioned migrations in order and ignores other files', async () => {
    await writeFile(join(directory, '0002_second.sql'), 'SELECT 2;');
    await writeFile(join(directory, '0001_first.sql'), 'SELECT 1;');
    await writeFile(join(directory, 'notes.md'), 'not a migration');

    const migrations = await loadMigrations(directory);

    expect(migrations.map(({ version, name }) => ({ version, name }))).toEqual([
      { version: 1, name: 'first' },
      { version: 2, name: 'second' },
    ]);
  });
});

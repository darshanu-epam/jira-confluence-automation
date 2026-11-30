import {
  applicationConfigurationSchema,
  type ApplicationConfiguration,
} from '@jira-confluence-automation/shared';
import type { Pool, PoolClient } from 'pg';

export interface ConfigurationRevision {
  id: string;
  revisionNumber: number;
  schemaVersion: number;
  configuration: ApplicationConfiguration;
  createdAt: Date;
  activatedAt: Date | null;
}

export class ConfigurationValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super('Configuration is invalid; no revision was created');
    this.name = 'ConfigurationValidationError';
    this.issues = issues;
  }
}

export class NoActiveConfigurationError extends Error {
  constructor() {
    super('No active configuration revision exists; run the local bootstrap command first');
    this.name = 'NoActiveConfigurationError';
  }
}

// Serializes revision writers so two bootstrap runs cannot activate revisions concurrently.
const CONFIGURATION_LOCK_KEY = 7_301_001;

const toRevision = (row: {
  id: string;
  revision_number: number;
  schema_version: number;
  configuration_json: unknown;
  created_at: Date;
  activated_at: Date | null;
}): ConfigurationRevision => ({
  id: row.id,
  revisionNumber: row.revision_number,
  schemaVersion: row.schema_version,
  configuration: applicationConfigurationSchema.parse(row.configuration_json),
  createdAt: row.created_at,
  activatedAt: row.activated_at,
});

export const validateConfiguration = (input: unknown): ApplicationConfiguration => {
  const result = applicationConfigurationSchema.safeParse(input);
  if (!result.success) {
    throw new ConfigurationValidationError(
      result.error.issues.map(
        (issue) => `${issue.path.map(String).join('.') || 'root'}: ${issue.message}`,
      ),
    );
  }
  return result.data;
};

const withConfigurationLock = async <T>(
  pool: Pool,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [CONFIGURATION_LOCK_KEY]);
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

export const createConfigurationRevision = async (
  pool: Pool,
  input: unknown,
  activate = true,
): Promise<ConfigurationRevision> => {
  // Validate before touching the database so invalid input never creates a revision.
  const configuration = validateConfiguration(input);

  return withConfigurationLock(pool, async (client) => {
    const next = await client.query<{ next: number }>(
      'SELECT COALESCE(MAX(revision_number), 0) + 1 AS next FROM app_configuration_revisions',
    );
    const revisionNumber = next.rows[0]?.next ?? 1;

    if (activate) {
      await client.query(
        'UPDATE app_configuration_revisions SET is_active = FALSE WHERE is_active',
      );
    }
    const inserted = await client.query<{
      id: string;
      revision_number: number;
      schema_version: number;
      configuration_json: unknown;
      created_at: Date;
      activated_at: Date | null;
    }>(
      `INSERT INTO app_configuration_revisions
         (revision_number, schema_version, configuration_json, validation_status, is_active, activated_at)
       VALUES ($1, $2, $3, 'valid', $4, CASE WHEN $4 THEN now() ELSE NULL END)
       RETURNING id, revision_number, schema_version, configuration_json, created_at, activated_at`,
      [revisionNumber, configuration.schemaVersion, JSON.stringify(configuration), activate],
    );
    const row = inserted.rows[0];
    if (!row) {
      throw new Error('Configuration revision insert returned no row');
    }
    return toRevision(row);
  });
};

export const getActiveConfiguration = async (pool: Pool): Promise<ConfigurationRevision> => {
  const result = await pool.query<{
    id: string;
    revision_number: number;
    schema_version: number;
    configuration_json: unknown;
    created_at: Date;
    activated_at: Date | null;
  }>(
    `SELECT id, revision_number, schema_version, configuration_json, created_at, activated_at
       FROM app_configuration_revisions
      WHERE is_active
      LIMIT 1`,
  );
  const row = result.rows[0];
  if (!row) {
    throw new NoActiveConfigurationError();
  }
  return toRevision(row);
};

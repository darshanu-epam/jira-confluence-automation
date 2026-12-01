import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applicationConfigurationSchema } from '@jira-confluence-automation/shared';
import {
  ConfigurationValidationError,
  createConfigurationRevision,
  getActiveConfiguration,
} from './configuration-repository.js';
import { loadMigrations, applyMigrations } from './database.js';
import { fileURLToPath } from 'node:url';

// Runs only against a disposable PostgreSQL instance; set TEST_DATABASE_URL to enable.
const databaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

const sample = applicationConfigurationSchema.parse({
  schemaVersion: 1,
  jira: {
    siteUrl: 'https://example.atlassian.net',
    accountIdentifier: 'SYN-ACCOUNT',
    projectKey: 'SYN',
    boardId: 101,
    productionMarker: 'Production',
    fieldIds: {
      priority: 'priority',
      status: 'status',
      storyPoints: 'customfield_1',
      assignee: 'assignee',
      sprint: 'customfield_2',
    },
    issueTypes: {
      incident: ['Incident'],
      problem: ['Problem'],
      serviceRequest: ['Service Request'],
      bug: ['Bug'],
      plannedWork: ['Story'],
    },
    priorityMap: { Highest: 'P1', High: 'P2', Medium: 'P3', Low: 'P4' },
    statusMap: { 'To Do': 'todo', 'In Progress': 'inProgress', Done: 'done' },
  },
  reporting: {
    timeZone: 'Asia/Kolkata',
    slaTargets: {
      responseMinutes: { P1: 60, P2: 240, P3: 480, P4: 960 },
      resolutionMinutes: { P1: 480, P2: 960, P3: 2880, P4: 5760 },
    },
    businessHours: { startHour: 9, endHour: 18, workingDays: [1, 2, 3, 4, 5] },
    ragThresholds: {
      slaGreenPercent: 95,
      slaAmberPercent: 90,
      sprintGreenDeviation: -10,
      sprintAmberDeviation: -20,
      raidGreenMax: 0,
      raidAmberMax: 2,
    },
  },
  confluence: { raidPageId: 'SYN-PAGE', columnMappings: { type: 'Type' } },
  workload: { retentionDays: 90 },
  retention: { reportDataMonths: 12, encryptedBackupDays: 30 },
  artifacts: { formats: ['powerpoint', 'metrics'], storageKeyPolicy: 'dated-relative' },
  operationalNotes: [],
});

describeWithDatabase('configuration repository (PostgreSQL)', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    const migrations = await loadMigrations(
      fileURLToPath(new URL('../../migrations', import.meta.url)),
    );
    await applyMigrations(pool, migrations);
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE app_configuration_revisions RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates numbered revisions and activates only the newest one', async () => {
    const first = await createConfigurationRevision(pool, sample);
    const second = await createConfigurationRevision(pool, {
      ...sample,
      jira: { ...sample.jira, projectKey: 'SYN2' },
    });

    expect(first.revisionNumber).toBe(1);
    expect(second.revisionNumber).toBe(2);
    const active = await getActiveConfiguration(pool);
    expect(active.id).toBe(second.id);
    expect(active.configuration.jira.projectKey).toBe('SYN2');

    const activeCount = await pool.query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM app_configuration_revisions WHERE is_active',
    );
    expect(activeCount.rows[0]?.count).toBe('1');
  });

  it('rejects invalid configuration without writing any revision', async () => {
    await createConfigurationRevision(pool, sample);
    const invalid = { ...sample, jira: { ...sample.jira, apiToken: 'do-not-store' } };

    await expect(createConfigurationRevision(pool, invalid)).rejects.toBeInstanceOf(
      ConfigurationValidationError,
    );
    const count = await pool.query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM app_configuration_revisions',
    );
    expect(count.rows[0]?.count).toBe('1');
    const stored = await pool.query<{ text: string }>(
      'SELECT configuration_json::text AS text FROM app_configuration_revisions',
    );
    expect(stored.rows.map((row) => row.text).join('')).not.toContain('do-not-store');
  });

  it('fails closed when no active revision exists', async () => {
    await expect(getActiveConfiguration(pool)).rejects.toThrow(/No active configuration/);
  });

  it('keeps the stored configuration unchanged when a later revision is activated', async () => {
    const first = await createConfigurationRevision(pool, sample);
    await createConfigurationRevision(pool, {
      ...sample,
      jira: { ...sample.jira, projectKey: 'SYN2' },
    });

    const stored = await pool.query<{ configuration_json: unknown }>(
      'SELECT configuration_json FROM app_configuration_revisions WHERE id = $1',
      [first.id],
    );
    expect(stored.rows[0]?.configuration_json).toMatchObject({
      jira: { projectKey: 'SYN' },
    });
  });
});

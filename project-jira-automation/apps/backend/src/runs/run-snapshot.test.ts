import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applicationConfigurationSchema } from '@jira-confluence-automation/shared';
import { createApp } from '../app.js';
import { createConfigurationRevision } from '../storage/configuration-repository.js';
import { applyMigrations, loadMigrations } from '../storage/database.js';
import { createRunService } from './run-service.js';

// Runs only against a disposable PostgreSQL instance; set TEST_DATABASE_URL to enable.
const databaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

const origin = 'http://127.0.0.1:3000';
const key = (suffix: string): string => `run-snap-key-${suffix}-0123456789`;

const configuration = applicationConfigurationSchema.parse({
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

describeWithDatabase('run configuration snapshots and regeneration (PostgreSQL)', () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    await applyMigrations(
      pool,
      await loadMigrations(fileURLToPath(new URL('../../migrations', import.meta.url))),
    );
    app = createApp({
      allowedOrigins: [origin],
      readiness: async () => true,
      runs: createRunService(pool),
    });
  });

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE durable_jobs, report_config_snapshots, report_metrics, report_commentary_revisions, report_artifacts, report_runs, app_configuration_revisions CASCADE',
    );
  });

  afterAll(async () => {
    await pool.end();
  });

  const createRunWith = (suffix: string, body: object = { sourceMode: 'mock' }) =>
    request(app)
      .post('/api/v1/report-runs')
      .set('Origin', origin)
      .set('Idempotency-Key', key(suffix))
      .send(body);

  it('blocks run creation when no active configuration exists and writes nothing', async () => {
    const response = await createRunWith('a');
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('CONFIGURATION_INVALID');

    const runs = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM report_runs');
    expect(runs.rows[0]?.count).toBe('0');
  });

  it('records the active revision and a snapshot of its settings for each run', async () => {
    const revision = await createConfigurationRevision(pool, configuration);
    const response = await createRunWith('b');
    expect(response.status).toBe(202);

    const snapshot = await pool.query<{
      config_revision_id: string;
      configuration_json: { jira: { projectKey: string } };
    }>(
      'SELECT config_revision_id, configuration_json FROM report_config_snapshots WHERE report_run_id = $1',
      [response.body.id],
    );
    expect(snapshot.rows).toHaveLength(1);
    expect(snapshot.rows[0]?.config_revision_id).toBe(revision.id);
    expect(snapshot.rows[0]?.configuration_json.jira.projectKey).toBe('SYN');
  });

  it('keeps an existing run snapshot unchanged after a newer revision is activated', async () => {
    await createConfigurationRevision(pool, configuration);
    const first = await createRunWith('c');
    await createConfigurationRevision(pool, {
      ...configuration,
      jira: { ...configuration.jira, projectKey: 'SYN2' },
    });

    const stored = await pool.query<{ configuration_json: { jira: { projectKey: string } } }>(
      'SELECT configuration_json FROM report_config_snapshots WHERE report_run_id = $1',
      [first.body.id],
    );
    expect(stored.rows[0]?.configuration_json.jira.projectKey).toBe('SYN');
  });

  it('creates a regeneration linked to its parent and keeps the parent unchanged', async () => {
    await createConfigurationRevision(pool, configuration);
    const parent = await createRunWith('d');
    const regenerated = await request(app)
      .post(`/api/v1/report-runs/${parent.body.id}/regenerate`)
      .set('Origin', origin)
      .set('Idempotency-Key', key('e'))
      .send({});

    expect(regenerated.status).toBe(202);
    expect(regenerated.body.parentRunId).toBe(parent.body.id);
    expect(regenerated.body.id).not.toBe(parent.body.id);

    const stillThere = await request(app).get(`/api/v1/report-runs/${parent.body.id}`);
    expect(stillThere.status).toBe(200);
    expect(stillThere.body.parentRunId).toBeNull();
  });

  it('returns 404 when regenerating an unknown run', async () => {
    await createConfigurationRevision(pool, configuration);
    const response = await request(app)
      .post('/api/v1/report-runs/00000000-0000-4000-8000-000000000000/regenerate')
      .set('Origin', origin)
      .set('Idempotency-Key', key('f'))
      .send({});
    expect(response.status).toBe(404);
  });

  it('keeps regeneration idempotency separate from creation for the same key', async () => {
    await createConfigurationRevision(pool, configuration);
    const parent = await createRunWith('g');
    const regenerated = await request(app)
      .post(`/api/v1/report-runs/${parent.body.id}/regenerate`)
      .set('Origin', origin)
      .set('Idempotency-Key', key('g'))
      .send({});
    expect(regenerated.status).toBe(202);
    expect(regenerated.body.id).not.toBe(parent.body.id);
  });
});

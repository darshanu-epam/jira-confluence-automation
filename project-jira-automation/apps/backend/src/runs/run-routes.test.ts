import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { applyMigrations, loadMigrations } from '../storage/database.js';
import { createConfigurationRevision } from '../storage/configuration-repository.js';
import { applicationConfigurationSchema } from '@jira-confluence-automation/shared';

const routeConfiguration = applicationConfigurationSchema.parse({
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
import { createRunService } from './run-service.js';

// Runs only against a disposable PostgreSQL instance; set TEST_DATABASE_URL to enable.
const databaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

const origin = 'http://127.0.0.1:3000';
const key = (suffix: string): string => `run-route-key-${suffix}-0123456789`;

describeWithDatabase('run routes (PostgreSQL)', () => {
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
    // Run creation fails closed without an active configuration, so each test starts with one.
    await createConfigurationRevision(pool, routeConfiguration);
  });

  afterAll(async () => {
    await pool.end();
  });

  const create = (idempotencyKey: string, body: object) =>
    request(app)
      .post('/api/v1/report-runs')
      .set('Origin', origin)
      .set('Idempotency-Key', idempotencyKey)
      .send(body);

  it('accepts a run with 202, Retry-After, and a queued status', async () => {
    const response = await create(key('a'), {
      sourceMode: 'mock',
      asOf: '2026-11-25T10:00:00+05:30',
    });
    expect(response.status).toBe(202);
    expect(response.headers['retry-after']).toBe('2');
    expect(response.body).toMatchObject({ status: 'queued', reviewStatus: 'pending_review' });
    expect(response.body.periodEnd).toBe('2026-11-25T04:30:00.000Z');
  });

  it('returns the same run with 200 when the same key and body are repeated', async () => {
    const body = { sourceMode: 'mock' };
    const first = await create(key('b'), body);
    const replay = await create(key('b'), body);
    expect(replay.status).toBe(200);
    expect(replay.body.id).toBe(first.body.id);
  });

  it('returns 409 when a key is reused with a different request', async () => {
    await create(key('c'), { sourceMode: 'mock' });
    const conflict = await create(key('c'), { sourceMode: 'live' });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('CONFLICT');
  });

  it('requires a well-formed Idempotency-Key', async () => {
    const response = await request(app)
      .post('/api/v1/report-runs')
      .set('Origin', origin)
      .send({ sourceMode: 'mock' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an asOf without an offset and a future asOf', async () => {
    const noOffset = await create(key('d'), { sourceMode: 'mock', asOf: '2026-11-25T10:00:00' });
    expect(noOffset.status).toBe(400);
    const future = await create(key('e'), {
      sourceMode: 'mock',
      asOf: '2999-01-01T00:00:00+05:30',
    });
    expect(future.status).toBe(400);
  });

  it('returns 404 for an unknown run ID', async () => {
    const response = await request(app).get(
      '/api/v1/report-runs/00000000-0000-4000-8000-000000000000',
    );
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('pages history with bounded limits and an opaque cursor', async () => {
    for (const suffix of ['f', 'g', 'h']) {
      await create(key(suffix), { sourceMode: 'mock' });
    }
    const first = await request(app).get('/api/v1/report-runs?limit=2').set('Origin', origin);
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(2);
    expect(first.body.nextCursor).toEqual(expect.any(String));

    const second = await request(app)
      .get(`/api/v1/report-runs?limit=2&cursor=${encodeURIComponent(first.body.nextCursor)}`)
      .set('Origin', origin);
    expect(second.body.items).toHaveLength(1);
    expect(second.body.nextCursor).toBeNull();
    const ids = [...first.body.items, ...second.body.items].map((run: { id: string }) => run.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('returns unavailable metrics with a reason, never zero, until source data is collected', async () => {
    const created = await create(key('m'), { sourceMode: 'mock' });
    const response = await request(app)
      .get(`/api/v1/report-runs/${created.body.id}/metrics`)
      .set('Origin', origin);
    expect(response.status).toBe(200);
    expect(response.body.dataAvailability.jira).toBe('unavailable');
    expect(response.body.currentWindow.incidents).toEqual({
      status: 'unavailable',
      reason: 'source data has not been collected for this run',
    });
    expect(JSON.stringify(response.body)).not.toMatch(/"value":\s*0/);
  });

  it('returns 404 for metrics of an unknown run', async () => {
    const response = await request(app).get(
      '/api/v1/report-runs/00000000-0000-4000-8000-000000000000/metrics',
    );
    expect(response.status).toBe(404);
  });

  it('rejects limits above 100 and malformed cursors', async () => {
    const tooLarge = await request(app).get('/api/v1/report-runs?limit=500');
    expect(tooLarge.status).toBe(400);
    const badCursor = await request(app).get('/api/v1/report-runs?cursor=garbage');
    expect(badCursor.status).toBe(400);
  });
});

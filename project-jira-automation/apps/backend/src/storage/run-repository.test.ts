import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { computeReportingWindow } from '../runs/reporting-window.js';
import { applyMigrations, loadMigrations } from './database.js';
import { createConfigurationRevision } from './configuration-repository.js';
import { applicationConfigurationSchema } from '@jira-confluence-automation/shared';

const validConfiguration = applicationConfigurationSchema.parse({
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
import {
  IdempotencyConflictError,
  InvalidCursorError,
  RunNotFoundError,
  createRun,
  findRunByIdempotencyKey,
  getRun,
  listRuns,
} from './run-repository.js';

// Runs only against a disposable PostgreSQL instance; set TEST_DATABASE_URL to enable.
const databaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

const window = computeReportingWindow(new Date('2026-11-27T12:00:00+05:30'));
// Each run needs a snapshot of a real active revision; beforeEach creates one and sets this.
let snapshot: { configRevisionId: string; schemaVersion: number; configuration: unknown } = {
  configRevisionId: '',
  schemaVersion: 1,
  configuration: {},
};
const principal = 'manager';
const endpoint = 'report-runs:create' as const;

describeWithDatabase('run repository (PostgreSQL)', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    await applyMigrations(
      pool,
      await loadMigrations(fileURLToPath(new URL('../../migrations', import.meta.url))),
    );
  });

  beforeEach(async () => {
    // Children first: durable_jobs and commentary reference report_runs.
    await pool.query(
      'TRUNCATE durable_jobs, report_config_snapshots, report_metrics, report_commentary_revisions, report_artifacts, report_runs, app_configuration_revisions CASCADE',
    );
    const revision = await createConfigurationRevision(pool, validConfiguration);
    snapshot = {
      configRevisionId: revision.id,
      schemaVersion: revision.schemaVersion,
      configuration: revision.configuration,
    };
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates a queued run with its reporting period', async () => {
    const run = await createRun(pool, { sourceMode: 'mock', window, snapshot });
    expect(run.status).toBe('queued');
    expect(run.reviewStatus).toBe('pending_review');
    expect(run.periodStart.toISOString()).toBe(window.start.toISOString());
    expect(run.periodEnd.toISOString()).toBe(window.end.toISOString());
  });

  it('returns the same run for a repeated key and the same request', async () => {
    const context = {
      principalScope: principal,
      endpointScope: endpoint,
      key: 'key-0001-abcdef',
      fingerprint: 'fp-1',
    };
    const first = await createRun(pool, {
      sourceMode: 'mock',
      window,
      idempotency: context,
      snapshot,
    });
    const replay = await findRunByIdempotencyKey(pool, context);
    expect(replay?.id).toBe(first.id);
  });

  it('rejects a repeated key reused with a different request fingerprint', async () => {
    const context = {
      principalScope: principal,
      endpointScope: endpoint,
      key: 'key-0002-abcdef',
      fingerprint: 'fp-1',
    };
    await createRun(pool, { sourceMode: 'mock', window, idempotency: context, snapshot });
    await expect(
      findRunByIdempotencyKey(pool, { ...context, fingerprint: 'fp-2' }),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
  });

  it('scopes idempotency keys by endpoint so creation and regeneration do not collide', async () => {
    const context = {
      principalScope: principal,
      endpointScope: endpoint,
      key: 'key-0003-abcdef',
      fingerprint: 'fp-1',
    };
    await createRun(pool, { sourceMode: 'mock', window, idempotency: context, snapshot });
    const regenerate = await findRunByIdempotencyKey(pool, {
      ...context,
      endpointScope: 'report-runs:regenerate',
    });
    expect(regenerate).toBeNull();
  });

  it('does not create a run when the job insert fails', async () => {
    const context = {
      principalScope: principal,
      endpointScope: endpoint,
      key: 'key-0004-abcdef',
      fingerprint: 'fp-1',
    };
    await createRun(pool, { sourceMode: 'mock', window, idempotency: context, snapshot });
    const before = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM report_runs');
    await expect(
      createRun(pool, { sourceMode: 'mock', window, idempotency: context, snapshot }),
    ).rejects.toThrow();
    const after = await pool.query<{ count: string }>('SELECT COUNT(*) AS count FROM report_runs');
    expect(after.rows[0]?.count).toBe(before.rows[0]?.count);
  });

  it('keeps prior runs when a regeneration links to its parent', async () => {
    const parent = await createRun(pool, { sourceMode: 'mock', window, snapshot });
    const child = await createRun(pool, {
      sourceMode: 'mock',
      window,
      parentRunId: parent.id,
      snapshot,
    });
    expect(child.parentRunId).toBe(parent.id);
    expect((await getRun(pool, parent.id)).id).toBe(parent.id);
  });

  it('returns not found for unknown run IDs', async () => {
    await expect(getRun(pool, '00000000-0000-4000-8000-000000000000')).rejects.toBeInstanceOf(
      RunNotFoundError,
    );
  });

  it('pages history newest first with stable, non-overlapping cursors', async () => {
    const created = [];
    for (let index = 0; index < 5; index += 1) {
      created.push(await createRun(pool, { sourceMode: 'mock', window, snapshot }));
    }
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await listRuns(pool, 2, cursor);
      seen.push(...page.items.map((run) => run.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);

    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
    // Newest first: the last created run must appear before the first created run.
    expect(seen.indexOf(created[4]?.id ?? '')).toBeLessThan(seen.indexOf(created[0]?.id ?? ''));
  });

  it('rejects a malformed or tampered cursor', async () => {
    await expect(listRuns(pool, 2, 'not-a-cursor')).rejects.toBeInstanceOf(InvalidCursorError);
  });
});

import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createMockJira } from '../../mock-jira/server.mjs';
import { applicationConfigurationSchema } from '@jira-confluence-automation/shared';
import { applyMigrations, loadMigrations } from '../storage/database.js';
import { processOnce } from './processor.js';
import { sprintCollectionWork } from './sprint-work.js';

// End-to-end sprint collection against the local Jira stand-in. The real client, paging and
// persistence run; only the Jira site is replaced. Runs only with TEST_DATABASE_URL.
const databaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

describeWithDatabase('sprint collection against the mock Jira site', () => {
  let pool: Pool;
  let mock: Server;
  let siteUrl: string;
  let outputRoot: string;
  const now = new Date('2026-11-27T12:00:00+05:30');

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    await applyMigrations(
      pool,
      await loadMigrations(fileURLToPath(new URL('../../migrations', import.meta.url))),
    );
    mock = createMockJira();
    await new Promise<void>((resolve) => mock.listen(0, '127.0.0.1', resolve));
    siteUrl = `http://127.0.0.1:${String((mock.address() as AddressInfo).port)}`;
    outputRoot = await mkdtemp(join(tmpdir(), 'mock-jira-output-'));
  });

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE durable_jobs, report_metrics, report_runs, app_configuration_revisions CASCADE',
    );
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => mock.close(() => resolve()));
    await rm(outputRoot, { recursive: true, force: true });
    await pool.end();
  });

  it('collects the active sprint and velocity from the mock site and stores them for the run', async () => {
    // A complete configuration from the shared schema. The stored site must be HTTPS by rule, so the
    // stored value stays valid; the job reads its live site from JIRA_SITE_URL, set below to the mock.
    const config = applicationConfigurationSchema.parse({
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
          storyPoints: 'customfield_10016',
          assignee: 'assignee',
          sprint: 'customfield_10020',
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
    const revision = await pool.query<{ id: string }>(
      `INSERT INTO app_configuration_revisions
         (revision_number, schema_version, configuration_json, validation_status, is_active, activated_at)
       VALUES (1, 1, $1, 'valid', true, now()) RETURNING id`,
      [JSON.stringify(config)],
    );
    expect(revision.rows[0]?.id).toBeDefined();

    const run = await pool.query<{ id: string }>(
      `INSERT INTO report_runs (id, period_start, period_end, source_mode, trigger_kind, status)
       VALUES (gen_random_uuid(), '2026-11-23T00:00:00Z', '2026-11-27T12:00:00Z', 'mock', 'manual', 'queued')
       RETURNING id`,
    );
    const runId = run.rows[0]?.id as string;
    await pool.query(
      `INSERT INTO durable_jobs (id, report_run_id, job_type, trigger_kind, status, max_attempts)
       VALUES (gen_random_uuid(), $1, 'report_generation', 'manual', 'queued', 3)`,
      [runId],
    );

    process.env.JIRA_SITE_URL = siteUrl;
    process.env.JIRA_EMAIL = 'svc@example.test';
    process.env.JIRA_API_TOKEN = 'MOCK-TOKEN';
    process.env.ARTIFACT_OUTPUT_ROOT = outputRoot;
    try {
      const outcome = await processOnce({
        pool,
        workerId: 'worker-mock',
        now: () => now,
        work: sprintCollectionWork(pool, () => now),
      });
      expect(outcome).toBe('incomplete');
    } finally {
      delete process.env.JIRA_SITE_URL;
      delete process.env.JIRA_EMAIL;
      delete process.env.JIRA_API_TOKEN;
      delete process.env.ARTIFACT_OUTPUT_ROOT;
    }

    const stored = await pool.query<{
      metrics_json: {
        activeSprint: { name: string };
        velocity: { status: string; value?: number };
      };
    }>('SELECT metrics_json FROM report_metrics WHERE report_run_id = $1', [runId]);
    expect(stored.rows[0]?.metrics_json.activeSprint.name).toBe('SYN Sprint 7');
    // Sprint 4 has no points, so velocity is the mean of sprints 3, 2 and 1: (6 + 9 + 12) / 3 = 9.
    expect(stored.rows[0]?.metrics_json.velocity).toEqual({ status: 'available', value: 9 });
    const run2 = await pool.query('SELECT status FROM report_runs WHERE id = $1', [runId]);
    expect(run2.rows[0]?.status).toBe('incomplete');

    // The worker path also records a metrics artifact whose file exists and matches its checksum.
    const artifact = await pool.query<{ storage_key: string; checksum: string }>(
      "SELECT storage_key, checksum FROM report_artifacts WHERE report_run_id = $1 AND artifact_type = 'metrics'",
      [runId],
    );
    expect(artifact.rows).toHaveLength(1);
    const bytes = await readFile(join(outputRoot, artifact.rows[0]?.storage_key ?? ''));
    expect(artifact.rows[0]?.checksum).toBe(
      `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
    );
  });
});

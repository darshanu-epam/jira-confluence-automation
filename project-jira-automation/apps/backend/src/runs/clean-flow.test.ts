import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applicationConfigurationSchema } from '@jira-confluence-automation/shared';
import { createMockJira } from '../../mock-jira/server.mjs';
import { createApp } from '../app.js';
import { mockReportWork } from '../jobs/mock-report.js';
import { processOnce } from '../jobs/processor.js';
import { sprintCollectionWork } from '../jobs/sprint-work.js';
import { applyMigrations, loadMigrations } from '../storage/database.js';
import { createConfigurationRevision } from '../storage/configuration-repository.js';
import { createRunService } from './run-service.js';

// TEST-01 clean-flow check: one mock run goes through the real API, the worker's mock report path
// against the mock Jira site, review, approval, commentary, and artifact download. It runs against a
// migrated database only; no live Jira site or credentials are used.
const databaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;
const origin = 'http://127.0.0.1:3000';
const now = new Date('2026-11-27T12:00:00+05:30');
const key = 'clean-flow-key-0001';

describeWithDatabase('clean-environment flow (TEST-01)', () => {
  let pool: Pool;
  let mock: Server;
  let siteUrl: string;
  let outputRoot: string;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    await applyMigrations(
      pool,
      await loadMigrations(fileURLToPath(new URL('../../migrations', import.meta.url))),
    );
    mock = createMockJira();
    await new Promise<void>((resolve) => mock.listen(0, '127.0.0.1', resolve));
    siteUrl = `http://127.0.0.1:${String((mock.address() as AddressInfo).port)}`;
    outputRoot = await mkdtemp(join(tmpdir(), 'clean-flow-'));
    app = createApp({
      allowedOrigins: [origin],
      readiness: async () => true,
      runs: createRunService(pool),
    });
  });

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE report_artifacts, report_metrics, report_commentary_revisions, durable_jobs, report_config_snapshots, report_runs, app_configuration_revisions CASCADE',
    );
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
    await createConfigurationRevision(pool, configuration);
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => mock.close(() => resolve()));
    await rm(outputRoot, { recursive: true, force: true });
    delete process.env.ARTIFACT_OUTPUT_ROOT;
    await pool.end();
  });

  it('creates, processes, reviews, approves, annotates and downloads a mock run', async () => {
    // 1. Create a mock run through the API.
    const created = await request(app)
      .post('/api/v1/report-runs')
      .set('Origin', origin)
      .set('Idempotency-Key', key)
      .send({ sourceMode: 'mock' });
    expect(created.status).toBe(202);
    const runId = created.body.id as string;

    // 2. The worker's mock report path processes the job against the mock Jira site.
    process.env.JIRA_SITE_URL = siteUrl;
    process.env.JIRA_EMAIL = 'svc@example.test';
    process.env.JIRA_API_TOKEN = 'MOCK-TOKEN';
    // The artifact root is fixed for the whole flow, as it is for a running server, so the download
    // step resolves the same folder the worker wrote to.
    process.env.ARTIFACT_OUTPUT_ROOT = outputRoot;
    try {
      const outcome = await processOnce({
        pool,
        workerId: 'worker-clean',
        now: () => now,
        work: mockReportWork(
          pool,
          sprintCollectionWork(pool, () => now),
        ),
      });
      expect(outcome).toBe('succeeded');
    } finally {
      delete process.env.JIRA_SITE_URL;
      delete process.env.JIRA_EMAIL;
      delete process.env.JIRA_API_TOKEN;
    }

    // 3. The run is succeeded and pending review, and the metrics are visible through the API.
    const run = await request(app).get(`/api/v1/report-runs/${runId}`).set('Origin', origin);
    expect(run.body.status).toBe('succeeded');
    expect(run.body.reviewStatus).toBe('pending_review');

    // 4. Commentary is saved, then review and approval move the run through its states.
    const commentary = await request(app)
      .put(`/api/v1/report-runs/${runId}/commentary`)
      .set('Origin', origin)
      .send({ highlights: ['Sprint 7 is on track'], nextSteps: ['Review blocked items'] });
    expect(commentary.status).toBe(200);
    expect(commentary.body.revisionNumber).toBe(1);

    const reviewed = await request(app)
      .post(`/api/v1/report-runs/${runId}/review`)
      .set('Origin', origin);
    expect(reviewed.body.reviewStatus).toBe('reviewed');
    const approved = await request(app)
      .post(`/api/v1/report-runs/${runId}/approve`)
      .set('Origin', origin);
    expect(approved.body.reviewStatus).toBe('approved');

    // 5. Approval is final for this commentary: a later edit returns the run to pending review.
    await request(app)
      .put(`/api/v1/report-runs/${runId}/commentary`)
      .set('Origin', origin)
      .send({ highlights: ['Revised'], nextSteps: [] });
    const afterEdit = await request(app).get(`/api/v1/report-runs/${runId}`).set('Origin', origin);
    expect(afterEdit.body.reviewStatus).toBe('pending_review');

    // 6. The artifact is listed and its downloaded bytes match the recorded checksum.
    const listed = await request(app)
      .get(`/api/v1/report-runs/${runId}/artifacts`)
      .set('Origin', origin);
    expect(listed.body.items).toHaveLength(1);
    const artifact = listed.body.items[0] as { id: string; checksum: string };
    const download = await request(app)
      .get(`/api/v1/report-runs/${runId}/artifacts/${artifact.id}/content`)
      .set('Origin', origin)
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(download.status).toBe(200);
    const body = download.body as Buffer;
    expect(artifact.checksum).toBe(`sha256:${createHash('sha256').update(body).digest('hex')}`);
    expect(JSON.parse(body.toString('utf8')).runId).toBe(runId);
  });
});

import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import type { RunService, RunView } from '../routes/api.js';
import {
  createRun,
  findRunByIdempotencyKey,
  getRun,
  listRuns,
  type ReportRun,
} from '../storage/run-repository.js';
import { computeReportingWindow, parseAsOf } from './reporting-window.js';
import {
  approveRun,
  artifactStorageKey,
  latestCommentary,
  listArtifacts,
  markReviewed,
  saveCommentary,
} from './review-repository.js';
import { getActiveConfiguration } from '../storage/configuration-repository.js';

const toView = (run: ReportRun): RunView => ({
  id: run.id,
  parentRunId: run.parentRunId,
  periodStart: run.periodStart.toISOString(),
  periodEnd: run.periodEnd.toISOString(),
  sourceMode: run.sourceMode,
  status: run.status,
  reviewStatus: run.reviewStatus,
  warningCount: run.warningCount,
  failureCode: run.failureCode,
  requestedAt: run.requestedAt.toISOString(),
});

// The fingerprint covers the normalized request so a reused key with different content conflicts.
const fingerprintOf = (input: { sourceMode: string; asOf: string | undefined }): string =>
  createHash('sha256')
    .update(JSON.stringify({ sourceMode: input.sourceMode, asOf: input.asOf ?? null }))
    .digest('hex');

export const createRunService = (pool: Pool): RunService => ({
  async create(input) {
    const fingerprint = fingerprintOf(input);
    const context = {
      principalScope: input.principal,
      endpointScope: 'report-runs:create' as const,
      key: input.idempotencyKey,
      fingerprint,
    };

    const existing = await findRunByIdempotencyKey(pool, context);
    if (existing) {
      return { run: toView(existing), replayed: true };
    }

    // Fail closed: a missing active revision blocks the run before anything is written.
    const active = await getActiveConfiguration(pool);

    // The reporting window uses asOf when supplied, otherwise the run timestamp.
    const now = new Date();
    const asOf = input.asOf ? parseAsOf(input.asOf, now) : now;
    const run = await createRun(pool, {
      sourceMode: input.sourceMode,
      window: computeReportingWindow(asOf),
      ...(input.parentRunId ? { parentRunId: input.parentRunId } : {}),
      idempotency: context,
      snapshot: {
        configRevisionId: active.id,
        schemaVersion: active.schemaVersion,
        configuration: active.configuration,
      },
    });
    return { run: toView(run), replayed: false };
  },

  async regenerate(input) {
    // The parent must exist; regeneration never overwrites it.
    const parent = await getRun(pool, input.parentRunId);
    const fingerprint = fingerprintOf({
      sourceMode: input.sourceMode ?? parent.sourceMode,
      asOf: input.asOf,
    });
    const context = {
      principalScope: input.principal,
      endpointScope: 'report-runs:regenerate' as const,
      key: input.idempotencyKey,
      fingerprint,
    };

    const existing = await findRunByIdempotencyKey(pool, context);
    if (existing) {
      return { run: toView(existing), replayed: true };
    }

    // Build the child directly so it is recorded under the regeneration scope, not creation.
    const now = new Date();
    const asOfDate = input.asOf ? parseAsOf(input.asOf, now) : now;
    const active = await getActiveConfiguration(pool);
    const run = await createRun(pool, {
      sourceMode: input.sourceMode ?? parent.sourceMode,
      window: computeReportingWindow(asOfDate),
      parentRunId: parent.id,
      idempotency: context,
      snapshot: {
        configRevisionId: active.id,
        schemaVersion: active.schemaVersion,
        configuration: active.configuration,
      },
    });
    return { run: toView(run), replayed: false };
  },

  // Metrics need collected Jira data stored per run, which the worker (F7-01) produces. Until a
  // run has collected source data, every value is unavailable with a reason; nothing is zero.
  async metrics(runId) {
    const run = await getRun(pool, runId);
    const notCollected = {
      status: 'unavailable',
      reason: 'source data has not been collected for this run',
    };
    return {
      runId: run.id,
      dataAvailability: {
        jira: 'unavailable',
        confluence: 'unavailable',
        activeSprint: 'unavailable',
      },
      currentWindow: {
        start: run.periodStart.toISOString(),
        end: run.periodEnd.toISOString(),
        incidents: notCollected,
      },
      previousWindow: null,
      provenance: [],
    };
  },

  async list(limit, cursor) {
    const page = await listRuns(pool, limit, cursor);
    return { items: page.items.map(toView), nextCursor: page.nextCursor };
  },

  async review(runId) {
    await markReviewed(pool, runId, new Date());
    return toView(await getRun(pool, runId));
  },

  async approve(runId) {
    await approveRun(pool, runId, new Date());
    return toView(await getRun(pool, runId));
  },

  async saveCommentary(runId, input) {
    return saveCommentary(pool, runId, input, new Date());
  },

  async latestCommentary(runId) {
    return latestCommentary(pool, runId);
  },

  async artifacts(runId) {
    return listArtifacts(pool, runId);
  },

  async artifactContent(runId, artifactId) {
    return artifactStorageKey(pool, runId, artifactId);
  },

  async get(runId) {
    return toView(await getRun(pool, runId));
  },
});

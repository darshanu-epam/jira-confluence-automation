import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyMigrations, loadMigrations } from '../storage/database.js';
import { recordMetricsArtifact } from './artifact-wiring.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

describeWithDatabase('metrics artifact wiring (PostgreSQL)', () => {
  let pool: Pool;
  let root: string;
  const generatedAt = new Date('2026-11-27T12:00:00+05:30');

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    await applyMigrations(
      pool,
      await loadMigrations(fileURLToPath(new URL('../../migrations', import.meta.url))),
    );
    root = await mkdtemp(join(tmpdir(), 'artifact-wiring-'));
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE report_artifacts, report_runs CASCADE');
  });

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
    await pool.end();
  });

  const seedRun = async () => {
    const run = await pool.query<{ id: string }>(
      `INSERT INTO report_runs (id, period_start, period_end, source_mode, trigger_kind, status)
       VALUES (gen_random_uuid(), '2026-11-23T00:00:00Z', '2026-11-27T12:00:00Z', 'mock', 'manual', 'queued')
       RETURNING id`,
    );
    return run.rows[0]?.id as string;
  };

  it('writes the metrics file and records a checksum that matches the stored bytes', async () => {
    const runId = await seedRun();
    const recorded = await recordMetricsArtifact(pool, {
      outputRoot: root,
      runDate: '2026-11-27',
      runId,
      metrics: { sprint: { velocity: 9 } },
      generatedAt,
    });

    const bytes = await readFile(join(root, recorded.storageKey));
    expect(recorded.checksum).toBe(`sha256:${createHash('sha256').update(bytes).digest('hex')}`);
    expect(recorded.sizeBytes).toBe(bytes.byteLength);
    expect(recorded.storageKey).toBe(`2026-11-27/${runId}/metrics.json`);
  });

  it('persists a row whose storage key is relative and whose checksum matches the schema', async () => {
    const runId = await seedRun();
    await recordMetricsArtifact(pool, {
      outputRoot: root,
      runDate: '2026-11-27',
      runId,
      metrics: {},
      generatedAt,
    });
    const row = await pool.query<{ storage_key: string; checksum: string; artifact_type: string }>(
      'SELECT storage_key, checksum, artifact_type FROM report_artifacts WHERE report_run_id = $1',
      [runId],
    );
    expect(row.rows[0]?.artifact_type).toBe('metrics');
    expect(row.rows[0]?.storage_key.startsWith('/')).toBe(false);
    expect(row.rows[0]?.checksum).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('rejects a run date that could escape the output folder and records nothing', async () => {
    const runId = await seedRun();
    await expect(
      recordMetricsArtifact(pool, {
        outputRoot: root,
        runDate: '../escape',
        runId,
        metrics: {},
        generatedAt,
      }),
    ).rejects.toThrow('YYYY-MM-DD');
    const count = await pool.query('SELECT count(*)::int AS n FROM report_artifacts');
    expect(count.rows[0]?.n).toBe(0);
  });
});

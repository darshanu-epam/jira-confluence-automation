import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { storeArtifact } from './artifacts.js';

// Writes the metrics JSON for a run and records it in report_artifacts. Only artifacts whose content
// is actually produced are recorded, so a run cannot list an artifact it does not have.

export interface MetricsArtifactInput {
  outputRoot: string;
  runDate: string;
  runId: string;
  metrics: unknown;
  generatedAt: Date;
}

export interface RecordedArtifact {
  id: string;
  storageKey: string;
  checksum: string;
  sizeBytes: number;
}

export const recordMetricsArtifact = async (
  pool: Pool,
  input: MetricsArtifactInput,
): Promise<RecordedArtifact> => {
  const content = JSON.stringify(
    { schemaVersion: 1, runId: input.runId, metrics: input.metrics },
    null,
    2,
  );
  const stored = await storeArtifact({
    outputRoot: input.outputRoot,
    runDate: input.runDate,
    runId: input.runId,
    fileName: 'metrics.json',
    content,
  });

  // artifacts.ts returns a bare hex digest; report_artifacts requires the sha256: prefix.
  const checksum = `sha256:${stored.sha256}`;
  const id = randomUUID();
  await pool.query(
    `INSERT INTO report_artifacts
       (id, report_run_id, artifact_type, storage_key, filename, content_type, size_bytes, checksum, generated_at)
     VALUES ($1, $2, 'metrics', $3, 'metrics.json', 'application/json', $4, $5, $6)`,
    [id, input.runId, stored.storageKey, stored.byteSize, checksum, input.generatedAt],
  );
  return { id, storageKey: stored.storageKey, checksum, sizeBytes: stored.byteSize };
};

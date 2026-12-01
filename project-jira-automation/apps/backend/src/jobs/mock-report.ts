import type { Pool } from 'pg';
import { JobFailureError, type JobWork } from './processor.js';

// Mock report path for the clean-environment flow (TEST-01). The collection step stores the metrics
// and writes the metrics artifact (it is the only writer), so this wrapper only verifies both exist
// before marking the run succeeded. Collection's own result is 'incomplete' by design, which is
// expected here. The run is a mock run and is never presented as a live report.

export const mockReportWork = (pool: Pool, collect: JobWork): JobWork => ({
  execute: async (job) => {
    const collected = await collect.execute(job);
    if (collected !== 'incomplete') {
      throw new JobFailureError('MOCK_COLLECTION_FAILED', 'Mock collection did not store metrics');
    }
    const metrics = await pool.query('SELECT 1 FROM report_metrics WHERE report_run_id = $1', [
      job.reportRunId,
    ]);
    const artifact = await pool.query(
      "SELECT 1 FROM report_artifacts WHERE report_run_id = $1 AND artifact_type = 'metrics'",
      [job.reportRunId],
    );
    if (metrics.rowCount === 0 || artifact.rowCount === 0) {
      throw new JobFailureError('MOCK_OUTPUT_MISSING', 'Mock metrics or artifact were not stored');
    }
    return 'succeeded';
  },
});

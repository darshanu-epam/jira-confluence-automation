import type { Pool } from 'pg';
import { createJiraClient, JiraError } from '../integrations/jira/client.js';
import {
  JiraCredentialsError,
  readJiraCredentials,
  type JiraCredentials,
} from '../integrations/jira/credentials.js';
import { collectSprintMetrics } from '../metrics/sprint-collection.js';
import { recordMetricsArtifact } from '../reports/artifact-wiring.js';
import {
  getActiveConfiguration,
  type ConfigurationRevision,
} from '../storage/configuration-repository.js';
import { JobFailureError, type JobWork } from './processor.js';
import type { ClaimedJob } from './queue.js';

// Job step that collects sprint data for a run and stores it in report_metrics. Failures are
// mapped to fixed codes so the retry policy can classify them without seeing any secret or payload.

const JIRA_CODE: Record<string, string> = {
  authentication: 'JIRA_AUTH',
  permission: 'JIRA_PERMISSION',
  validation: 'JIRA_VALIDATION',
  rate_limited: 'JIRA_RATE_LIMITED',
  upstream: 'JIRA_SERVER_ERROR',
  timeout: 'JIRA_TIMEOUT',
  network: 'JIRA_NETWORK',
};

export const sprintCollectionWork = (pool: Pool, now: () => Date): JobWork => ({
  execute: async (job: ClaimedJob) => {
    let credentials: JiraCredentials;
    try {
      credentials = readJiraCredentials();
    } catch (error) {
      if (error instanceof JiraCredentialsError) {
        throw new JobFailureError(
          'JIRA_CREDENTIALS_MISSING',
          'Jira credentials are not configured',
        );
      }
      throw error;
    }

    let revision: ConfigurationRevision;
    try {
      revision = await getActiveConfiguration(pool);
    } catch {
      // A missing or invalid stored configuration is permanent: retrying cannot fix it. The message
      // is not kept because validation errors can echo configuration values.
      throw new JobFailureError(
        'CONFIGURATION_INVALID',
        'The active configuration is missing or invalid',
      );
    }
    const config = revision.configuration.jira;
    const client = createJiraClient(credentials);

    try {
      const result = await collectSprintMetrics(client, {
        boardId: config.boardId,
        mappings: config,
        fieldIds: { sprint: config.fieldIds.sprint, storyPoints: config.fieldIds.storyPoints },
        doneStatusNames: new Set(
          Object.entries(config.statusMap)
            .filter(([, group]) => group === 'done')
            .map(([name]) => name),
        ),
        evaluationAt: now(),
      });

      await pool.query(
        `INSERT INTO report_metrics
           (report_run_id, schema_version, generated_at, metrics_json, provenance_json, data_availability_json)
         VALUES ($1, 1, $2, $3, $4, $5)
         ON CONFLICT (report_run_id) DO UPDATE
           SET generated_at = EXCLUDED.generated_at,
               metrics_json = EXCLUDED.metrics_json,
               provenance_json = EXCLUDED.provenance_json,
               data_availability_json = EXCLUDED.data_availability_json`,
        [
          job.reportRunId,
          now(),
          JSON.stringify({
            sprint: result.metrics,
            velocity: result.velocity,
            activeSprint: result.activeSprint,
          }),
          JSON.stringify({ source: 'jira-agile', boardId: config.boardId }),
          JSON.stringify({ sprint: result.unavailableReason ?? 'available' }),
        ],
      );
      // The metrics artifact is written only after the metrics are stored, so a failure before this
      // point leaves no artifact row. Output folder comes from the protected runtime environment.
      await recordMetricsArtifact(pool, {
        outputRoot: process.env.ARTIFACT_OUTPUT_ROOT ?? 'data/output',
        // Dated folders follow the reporting time zone (IST), not UTC, so a late-evening run keeps its day.
        runDate: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now()),
        runId: job.reportRunId,
        metrics: {
          sprint: result.metrics,
          velocity: result.velocity,
          activeSprint: result.activeSprint,
        },
        generatedAt: now(),
      });

      // Sprint data is only one part of a report. Until the full report is built (F5/TEST-01), a run
      // is never marked succeeded on sprint data alone, so the run is reported as incomplete.
      return 'incomplete';
    } catch (error) {
      if (error instanceof JiraError) {
        throw new JobFailureError(
          JIRA_CODE[error.kind] ?? 'JIRA_UNKNOWN',
          'Jira collection failed',
        );
      }
      throw error;
    }
  },
});

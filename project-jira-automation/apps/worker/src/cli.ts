import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { JobFailureError, type JobWork } from '../../backend/src/jobs/processor.js';
import { createWorkerLoop } from './loop.js';

const port = Number(process.env.HEALTH_PORT ?? '3001');
const pollMs = Number(process.env.WORKER_POLL_MS ?? '5000');

// Report generation is not built yet (F5/TEST-01). Until it is, every job fails permanently, so no
// run can be marked succeeded without real output.
const notYetImplemented: JobWork = {
  execute: async () => {
    throw new JobFailureError(
      'REPORT_GENERATION_NOT_IMPLEMENTED',
      'Report generation is not implemented',
    );
  },
};

const pool = new Pool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? '5432'),
  database: process.env.DB_NAME ?? 'jira_automation',
  user: process.env.DB_USER ?? 'app',
  password: process.env.DB_PASSWORD,
});

const loop = createWorkerLoop({
  pool,
  work: notYetImplemented,
  workerId: `worker-${randomUUID()}`,
  pollMs,
});

const server = createServer((request, response) => {
  if (request.method !== 'GET' || request.url !== '/healthz') {
    response.writeHead(404);
    response.end();
    return;
  }

  const status = loop.status();
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(
    JSON.stringify({ status: status.status, jobProcessing: true, lastCycleAt: status.lastCycleAt }),
  );
});

server.listen(port, '0.0.0.0', () => {
  console.info(`Worker listening on port ${port}; polling for durable jobs`);
});
loop.start();

const shutdown = (): void => {
  void loop
    .stop()
    .then(() => pool.end())
    .then(() =>
      server.close((error) => {
        if (error) {
          console.error('Worker shutdown failed', error);
          process.exitCode = 1;
        }
      }),
    );
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

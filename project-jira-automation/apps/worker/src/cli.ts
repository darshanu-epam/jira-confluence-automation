import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { mockReportWork } from '../../backend/src/jobs/mock-report.js';
import { sprintCollectionWork } from '../../backend/src/jobs/sprint-work.js';
import { createWorkerLoop } from './loop.js';

const port = Number(process.env.HEALTH_PORT ?? '3001');
const pollMs = Number(process.env.WORKER_POLL_MS ?? '5000');

const pool = new Pool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? '5432'),
  database: process.env.DB_NAME ?? 'jira_automation',
  user: process.env.DB_USER ?? 'app',
  password: process.env.DB_PASSWORD,
});

// Each job collects sprint data. A run is never marked succeeded on sprint data alone (see
// sprint-work.ts), so the full report remains incomplete until F5/TEST-01 is built.
// MOCK_REPORT=1 runs the mock report path (used by the clean-environment flow). Without it, runs
// stay incomplete because only sprint data is collected.
const collection = sprintCollectionWork(pool, () => new Date());
const loop = createWorkerLoop({
  pool,
  work: process.env.MOCK_REPORT === '1' ? mockReportWork(pool, collection) : collection,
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

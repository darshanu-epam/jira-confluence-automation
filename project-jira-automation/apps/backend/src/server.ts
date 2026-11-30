import { createApp } from './app.js';
import { createRunService } from './runs/run-service.js';
import { checkDatabaseReady, createPool, readDatabaseConfig } from './storage/database.js';

const port = Number(process.env.PORT ?? '3000');
const pool = createPool(readDatabaseConfig());
const allowedOrigins = [
  process.env.PUBLIC_ORIGIN ?? `http://127.0.0.1:${String(port)}`,
  'http://127.0.0.1:5173',
];

const app = createApp({
  allowedOrigins,
  readiness: () => checkDatabaseReady(pool),
  runs: createRunService(pool),
});

const server = app.listen(port, '0.0.0.0', () => {
  console.info(`Backend listening on port ${String(port)}`);
});

const shutdown = (): void => {
  server.close((error) => {
    if (error) {
      console.error('Backend shutdown failed', error);
      process.exitCode = 1;
    }
    void pool.end();
  });
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

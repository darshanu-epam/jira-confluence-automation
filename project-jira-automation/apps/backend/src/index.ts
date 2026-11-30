import express from 'express';
import { checkDatabaseReady, createPool, readDatabaseConfig } from './storage/database.js';

const app = express();
const port = Number(process.env.PORT ?? '3000');
const pool = createPool(readDatabaseConfig());

app.disable('x-powered-by');
app.get('/healthz', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});

app.get('/readyz', async (_request, response) => {
  const databaseReady = await checkDatabaseReady(pool);
  response.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? 'ready' : 'not_ready',
    checks: { database: databaseReady ? 'ok' : 'unavailable' },
  });
});

const server = app.listen(port, '0.0.0.0', () => {
  console.info(`Backend listening on port ${port}`);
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

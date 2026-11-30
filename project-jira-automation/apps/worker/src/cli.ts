import { createServer } from 'node:http';

const port = Number(process.env.HEALTH_PORT ?? '3001');

const server = createServer((request, response) => {
  if (request.method !== 'GET' || request.url !== '/healthz') {
    response.writeHead(404);
    response.end();
    return;
  }

  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ status: 'idle', jobProcessing: false }));
});

server.listen(port, '0.0.0.0', () => {
  console.info(`Worker scaffold is idle on port ${port}; job processing is not implemented`);
});

const shutdown = (): void => {
  server.close((error) => {
    if (error) {
      console.error('Worker shutdown failed', error);
      process.exitCode = 1;
    }
  });
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

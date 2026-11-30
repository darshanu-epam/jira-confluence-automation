import express from 'express';

const app = express();
const port = Number(process.env.PORT ?? '3000');

app.disable('x-powered-by');
app.get('/healthz', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});

const server = app.listen(port, '0.0.0.0', () => {
  console.info(`Backend scaffold listening on port ${port}`);
});

const shutdown = (): void => {
  server.close((error) => {
    if (error) {
      console.error('Backend shutdown failed', error);
      process.exitCode = 1;
    }
  });
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

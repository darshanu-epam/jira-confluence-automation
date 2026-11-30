import express, { type Express } from 'express';
import { createApiRouter, type RunService } from './routes/api.js';
import { errorHandler } from './http/errors.js';
import { exactOrigin, requestId, requireJsonContentType } from './http/middleware.js';

export interface AppOptions {
  allowedOrigins: readonly string[];
  readiness: () => Promise<boolean>;
  runs?: RunService;
}

export const createApp = (options: AppOptions): Express => {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId);
  app.use(exactOrigin(options.allowedOrigins));
  app.use(requireJsonContentType);
  app.use(express.json({ limit: '1mb', strict: true }));

  app.get('/healthz', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.get('/readyz', async (_request, response) => {
    const databaseReady = await options.readiness();
    response.status(databaseReady ? 200 : 503).json({
      status: databaseReady ? 'ready' : 'not_ready',
      checks: { database: databaseReady ? 'ok' : 'unavailable' },
    });
  });

  app.use('/api/v1', createApiRouter(options.runs));

  app.use((_request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Route not found', details: [] },
      requestId: String(response.locals.requestId ?? ''),
    });
  });

  app.use(errorHandler);
  return app;
};

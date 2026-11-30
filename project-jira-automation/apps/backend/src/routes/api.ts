import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  ERROR_CODES,
  artifactIdSchema,
  commentarySchema,
  createReportRunSchema,
  listReportRunsQuerySchema,
  regenerateReportRunSchema,
  reportRunIdSchema,
  sessionCredentialSchema,
  type ErrorDetail,
} from '@jira-confluence-automation/shared';
import type { ZodType } from 'zod';
import { ApiError, sendError } from '../http/errors.js';

// Route handlers validate inputs and then report NOT_IMPLEMENTED until the owning task
// provides data. No success-shaped data is fabricated.
const notImplemented = (response: Response): void => {
  sendError(response, 501, ERROR_CODES.notImplemented, 'This capability is not implemented yet');
};

const detailsFrom = (error: { issues: { path: PropertyKey[]; code: string }[] }): ErrorDetail[] =>
  error.issues.map((issue) => ({
    location: 'body',
    path: issue.path.map(String).join('.') || 'root',
    code: issue.code,
  }));

const parseBody = <T>(schema: ZodType<T>, request: Request): T => {
  const result = schema.safeParse(request.body ?? {});
  if (!result.success) {
    throw new ApiError(
      400,
      ERROR_CODES.validation,
      'Request body failed validation',
      detailsFrom(result.error),
    );
  }
  return result.data;
};

const parseParam = (schema: ZodType<string>, value: string, name: string): string => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(404, ERROR_CODES.notFound, `Unknown ${name}`);
  }
  return result.data;
};

export const apiRouter = Router();

apiRouter.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});

apiRouter.post('/auth/session', (request, response) => {
  parseBody(sessionCredentialSchema, request);
  notImplemented(response);
});
apiRouter.get('/auth/session', (_request, response) => notImplemented(response));
apiRouter.delete('/auth/session', (_request, response) => notImplemented(response));
apiRouter.get('/system/status', (_request, response) => notImplemented(response));

apiRouter.get('/report-runs', (request, response) => {
  const result = listReportRunsQuerySchema.safeParse(request.query);
  if (!result.success) {
    throw new ApiError(
      400,
      ERROR_CODES.validation,
      'Query parameters failed validation',
      detailsFrom(result.error),
    );
  }
  notImplemented(response);
});

apiRouter.post('/report-runs', (request, response) => {
  parseBody(createReportRunSchema, request);
  notImplemented(response);
});

apiRouter.get('/report-runs/:runId', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  notImplemented(response);
});

apiRouter.post('/report-runs/:runId/regenerate', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  parseBody(regenerateReportRunSchema, request);
  notImplemented(response);
});

apiRouter.post('/report-runs/:runId/review', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  notImplemented(response);
});

apiRouter.post('/report-runs/:runId/approve', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  notImplemented(response);
});

apiRouter.get('/report-runs/:runId/metrics', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  notImplemented(response);
});

apiRouter.get('/report-runs/:runId/commentary', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  notImplemented(response);
});

apiRouter.get('/report-runs/:runId/commentary/revisions', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  notImplemented(response);
});

apiRouter.put('/report-runs/:runId/commentary', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  parseBody(commentarySchema, request);
  notImplemented(response);
});

apiRouter.get('/report-runs/:runId/artifacts', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  notImplemented(response);
});

apiRouter.get('/report-runs/:runId/artifacts/:artifactId/content', (request, response) => {
  parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
  parseParam(artifactIdSchema, request.params.artifactId ?? '', 'artifact');
  notImplemented(response);
});

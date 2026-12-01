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

export interface RunService {
  create(input: {
    sourceMode: 'live' | 'mock';
    asOf: string | undefined;
    idempotencyKey: string;
    principal: string;
    parentRunId?: string;
  }): Promise<{ run: RunView; replayed: boolean }>;
  list(
    limit: number,
    cursor: string | undefined,
  ): Promise<{ items: RunView[]; nextCursor: string | null }>;
  get(runId: string): Promise<RunView>;
  metrics(runId: string): Promise<unknown>;
  regenerate(input: {
    parentRunId: string;
    sourceMode: 'live' | 'mock' | undefined;
    asOf: string | undefined;
    idempotencyKey: string;
    principal: string;
  }): Promise<{ run: RunView; replayed: boolean }>;
}

export interface RunView {
  id: string;
  parentRunId: string | null;
  periodStart: string;
  periodEnd: string;
  sourceMode: 'live' | 'mock';
  status: string;
  reviewStatus: string;
  warningCount: number;
  failureCode: string | null;
  requestedAt: string;
}

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._-]{16,128}$/;

export const createApiRouter = (runs: RunService | undefined): Router => {
  const apiRouter = Router();

  apiRouter.get('/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  registerRunRoutes(apiRouter, runs);
  registerUnimplementedRoutes(apiRouter);
  return apiRouter;
};

const registerRunRoutes = (apiRouter: Router, runs: RunService | undefined): void => {
  if (!runs) {
    return;
  }

  apiRouter.get('/report-runs', async (request, response, next) => {
    try {
      const query = listReportRunsQuerySchema.safeParse(request.query);
      if (!query.success) {
        throw new ApiError(
          400,
          ERROR_CODES.validation,
          'Query parameters failed validation',
          detailsFrom(query.error),
        );
      }
      const page = await runs.list(query.data.limit, query.data.cursor);
      response.status(200).json(page);
    } catch (error) {
      next(error);
    }
  });

  apiRouter.post('/report-runs', async (request, response, next) => {
    try {
      const body = parseBody(createReportRunSchema, request);
      const key = requireIdempotencyKey(request);
      const { run, replayed } = await runs.create({
        sourceMode: body.sourceMode,
        asOf: body.asOf,
        idempotencyKey: key,
        principal: 'manager',
      });
      response.setHeader('Retry-After', '2');
      response.status(replayed ? 200 : 202).json(run);
    } catch (error) {
      next(error);
    }
  });

  apiRouter.get('/report-runs/:runId', async (request, response, next) => {
    try {
      const runId = parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
      response.status(200).json(await runs.get(runId));
    } catch (error) {
      next(error);
    }
  });

  apiRouter.get('/report-runs/:runId/metrics', async (request, response, next) => {
    try {
      const runId = parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
      response.status(200).json(await runs.metrics(runId));
    } catch (error) {
      next(error);
    }
  });

  apiRouter.post('/report-runs/:runId/regenerate', async (request, response, next) => {
    try {
      const parentRunId = parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
      const body = parseBody(regenerateReportRunSchema, request);
      const key = requireIdempotencyKey(request);
      const { run, replayed } = await runs.regenerate({
        parentRunId,
        sourceMode: body.sourceMode,
        asOf: body.asOf,
        idempotencyKey: key,
        principal: 'manager',
      });
      response.setHeader('Retry-After', '2');
      response.status(replayed ? 200 : 202).json(run);
    } catch (error) {
      next(error);
    }
  });
};

const requireIdempotencyKey = (request: Request): string => {
  const key = request.get('idempotency-key');
  if (key === undefined || !IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new ApiError(
      400,
      ERROR_CODES.validation,
      'Idempotency-Key must be 16-128 letters, digits, periods, underscores, or hyphens',
      [{ location: 'header', path: 'idempotency-key', code: 'invalid_format' }],
    );
  }
  return key;
};

const registerUnimplementedRoutes = (apiRouter: Router): void => {
  apiRouter.post('/auth/session', (request, response) => {
    parseBody(sessionCredentialSchema, request);
    notImplemented(response);
  });
  apiRouter.get('/auth/session', (_request, response) => notImplemented(response));
  apiRouter.delete('/auth/session', (_request, response) => notImplemented(response));
  apiRouter.get('/system/status', (_request, response) => notImplemented(response));

  apiRouter.post('/report-runs/:runId/review', (request, response) => {
    parseParam(reportRunIdSchema, request.params.runId ?? '', 'run');
    notImplemented(response);
  });

  apiRouter.post('/report-runs/:runId/approve', (request, response) => {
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
};

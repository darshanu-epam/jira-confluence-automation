import type { NextFunction, Request, Response } from 'express';
import {
  type ApiErrorEnvelope,
  type ErrorCode,
  type ErrorDetail,
  ERROR_CODES,
} from '@jira-confluence-automation/shared';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details: ErrorDetail[];

  constructor(status: number, code: ErrorCode, message: string, details: ErrorDetail[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const sendError = (
  response: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details: ErrorDetail[] = [],
): void => {
  const body: ApiErrorEnvelope = {
    error: { code, message, details },
    requestId: String(response.locals.requestId ?? ''),
  };
  response.status(status).json(body);
};

export const errorHandler = (
  error: unknown,
  _request: Request,
  response: Response,
  _next: NextFunction,
): void => {
  if (error instanceof ApiError) {
    sendError(response, error.status, error.code, error.message, error.details);
    return;
  }

  const parseError = error as { type?: string };
  if (parseError.type === 'entity.too.large') {
    sendError(response, 413, ERROR_CODES.requestTooLarge, 'Request body exceeds 1 MiB');
    return;
  }
  if (parseError.type === 'entity.parse.failed') {
    sendError(response, 400, ERROR_CODES.validation, 'Request body is malformed JSON');
    return;
  }

  // Log only the error class so secrets and payloads are never written to logs.
  const name = error instanceof Error ? error.name : 'UnknownError';
  console.error(`Unhandled request error: ${name}`);
  sendError(response, 500, ERROR_CODES.internal, 'An unexpected error occurred');
};

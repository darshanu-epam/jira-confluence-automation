import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { ERROR_CODES } from '@jira-confluence-automation/shared';
import { sendError } from './errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const requestId = (_request: Request, response: Response, next: NextFunction): void => {
  const id = randomUUID();
  response.locals.requestId = id;
  response.setHeader('X-Request-ID', id);
  next();
};

export const exactOrigin =
  (allowedOrigins: readonly string[]) =>
  (request: Request, response: Response, next: NextFunction): void => {
    if (!STATE_CHANGING_METHODS.has(request.method)) {
      next();
      return;
    }
    const origin = request.get('origin');
    if (origin === undefined || !allowedOrigins.includes(origin)) {
      sendError(
        response,
        403,
        ERROR_CODES.originOrCsrf,
        'Request origin is not allowed for this action',
      );
      return;
    }
    next();
  };

export const requireJsonContentType = (
  request: Request,
  response: Response,
  next: NextFunction,
): void => {
  if (!STATE_CHANGING_METHODS.has(request.method) || request.headers['content-length'] === '0') {
    next();
    return;
  }
  if (request.headers['content-type'] === undefined) {
    next();
    return;
  }
  if (!request.is('application/json')) {
    sendError(response, 400, ERROR_CODES.validation, 'Content-Type must be application/json', [
      { location: 'header', path: 'content-type', code: 'invalid_content_type' },
    ]);
    return;
  }
  next();
};

export const ERROR_CODES = {
  validation: 'VALIDATION_ERROR',
  originOrCsrf: 'ORIGIN_OR_CSRF_REJECTED',
  notFound: 'NOT_FOUND',
  conflict: 'CONFLICT',
  configurationInvalid: 'CONFIGURATION_INVALID',
  requestTooLarge: 'REQUEST_TOO_LARGE',
  notImplemented: 'NOT_IMPLEMENTED',
  serviceUnavailable: 'SERVICE_UNAVAILABLE',
  internal: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface ErrorDetail {
  location: string;
  path: string;
  code: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    details: ErrorDetail[];
  };
  requestId: string;
}

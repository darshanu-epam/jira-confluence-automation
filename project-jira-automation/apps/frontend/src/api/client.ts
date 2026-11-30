export const API_BASE_PATH = '/api/v1';

export type ApiFailureKind =
  | 'validation'
  | 'unavailable'
  | 'timeout'
  | 'notImplemented'
  | 'notFound'
  | 'conflict'
  | 'configurationInvalid'
  | 'other';

export interface ApiErrorBody {
  error: { code: string; message: string };
  requestId?: string;
}

export class ApiClientError extends Error {
  readonly kind: ApiFailureKind;
  readonly status: number;
  readonly requestId: string | undefined;

  constructor(kind: ApiFailureKind, status: number, message: string, requestId?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.kind = kind;
    this.status = status;
    this.requestId = requestId;
  }
}

export interface ApiClientOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const kindFromStatus = (status: number): ApiFailureKind => {
  if (status === 400) return 'validation';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status === 422) return 'configurationInvalid';
  if (status === 501) return 'notImplemented';
  if (status === 503) return 'unavailable';
  return 'other';
};

const isApiErrorBody = (value: unknown): value is ApiErrorBody =>
  typeof value === 'object' &&
  value !== null &&
  'error' in value &&
  typeof (value as { error: unknown }).error === 'object';

export const createApiClient = (options: ApiClientOptions = {}) => {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10000;

  const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    if (!path.startsWith('/') || path.includes('://')) {
      throw new ApiClientError('other', 0, 'Requests must use a relative API path');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(`${API_BASE_PATH}${path}`, {
        ...init,
        headers: { Accept: 'application/json', ...(init.headers ?? {}) },
        signal: controller.signal,
        credentials: 'same-origin',
      });
      const body: unknown = await response.json().catch(() => undefined);
      const requestId = isApiErrorBody(body) ? body.requestId : undefined;
      if (!response.ok) {
        const message = isApiErrorBody(body)
          ? body.error.message
          : `Request failed with status ${String(response.status)}`;
        throw new ApiClientError(
          kindFromStatus(response.status),
          response.status,
          message,
          requestId,
        );
      }
      return body as T;
    } catch (error) {
      if (error instanceof ApiClientError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiClientError('timeout', 0, 'The service did not respond in time');
      }
      throw new ApiClientError('unavailable', 0, 'The service is unavailable');
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    get: <T>(path: string) => request<T>(path, { method: 'GET' }),
    post: <T>(path: string, body: unknown, headers: Record<string, string> = {}) =>
      request<T>(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      }),
  };
};

export const apiClient = createApiClient();

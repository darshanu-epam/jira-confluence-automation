import { describe, expect, it } from 'vitest';
import { ApiClientError, createApiClient } from './client';

const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('typed API client', () => {
  it('requests only /api/v1 relative paths', async () => {
    const calls: string[] = [];
    const client = createApiClient({
      fetchImpl: async (input) => {
        calls.push(String(input));
        return jsonResponse(200, { status: 'ok' });
      },
    });
    await expect(client.get<{ status: string }>('/health')).resolves.toEqual({ status: 'ok' });
    expect(calls).toEqual(['/api/v1/health']);
  });

  it('rejects absolute URLs so arbitrary origins cannot be requested', async () => {
    const client = createApiClient({ fetchImpl: async () => jsonResponse(200, {}) });
    await expect(client.get('https://example.com/x')).rejects.toBeInstanceOf(ApiClientError);
  });

  it('surfaces validation errors and the request ID safely', async () => {
    const client = createApiClient({
      fetchImpl: async () =>
        jsonResponse(400, {
          error: { code: 'VALIDATION_ERROR', message: 'Request body failed validation' },
          requestId: 'req-1',
        }),
    });
    const error = await client.get('/report-runs').catch((caught: unknown) => caught);
    expect(error).toMatchObject({ kind: 'validation', status: 400, requestId: 'req-1' });
  });

  it('maps unavailable services to a visible failure kind', async () => {
    const client = createApiClient({
      fetchImpl: async () => {
        throw new TypeError('network down');
      },
    });
    await expect(client.get('/readyz')).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('maps a slow response to a timeout', async () => {
    const client = createApiClient({
      timeoutMs: 5,
      fetchImpl: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    });
    await expect(client.get('/health')).rejects.toMatchObject({ kind: 'timeout' });
  });
});

import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

const origin = 'http://127.0.0.1:3000';
// The stub service is never reached by these tests: validation rejects requests first.
const unusedRunService = {
  create: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  list: async () => ({ items: [], nextCursor: null }),
  get: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  regenerate: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  metrics: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  review: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  approve: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  saveCommentary: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  latestCommentary: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  artifacts: async () => {
    throw new Error('run service should not be called in validation tests');
  },
  artifactContent: async () => {
    throw new Error('run service should not be called in validation tests');
  },
};

const app = createApp({
  allowedOrigins: [origin],
  readiness: async () => true,
  runs: unusedRunService,
});
const unavailableApp = createApp({
  allowedOrigins: [origin],
  readiness: async () => false,
});

describe('API envelope and request protections', () => {
  it('returns request IDs and the documented envelope for unknown routes', async () => {
    const response = await request(app).get('/api/v1/unknown');
    expect(response.status).toBe(404);
    expect(response.body.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.headers['x-request-id']).toBe(response.body.requestId);
  });

  it('rejects state-changing requests without an exact allowed Origin', async () => {
    const response = await request(app)
      .post('/api/v1/report-runs')
      .set('Origin', 'https://evil.example')
      .send({ sourceMode: 'mock' });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ORIGIN_OR_CSRF_REJECTED');
  });

  it('rejects non-JSON content types for state-changing requests', async () => {
    const response = await request(app)
      .post('/api/v1/report-runs')
      .set('Origin', origin)
      .set('Content-Type', 'text/plain')
      .send('sourceMode=mock');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unknown properties and invalid values with safe details', async () => {
    const response = await request(app)
      .post('/api/v1/report-runs')
      .set('Origin', origin)
      .set('Idempotency-Key', 'key-validation-0001')
      .send({ sourceMode: 'live', jql: 'project = X' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(response.body)).not.toMatch(/project = X/);
  });

  it('rejects malformed run IDs as not found', async () => {
    const response = await request(app).get('/api/v1/report-runs/not-a-uuid');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects bodies larger than 1 MiB', async () => {
    const response = await request(app)
      .post('/api/v1/auth/session')
      .set('Origin', origin)
      .send({ credential: 'x'.repeat(1024 * 1024 + 1) });
    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('REQUEST_TOO_LARGE');
  });

  it('returns NOT_IMPLEMENTED for valid requests to routes that are not built yet', async () => {
    const response = await request(app).get('/api/v1/auth/session').set('Origin', origin);
    expect(response.status).toBe(501);
    expect(response.body.error.code).toBe('NOT_IMPLEMENTED');
  });

  it('does not register the deferred Outlook draft endpoints', async () => {
    const response = await request(app)
      .post('/api/v1/report-runs/00000000-0000-4000-8000-000000000000/outlook-drafts')
      .set('Origin', origin)
      .send({});
    expect(response.status).toBe(404);
  });
});

describe('health and readiness', () => {
  it('reports ready with status-only bodies when the database is available', async () => {
    const response = await request(app).get('/readyz');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ready', checks: { database: 'ok' } });
  });

  it('reports 503 without internal details when the database is unavailable', async () => {
    const response = await request(unavailableApp).get('/readyz');
    expect(response.status).toBe(503);
    expect(JSON.stringify(response.body)).not.toMatch(/password|host|postgres/i);
  });
});

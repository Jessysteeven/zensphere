/**
 * API smoke tests — exercise the HTTP surface without a live database:
 * health, 404 handling, request validation, and login rate limiting.
 */
process.env.DATABASE_URL = 'postgresql://pulsehr:pulsehr123@localhost:5432/pulsehr?schema=public';
process.env.JWT_SECRET = 'smoke-test-only-secret';
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGIN = '*';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import type { Express } from 'express';
import { loginLimiter } from '../src/middleware/rateLimit';

let app: Express;
let server: Server;
let base: string;

beforeAll(async () => {
  const mod = await import('../src/app');
  app = mod.createApp();
  server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

async function post(path: string, body: unknown) {
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json()) as { success: boolean; error?: { code?: string } } };
}

describe('ZenSphere API smoke tests', () => {
  it('serves /api/health with a success envelope', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { success: boolean; data: { status: string } };
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
  });

  it('returns a structured 404 for unknown routes', async () => {
    const res = await fetch(`${base}/api/definitely-not-a-route`);
    expect(res.status).toBe(404);
    const body = (await res.json()) as { success: boolean; error: { code: string } };
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('rejects an invalid login payload with a 400 before hitting the database', async () => {
    const { status, json } = await post('/api/auth/login', { foo: 'bar' });
    expect(status).toBe(400);
    expect(json.success).toBe(false);
  });

  it('rejects an unknown demo role with a 400 before hitting the database', async () => {
    const { status } = await post('/api/auth/demo-login', { role: 'superadmin' });
    expect(status).toBe(400);
  });

  it('returns 401 for API requests without a bearer token', async () => {
    const res = await fetch(`${base}/api/auth/me`);
    expect(res.status).toBe(401);
  });

  it('rate-limits login attempts (20 allowed, 21st blocked)', async () => {
    for (const key of ['127.0.0.1', '::ffff:127.0.0.1']) loginLimiter.resetKey(key);
    let blocked = false;
    for (let i = 0; i < 21; i += 1) {
      const { status, json } = await post('/api/auth/login', { foo: 'bar' });
      if (status === 429) {
        blocked = true;
        expect(json.error?.code).toBe('RATE_LIMITED');
      } else {
        expect(status).toBe(400);
      }
    }
    expect(blocked).toBe(true);
  });
});
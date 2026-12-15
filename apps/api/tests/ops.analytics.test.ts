import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { OperationalMetricsDTO, USER_ROLES } from '@mallcity/shared';
import app from '../src/app';
import { issueAuthToken } from '../src/services/auth.service';
import { resetMetricsForTest } from '../src/services/metrics.service';

async function apiRequest(
  baseUrl: string,
  method: 'GET' | 'POST',
  path: string,
  options: {
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
  } = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; json: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const payload = options.body ? JSON.stringify(options.body) : undefined;
    const req = http.request(
      new URL(path, baseUrl),
      {
        method,
        headers: {
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': String(Buffer.byteLength(payload)),
              }
            : {}),
          ...options.headers,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            json: (text ? JSON.parse(text) : {}) as Record<string, unknown>,
          });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

describe('MC-064 Operations, Readiness, Correlation IDs & Privacy-Safe Analytics (Q06)', () => {
  it('propagates x-request-id, reports DB readiness, enforces analytics PII exclusion, and secures /admin/metrics', async (t) => {
    resetMetricsForTest();

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const origDescriptor = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');

    t.after(async () => {
      if (origDescriptor) {
        Object.defineProperty(mongoose.connection, 'readyState', origDescriptor);
      }
      resetMetricsForTest();
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    });

    // 1. Liveness health endpoint returns 200 with generated X-Request-Id
    const healthRes = await apiRequest(baseUrl, 'GET', '/api/v1/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.json.status, 'ok');
    assert.ok(typeof healthRes.headers['x-request-id'] === 'string');

    // 2. Echo valid caller X-Request-Id
    const tracedRes = await apiRequest(baseUrl, 'GET', '/api/v1/health', {
      headers: { 'x-request-id': 'mc-req-trace-123' },
    });
    assert.equal(tracedRes.headers['x-request-id'], 'mc-req-trace-123');

    // 3. Readiness endpoint reflects DB state (503 disconnected -> 200 connected)
    Object.defineProperty(mongoose.connection, 'readyState', { value: 0, configurable: true });
    const notReadyRes = await apiRequest(baseUrl, 'GET', '/api/v1/health/ready');
    assert.equal(notReadyRes.status, 503);
    assert.equal(notReadyRes.json.status, 'degraded');
    assert.equal(notReadyRes.json.db, 'disconnected');

    Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
    const readyRes = await apiRequest(baseUrl, 'GET', '/api/v1/health/ready');
    assert.equal(readyRes.status, 200);
    assert.equal(readyRes.json.status, 'ready');
    assert.equal(readyRes.json.db, 'connected');

    // 4. Analytics event endpoint accepts sanitized telemetry and rejects raw search queries / PII
    const validAnalytics = await apiRequest(baseUrl, 'POST', '/api/v1/logs/events', {
      body: {
        eventType: 'city_select',
        citySlug: 'gurugram',
        entityType: 'City',
        entityId: 'city-gurugram',
      },
    });
    assert.equal(validAnalytics.status, 202);
    assert.equal(validAnalytics.json.accepted, true);

    const piiAttempt = await apiRequest(baseUrl, 'POST', '/api/v1/logs/events', {
      body: {
        eventType: 'intent_search',
        citySlug: 'bengaluru',
        q: 'personal private search string',
        email: 'user@example.com',
      },
    });
    assert.equal(piiAttempt.status, 400);

    // 5. Admin operational metrics enforces RBAC (401/403) and returns snapshot to admin
    const anonMetrics = await apiRequest(baseUrl, 'GET', '/api/v1/admin/metrics');
    assert.equal(anonMetrics.status, 401);

    const userToken = issueAuthToken('u-1', 'viewer@mallcity.com', USER_ROLES.USER);
    const userMetrics = await apiRequest(baseUrl, 'GET', '/api/v1/admin/metrics', {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(userMetrics.status, 403);

    const adminToken = issueAuthToken('a-1', 'admin@mallcity.com', USER_ROLES.ADMIN);
    const adminMetrics = await apiRequest(baseUrl, 'GET', '/api/v1/admin/metrics', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminMetrics.status, 200);
    const snapshot = adminMetrics.json as unknown as OperationalMetricsDTO;
    assert.equal(snapshot.readiness, 'ready');
    assert.equal(snapshot.database, 'connected');
    assert.ok(snapshot.requests.total >= 6);
    assert.ok(snapshot.requests.status4xx >= 3);
    assert.equal(snapshot.analytics.totalEvents, 1);
    assert.equal(snapshot.analytics.byEvent.city_select, 1);
    assert.deepEqual(snapshot.analytics.topCities, [{ citySlug: 'gurugram', count: 1 }]);
  });
});

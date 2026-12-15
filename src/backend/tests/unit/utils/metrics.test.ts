import express from 'express';
import request from 'supertest';
import { metricsHandler, metricsMiddleware } from '../../../src/middleware/metrics';
import { APP_VERSION } from '../../../src/utils/version';

const app = express();
app.use(metricsMiddleware);
app.get('/api/users/:id', (_req, res) => { res.json({ ok: true }); });
app.get('/api/broken', (_req, res) => { res.status(500).json({ ok: false }); });
app.get('/metrics', metricsHandler);

describe('metrics', () => {
  it('counts requests by route pattern, not by raw URL', async () => {
    await request(app).get('/api/users/1');
    await request(app).get('/api/users/2');
    const { text } = await request(app).get('/metrics');
    expect(text).toContain('http_requests_total{method="GET",route="/api/users/:id",status_code="200"} 2');
    expect(text).not.toContain('/api/users/1"');
  });

  it('records 5xx responses, which the alert rule depends on', async () => {
    await request(app).get('/api/broken');
    const { text } = await request(app).get('/metrics');
    expect(text).toMatch(/http_requests_total\{method="GET",route="\/api\/broken",status_code="500"\} 1/);
  });

  it('exposes latency buckets for P95/P99 and the running version', async () => {
    const { text } = await request(app).get('/metrics');
    expect(text).toContain('http_request_duration_seconds_bucket');
    expect(text).toContain(`app_build_info{version="${APP_VERSION}"`);
  });

  it('reads the version from src/version.json', () => {
    expect(APP_VERSION).toMatch(/^v\d+\.\d+\.\d+/);
  });
});

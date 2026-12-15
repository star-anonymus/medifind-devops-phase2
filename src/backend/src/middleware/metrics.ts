import { NextFunction, Request, Response } from 'express';
import client from 'prom-client';
import { APP_VERSION, GIT_SHA } from '../utils/version';

/** Prometheus metrics of the API, scraped at GET /metrics. */
export const register = new client.Registry();
client.collectDefaultMetrics({ register }); // CPU, memory, event loop, GC

new client.Gauge({
  name: 'app_build_info',
  help: 'Always 1; the labels carry the running version and commit',
  labelNames: ['version', 'commit'] as const,
  registers: [register],
}).set({ version: APP_VERSION, commit: GIT_SHA }, 1);

const labels = ['method', 'route', 'status_code'] as const;

const requestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'HTTP requests handled, by method, route and status code',
  labelNames: labels,
  registers: [register],
});

const requestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: labels,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [register],
});

export const connectedSockets = new client.Gauge({
  name: 'socketio_connected_clients',
  help: 'Socket.IO clients connected right now',
  registers: [register],
});

/**
 * The route pattern (/api/users/:id), never the raw URL: one time series per id
 * would make Prometheus grow without limit.
 */
export function routeLabel(req: Request): string {
  if (req.route?.path) {
    const path = typeof req.route.path === 'string' ? req.route.path : 'regex';
    return `${req.baseUrl}${path === '/' ? '' : path}` || '/';
  }
  if (req.originalUrl.startsWith('/uploads')) return '/uploads';
  return 'unmatched';
}

const IGNORED = new Set(['/metrics', '/health', '/ready']);

export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (IGNORED.has(req.path)) return next();
  const stop = requestDuration.startTimer();
  res.on('finish', () => {
    const l = { method: req.method, route: routeLabel(req), status_code: String(res.statusCode) };
    requestsTotal.inc(l);
    stop(l);
  });
  next();
}

export async function metricsHandler(_req: Request, res: Response): Promise<void> {
  res.set('Content-Type', register.contentType);
  res.send(await register.metrics());
}

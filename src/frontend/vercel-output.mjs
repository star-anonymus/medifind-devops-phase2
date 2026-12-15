/**
 * Vercel only. Packs the built portal in Vercel's Build Output format and adds the routes that
 * nginx provides in Kubernetes. Two settings of the Vercel project say where they lead:
 * API_ORIGIN, the API to use (Render or the cluster), and CLUSTER_ORIGIN, where Grafana runs.
 * scripts/portal-api.sh and scripts/reconnect.sh set them.
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const setting = (name) => {
  const value = (process.env[name] || '').replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+$/.test(value)) throw new Error(`Set ${name} to a public https address`);
  return value;
};
const api = setting('API_ORIGIN');
const cluster = setting('CLUSTER_ORIGIN');

const out = '.vercel/output';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync('dist', `${out}/static`, { recursive: true });

const forward = (path, origin) => ({ src: `^/${path}(/.*)?$`, dest: `${origin}/${path}$1` });
const config = {
  version: 3,
  routes: [
    {
      src: '/.*',
      headers: { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin' },
      continue: true,
    },
    ...['api', 'uploads', 'health', 'socket.io'].map((path) => forward(path, api)),
    forward('grafana', cluster),
    { src: '/metrics', status: 404 },
    { src: '/assets/.*', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { handle: 'filesystem' },
    { src: '/.*', dest: '/index.html' },
  ],
};
writeFileSync(`${out}/config.json`, JSON.stringify(config, null, 2));
console.log(`Vercel output ready; API at ${api}, Grafana at ${cluster}`);

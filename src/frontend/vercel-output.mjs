/**
 * Vercel only. Packs the built portal in Vercel's Build Output format and adds the routes that
 * nginx provides in Kubernetes: API calls, uploads and Grafana are passed on to the cluster.
 * API_ORIGIN is the cluster's public address; scripts/vercel-update.sh sets it.
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const origin = (process.env.API_ORIGIN || '').replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9.-]+$/.test(origin)) {
  throw new Error('Set API_ORIGIN to the public https address of the cluster');
}

const out = '.vercel/output';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync('dist', `${out}/static`, { recursive: true });

const forward = (path) => ({ src: `^/${path}(/.*)?$`, dest: `${origin}/${path}$1` });
const config = {
  version: 3,
  routes: [
    {
      src: '/.*',
      headers: { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin' },
      continue: true,
    },
    ...['api', 'uploads', 'health', 'socket.io', 'grafana'].map(forward),
    { src: '/metrics', status: 404 },
    { src: '/assets/.*', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { handle: 'filesystem' },
    { src: '/.*', dest: '/index.html' },
  ],
};
writeFileSync(`${out}/config.json`, JSON.stringify(config, null, 2));
console.log(`Vercel output ready; API at ${origin}`);

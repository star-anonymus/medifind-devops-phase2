import fs from 'fs';
import path from 'path';

/**
 * The release shown on the portal footer and by GET /health.
 *
 * src/version.json is the single place to change it: the Docker builds copy the
 * same file into the API and the portal image. GIT_SHA is baked in by CI, so a
 * running pod can always be traced back to its commit.
 */
function readVersion(): string {
  const candidates = [
    path.join(process.cwd(), 'version.json'),       // inside the container
    path.join(process.cwd(), '..', 'version.json'), // local development
  ];
  for (const file of candidates) {
    try {
      const { version } = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (typeof version === 'string' && version) return version;
    } catch { /* try the next location */ }
  }
  return 'dev';
}

export const APP_VERSION = readVersion();
export const GIT_SHA = process.env.GIT_SHA || 'local';

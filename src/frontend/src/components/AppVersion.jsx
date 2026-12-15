import { useEffect, useState } from 'react';
import api from '../services/api';

/**
 * "App Version" chip on every page: proof of which release is live.
 *
 * The portal's version is compiled into its bundle; the API's comes from
 * GET /health. They differ only for the few seconds a rollout takes.
 */
export default function AppVersion() {
  const [server, setServer] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => api.get('/health')
      .then(({ data }) => { if (!cancelled) setServer(data); })
      .catch(() => { if (!cancelled) setServer(null); });
    load();
    const timer = setInterval(load, 30000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  const details = server
    ? `API ${server.version} (commit ${String(server.commit).slice(0, 7)})`
    : 'API not reachable';

  return (
    <footer
      data-testid="app-version"
      title={details}
      style={{
        position: 'fixed', right: 10, bottom: 8, zIndex: 900, pointerEvents: 'auto',
        padding: '3px 10px', borderRadius: 999, fontSize: 11, lineHeight: 1.6,
        background: 'rgba(3, 41, 60, 0.86)', color: '#fff', fontFamily: 'Inter, sans-serif',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: 'inline-block', width: 7, height: 7, borderRadius: '50%', marginRight: 6,
          background: server ? '#34d399' : '#f87171',
        }}
      />
      App Version: {__APP_VERSION__}
    </footer>
  );
}

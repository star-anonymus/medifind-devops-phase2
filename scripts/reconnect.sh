#!/usr/bin/env bash
# Run this after the computer or Docker has restarted. The free tunnel then has a new address, and
# two places must learn it: the pipeline (LIVE_URL) and the Vercel site (scripts/portal-api.sh).
# Needs, once: gh auth login; npx vercel login; npx vercel link --project medifind-devops
set -euo pipefail
cd "$(dirname "$0")/.."
commit() { curl -fsS --max-time 20 "$1/health" 2>/dev/null | grep -o '"commit":"[^"]*"' || true; }

echo "1/3 Waiting for the application"
kubectl -n medifind rollout status deploy/backend --timeout=300s
kubectl -n medifind rollout status deploy/frontend --timeout=300s
kubectl -n medifind rollout status deploy/cloudflared --timeout=300s
ORIGIN="$(./scripts/live-url.sh)"
echo "    $ORIGIN"
for _ in $(seq 1 30); do [ -n "$(commit "$ORIGIN")" ] && break; sleep 5; done
[ -n "$(commit "$ORIGIN")" ] || { echo "The API does not answer at $ORIGIN. Run the script again in a minute."; exit 1; }

echo "2/3 Telling the pipeline"
gh variable set LIVE_URL --body "$ORIGIN"

echo "3/3 Telling Vercel"
./scripts/portal-api.sh "$(gh variable get PORTAL_API 2>/dev/null || echo cluster)"

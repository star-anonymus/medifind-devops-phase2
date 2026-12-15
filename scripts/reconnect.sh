#!/usr/bin/env bash
# Run this after the computer or Docker has restarted. The free tunnel then has a new address, and
# two places must learn it: the pipeline (LIVE_URL) and the Vercel site (API_ORIGIN).
# Needs, once: gh auth login; npx vercel login; npx vercel link --project medifind-devops
set -euo pipefail
cd "$(dirname "$0")/.."
SITE=https://medifind-devops.vercel.app
commit() { curl -fsS --max-time 20 "$1/health" 2>/dev/null | grep -o '"commit":"[^"]*"' || true; }

echo "1/4 Waiting for the application"
kubectl -n medifind rollout status deploy/backend --timeout=300s
kubectl -n medifind rollout status deploy/frontend --timeout=300s
kubectl -n medifind rollout status deploy/cloudflared --timeout=300s
ORIGIN="$(./scripts/live-url.sh)"
echo "    $ORIGIN"
for _ in $(seq 1 30); do [ -n "$(commit "$ORIGIN")" ] && break; sleep 5; done
[ -n "$(commit "$ORIGIN")" ] || { echo "The API does not answer at $ORIGIN. Run the script again in a minute."; exit 1; }

echo "2/4 Telling the pipeline"
gh variable set LIVE_URL --body "$ORIGIN"

echo "3/4 Telling Vercel"
npx --yes vercel env add API_ORIGIN --environment production --type config --force --yes --value "$ORIGIN" > /dev/null
npx --yes vercel redeploy "${SITE#https://}" > /dev/null

echo "4/4 Checking $SITE"
for _ in $(seq 1 12); do
  if [ -n "$(commit "$ORIGIN")" ] && [ "$(commit "$SITE")" = "$(commit "$ORIGIN")" ]; then
    echo "Ready: $SITE"
    exit 0
  fi
  sleep 5
done
echo "$SITE does not reach the API yet"
exit 1

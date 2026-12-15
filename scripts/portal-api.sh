#!/usr/bin/env bash
# Chooses the API behind https://medifind-devops.vercel.app:
#   ./scripts/portal-api.sh cloud      Render; works while the cluster is off (normal use)
#   ./scripts/portal-api.sh cluster    Kubernetes; for demonstrations, so the dashboard shows the traffic
# Needs, once: gh auth login; npx vercel login; npx vercel link --project medifind-devops
set -euo pipefail
cd "$(dirname "$0")/.."
SITE=https://medifind-devops.vercel.app
MODE="${1:-}"
CLUSTER="$(gh variable get LIVE_URL)"
case "$MODE" in
  cloud) API="$(gh variable get CLOUD_API_URL)" ;;
  cluster) API="$CLUSTER" ;;
  *) echo "Usage: $0 cloud|cluster"; exit 1 ;;
esac
# Which copy answers: "kubernetes" or "render". A sleeping Render service needs about a minute.
answers() { curl -fsS --max-time 110 "$1/health" 2>/dev/null | grep -o '"platform":"[^"]*"' || true; }
quiet() { local out; out="$("$@" 2>&1)" || { echo "$out"; echo "Failed: $1 $2 $3 $4"; exit 1; }; }
[ -n "$(answers "$API")" ] || { echo "The API does not answer at $API"; exit 1; }

set_env() { quiet npx --yes vercel env add "$1" --environment production --type config --force --yes --value "$2"; }
set_env API_ORIGIN "$API"
set_env CLUSTER_ORIGIN "$CLUSTER"
quiet npx --yes vercel redeploy "${SITE#https://}"
gh variable set PORTAL_API --body "$MODE"

for _ in $(seq 1 12); do
  if [ "$(answers "$SITE")" = "$(answers "$API")" ]; then
    echo "Ready: $SITE uses the API on: $MODE"
    exit 0
  fi
  sleep 5
done
echo "$SITE does not use $API yet"
exit 1

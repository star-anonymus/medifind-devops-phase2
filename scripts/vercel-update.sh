#!/usr/bin/env bash
# Connects the Vercel site to the cluster again after the cluster's public address has changed.
# Ordinary releases need nothing: Vercel builds every merge to main by itself.
# First time: npx vercel login && npx vercel link --project medifind-devops
set -euo pipefail
cd "$(dirname "$0")/.."
ORIGIN="${1:-$(./scripts/live-url.sh)}"
curl -fsS --max-time 20 "$ORIGIN/health" > /dev/null || { echo "The API does not answer at $ORIGIN"; exit 1; }
npx --yes vercel env rm API_ORIGIN production --yes > /dev/null 2>&1 || true
printf '%s' "$ORIGIN" | npx --yes vercel env add API_ORIGIN production > /dev/null
npx --yes vercel redeploy medifind-devops.vercel.app --target production

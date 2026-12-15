#!/usr/bin/env bash
# Creates random secrets once, for Docker Compose (.env) and Kubernetes (k8s/secret.yaml).
# Both files are git-ignored. Existing files are kept, so running it twice is safe.
set -euo pipefail
cd "$(dirname "$0")/.."
hex() { openssl rand -hex "$1"; }

if [ ! -f .env ]; then
  umask 077
  cat > .env <<ENV
POSTGRES_PASSWORD=$(hex 16)
JWT_SECRET=$(hex 48)
RESET_TOKEN_SECRET=$(hex 48)
ENCRYPTION_KEY=$(hex 32)
ADMIN_EMAIL=admin@medifind.com
ADMIN_PASSWORD=$(hex 8)
DEMO_PASSWORD=$(hex 8)
GRAFANA_ADMIN_PASSWORD=$(hex 8)
ENV
  echo "created .env"
else
  echo ".env already exists, kept"
fi

# shellcheck disable=SC1091
set -a; . ./.env; set +a
cat > k8s/secret.yaml <<YAML
apiVersion: v1
kind: Secret
metadata:
  name: medifind-secrets
  namespace: medifind
type: Opaque
stringData:
  POSTGRES_PASSWORD: "${POSTGRES_PASSWORD}"
  DATABASE_URL: "postgresql://medifind:${POSTGRES_PASSWORD}@postgres:5432/medifind"
  JWT_SECRET: "${JWT_SECRET}"
  RESET_TOKEN_SECRET: "${RESET_TOKEN_SECRET}"
  ENCRYPTION_KEY: "${ENCRYPTION_KEY}"
  ADMIN_EMAIL: "${ADMIN_EMAIL}"
  ADMIN_PASSWORD: "${ADMIN_PASSWORD}"
  DEMO_PASSWORD: "${DEMO_PASSWORD}"
---
apiVersion: v1
kind: Secret
metadata:
  name: grafana-admin
  namespace: medifind-monitoring
type: Opaque
stringData:
  GF_SECURITY_ADMIN_PASSWORD: "${GRAFANA_ADMIN_PASSWORD}"
YAML
echo "wrote k8s/secret.yaml"

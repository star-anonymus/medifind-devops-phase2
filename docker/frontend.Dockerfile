# syntax=docker/dockerfile:1
# MediFind admin portal. Build context: src/   (docker build -f docker/frontend.Dockerfile src)

# 1. Build the React app
FROM node:22-alpine AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
COPY version.json ./version.json
RUN npm run build

# 2. Serve it with nginx, as an unprivileged user on port 8080
FROM nginxinc/nginx-unprivileged:alpine AS runtime
USER root
RUN apk upgrade --no-cache
USER 101
COPY frontend/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
ENV BACKEND_HOST=backend BACKEND_PORT=3000 \
    GRAFANA_HOST=grafana GRAFANA_PORT=3000 NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/nginx-health || exit 1
